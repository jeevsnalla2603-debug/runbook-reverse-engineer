import type { Runbook, SimulationResponse } from './types'

export const MOCK_RUNBOOK: Runbook = {
  service: 'checkout-api',
  generated_at: new Date().toISOString(),
  summary:
    'checkout-api processes ~65,000 payment transactions per day, sitting between the storefront and Stripe with Redis for cart state and PostgreSQL for order records. The dominant failure class is resource exhaustion — 3 of 5 incidents involve memory pressure, connection pool depletion, or lock contention under load. When diagnosing degradation, rule out resource exhaustion before investigating application logic or external dependencies.',
  nodes: [
    {
      id: 'node-root',
      parent_ids: [],
      type: 'symptom',
      label: 'Service degradation detected',
      symptom:
        'PagerDuty alert fires: checkout 5xx rate > 5% for 2 minutes, or p99 latency > 2.5s',
      check:
        'Open Grafana → checkout-api SLOs dashboard. Check error rate panel and p99 latency panel.',
      expected_findings:
        'Error rate elevated (5–67% depending on severity). p99 latency spiking 2s–14s. Determine whether errors are concentrated on a single endpoint or spread across all.',
      reasoning:
        'This is the standard entry point. INC-001 showed 18% error rate at 3.2s p99; INC-005 showed 67% at 14.2s. The magnitude informs urgency and helps distinguish slow burns (INC-004) from acute failures.',
      citations: ['INC-001', 'INC-003', 'INC-004', 'INC-005'],
      priority: 1,
      icon: 'alert',
    },
    {
      id: 'node-pod-health',
      parent_ids: ['node-root'],
      type: 'check',
      label: 'Check pod health and restarts',
      symptom: 'Unknown whether pods are stable or crash-looping',
      check:
        'kubectl get pods -n checkout -l app=checkout-api -o wide\nkubectl top pods -n checkout -l app=checkout-api',
      expected_findings:
        'Healthy: all Running, restart count low. Unhealthy: CrashLoopBackOff, restart count > 2, or memory approaching 512Mi limit.',
      reasoning:
        'INC-001 showed 4 pods in CrashLoopBackOff with restart counts incrementing every 90s. Memory at 470-495Mi of 512Mi limit. Pod instability is the fastest signal for resource pressure.',
      citations: ['INC-001', 'INC-003'],
      priority: 1,
      icon: 'terminal',
    },
    {
      id: 'node-recent-deploy',
      parent_ids: ['node-root'],
      type: 'check',
      label: 'Check for recent deploys or flag changes',
      symptom: 'Sudden onset errors — possible configuration change',
      check:
        'kubectl rollout history deployment/checkout-api -n checkout\nCheck LaunchDarkly audit log for flag changes in the last 2 hours',
      expected_findings:
        'No recent rollout: deployment history shows last deploy >24h ago. Flag change: LaunchDarkly audit log shows a flag enabled within minutes of incident start.',
      reasoning:
        'INC-002: strict-currency-validation flag enabled at 14:03 UTC caused 100% non-USD checkout failures at 14:03 UTC — 1:1 correlation. Always check LaunchDarkly before assuming infrastructure failure.',
      citations: ['INC-002'],
      priority: 2,
      icon: 'deploy',
    },
    {
      id: 'node-pods-crashing',
      parent_ids: ['node-pod-health'],
      type: 'check',
      label: 'Pods crashing — read crash logs',
      symptom: 'Pods in CrashLoopBackOff or repeated restarts',
      check:
        'kubectl logs -n checkout -l app=checkout-api --previous --tail=50\nkubectl describe pod <crashing-pod-name> -n checkout',
      expected_findings:
        'OOM kill: "OOMKilled" in describe output, exit code 137. Redis error: "ECONNREFUSED at 10.x.x.x:6379". Connection pool: "pool exhausted, waiting Xms" or "too many connections".',
      reasoning:
        'INC-001 crash logs showed "FATAL: could not initialize connection pool after 3 attempts" and ECONNREFUSED from Redis. The --previous flag is critical — current logs of a restarting pod are truncated.',
      citations: ['INC-001'],
      priority: 1,
      icon: 'terminal',
    },
    {
      id: 'node-redis-connections',
      parent_ids: ['node-pods-crashing', 'node-high-latency-slow'],
      type: 'check',
      label: 'Check Redis connection count',
      symptom:
        'Crash logs show ECONNREFUSED, or pods failing to start cleanly after OOM',
      check:
        'Open Grafana → Redis dashboard → "Redis — Connected Clients" panel\nOr: redis-cli -h <redis-host> INFO clients | grep connected_clients',
      expected_findings:
        'Normal: connected_clients < 1,200. Saturated: connected_clients > 1,800 (approaching 2,000 limit). If > 2,000, all new connections are being rejected.',
      reasoning:
        'INC-001: 14 pods × 150 connections = 2,100 theoretical max, exceeding the Redis 2,000 connection limit. New pods could not connect, causing CrashLoopBackOff. This check is the smoking gun for the thundering herd pattern.',
      citations: ['INC-001'],
      priority: 1,
      icon: 'graph',
    },
    {
      id: 'node-redis-thundering-herd',
      parent_ids: ['node-redis-connections'],
      type: 'resolution',
      label: 'Mitigate Redis connection exhaustion',
      symptom: 'Redis connected_clients > 1,800, pods failing to start',
      check:
        '1. kubectl scale deployment checkout-api -n checkout --replicas=6\n2. Verify connections drop: watch redis-cli INFO clients\n3. Patch connection pool size: kubectl set env deployment/checkout-api REDIS_MAX_CONNECTIONS=50 -n checkout\n4. Gradually restore replicas',
      expected_findings:
        'After scaling down: connected_clients drops to ~900. Remaining pods stabilize. After env patch: pool per pod reduced, replicas can scale back up safely.',
      reasoning:
        'INC-001 resolution: scaled to 6 replicas (900 connections), stabilized, then patched REDIS_MAX_CONNECTIONS=50, then restored to 10 replicas. Dynamic pool sizing formula: floor(redis_limit × 0.7 / replica_count).',
      citations: ['INC-001'],
      priority: 1,
      icon: 'terminal',
    },
    {
      id: 'node-flag-rollback',
      parent_ids: ['node-recent-deploy'],
      type: 'resolution',
      label: 'Rollback feature flag in LaunchDarkly',
      symptom: 'Flag change correlates with incident start time',
      check:
        '1. Open LaunchDarkly → Audit Log → identify the flag changed at incident start\n2. Toggle flag OFF or revert targeting\n3. Monitor checkout error rate — recovery should be visible within 30 seconds',
      expected_findings:
        'Error rate drops immediately after flag rollback. Non-USD checkout errors (422s) cease. Stripe retry webhooks recover in-flight transactions within 5 minutes.',
      reasoning:
        'INC-002: disabling strict-currency-validation at 14:47 UTC caused immediate recovery. LaunchDarkly changes propagate in seconds. If the flag is the cause, rollback is the fastest possible mitigation.',
      citations: ['INC-002'],
      priority: 1,
      icon: 'deploy',
    },
    {
      id: 'node-high-latency-slow',
      parent_ids: ['node-root'],
      type: 'check',
      label: 'Latency high but pods stable — check slow burn',
      symptom:
        'p99 latency elevated (500ms–2.5s) but error rate low, pods healthy',
      check:
        'Open Grafana → checkout-api SLOs → p99 latency panel, change time range to 7 days\nCheck: is this a sudden spike or a gradual multi-day climb?',
      expected_findings:
        'Sudden: spike within the last hour — likely a deploy or dependency change. Gradual: latency has been climbing over days — likely resource constraint or cert/connection degradation (INC-004 pattern).',
      reasoning:
        'INC-004: p99 climbed 340ms → 2.1s over 6 days before the acute phase. A 7-day view makes the slow burn visible. Treating a slow burn like an acute failure leads to the wrong investigation path.',
      citations: ['INC-004'],
      priority: 2,
      icon: 'graph',
    },
    {
      id: 'node-cert-check',
      parent_ids: ['node-high-latency-slow'],
      type: 'check',
      label: 'Check service mesh cert expiry',
      symptom: 'Gradual latency increase over days, gRPC calls to internal services slow',
      check:
        'kubectl get certificate -n checkout\nkubectl describe certificate checkout-inventory-tls -n checkout | grep "Not After"\nOr enable gRPC debug: GRPC_VERBOSITY=debug kubectl logs ... | grep -i "tls\\|certificate"',
      expected_findings:
        'Healthy: cert valid > 14 days. Expiring: "Not After" within 7 days, gRPC debug logs show "certificate has expired" or handshake retry messages.',
      reasoning:
        'INC-004: mTLS cert expired caused TLS handshake retries that held PostgreSQL connections open 10× longer than normal. The gRPC retry policy masked the TLS error as latency. GRPC_VERBOSITY=debug is the only way to surface it.',
      citations: ['INC-004'],
      priority: 1,
      icon: 'clock',
    },
    {
      id: 'node-cert-rotation',
      parent_ids: ['node-cert-check'],
      type: 'resolution',
      label: 'Rotate expired cert via cert-manager',
      symptom: 'Certificate expired or expiring within 7 days',
      check:
        'kubectl annotate certificate checkout-inventory-tls -n checkout cert-manager.io/issue-once="true"\nOr: kubectl delete certificate checkout-inventory-tls -n checkout (cert-manager will recreate)\nMonitor: kubectl get certificate -n checkout --watch',
      expected_findings:
        'New certificate issued within ~60 seconds. gRPC latency drops immediately as TLS handshakes succeed on first attempt. PostgreSQL connection pool pressure relieves within 2-3 minutes.',
      reasoning:
        'INC-004 resolution: new cert rotated at 04:04 UTC, connections recovered within 3 minutes, p99 latency returned to 340ms baseline by 04:26 UTC.',
      citations: ['INC-004'],
      priority: 1,
      icon: 'clock',
    },
    {
      id: 'node-db-check',
      parent_ids: ['node-pod-health', 'node-high-latency-slow'],
      type: 'check',
      label: 'Check PostgreSQL lock waits',
      symptom: 'High latency on order creation, connection pool errors, traffic spike context',
      check:
        'Open Grafana → PostgreSQL dashboard → "Lock Waits" panel\nOr run: SELECT count(*) FROM pg_stat_activity WHERE wait_event_type = \'Lock\';',
      expected_findings:
        'Normal: lock_wait_count < 5. Contention: lock_wait_count > 50, avg query time > 100ms. Active locks: pg_stat_activity shows many queries in "lock wait" state on the inventory table.',
      reasoning:
        'INC-005: 340 queries in lock_wait state within 4 minutes of flash sale start. PostgreSQL lock contention is non-obvious because the application logs only show timeouts, not the upstream cause. This check needs to be in the primary on-call view.',
      citations: ['INC-005'],
      priority: 2,
      icon: 'database',
    },
    {
      id: 'node-db-slow-query',
      parent_ids: ['node-db-check'],
      type: 'check',
      label: 'Identify slow query with pg_stat_statements',
      symptom: 'Lock wait count > 50, high query duration',
      check:
        "SELECT query, calls, mean_exec_time, rows FROM pg_stat_statements ORDER BY mean_exec_time DESC LIMIT 5;\nThen: EXPLAIN ANALYZE <the slow query>;",
      expected_findings:
        'INC-005 pattern: INSERT INTO order_items...SELECT FROM inventory averaging 287ms (should be <5ms). EXPLAIN shows "Seq Scan on inventory" with hundreds of thousands of rows removed by filter — missing index.',
      reasoning:
        'INC-005: pg_stat_statements identified the INSERT/SELECT on inventory as the culprit (8,421 calls at 287ms avg). EXPLAIN ANALYZE confirmed sequential scan on 280,000 rows. Without this query, the cause would have taken much longer to find.',
      citations: ['INC-005'],
      priority: 1,
      icon: 'database',
    },
    {
      id: 'node-db-resolution',
      parent_ids: ['node-db-slow-query'],
      type: 'resolution',
      label: 'Add missing index, relax isolation',
      symptom: 'Sequential scan causing lock contention under high concurrency',
      check:
        '-- Immediate mitigation (reduces lock scope):\nSET default_transaction_isolation = \'read committed\';\n\n-- Permanent fix (non-blocking, runs concurrently with writes):\nCREATE INDEX CONCURRENTLY idx_inventory_sku_warehouse ON inventory(sku_id, warehouse_id);\n\n-- Restore isolation after index is built:\nSET default_transaction_isolation = \'serializable\';',
      expected_findings:
        'Isolation change: lock wait queue drains within 2-3 minutes, error rate drops from 67% to ~12%. Index creation: takes ~13 minutes on 280k rows. After index: query time drops from 287ms to <5ms, error rate returns to baseline.',
      reasoning:
        'INC-005 resolution: isolation change at 12:19 UTC dropped error rate from 67% to 12%; index completed at 12:31 UTC and dropped to 0.4%. The two-step approach lets you mitigate immediately while the permanent fix builds.',
      citations: ['INC-005'],
      priority: 1,
      icon: 'database',
    },
    {
      id: 'node-external-dep',
      parent_ids: ['node-pod-health'],
      type: 'check',
      label: 'Check external dependency status',
      symptom: 'Pods healthy, no internal errors, but orders not completing',
      check:
        'Check Stripe status page: status.stripe.com\nCheck webhook queue depth: Grafana → RabbitMQ dashboard → "checkout-webhook queue depth"\nCheck pending order rate: Grafana → checkout-api SLOs → "Order Pending Rate" panel',
      expected_findings:
        'Normal: webhook queue depth < 100, pending rate < 2%. Stripe outage: status.stripe.com shows "Webhook Delivery Degraded", queue depth climbing (INC-003 peak: 47,000), pending rate > 40%.',
      reasoning:
        'INC-003: Stripe webhook delivery degraded for 3h 22m. Application pods were completely healthy — no errors. The only signals were queue depth (unmonitored) and order pending rate (alerted at 40%). Stripe status page is the definitive source.',
      citations: ['INC-003'],
      priority: 1,
      icon: 'network',
    },
    {
      id: 'node-webhook-backlog',
      parent_ids: ['node-external-dep'],
      type: 'resolution',
      label: 'Handle Stripe webhook backlog',
      symptom: 'Stripe outage resolved but orders still stuck pending',
      check:
        '1. Wait for Stripe to resolve their incident (monitor status.stripe.com)\n2. Once resolved, check queue depth — should drain automatically\n3. For orders that missed Stripe retries: use Stripe Dashboard → Webhooks → "Resend" for failed events\n4. For bulk reconciliation: run reconciliation script against Stripe API for order IDs in pending state > 1h',
      expected_findings:
        'Queue drains within 20-30 minutes of Stripe recovery. Automatic retries handle ~85% of orders. Remaining ~15% require manual replay via Stripe Dashboard or reconciliation script.',
      reasoning:
        'INC-003 resolution: queue drained after Stripe resolved at 15:09 UTC. ~1,200 orders required manual replay. Stripe\'s webhook retry window is ~72 hours, so there is time to do this carefully.',
      citations: ['INC-003'],
      priority: 1,
      icon: 'network',
    },
    {
      id: 'node-memory-pressure',
      parent_ids: ['node-pods-crashing'],
      type: 'check',
      label: 'Check pod memory usage vs limits',
      symptom: 'OOMKilled pods or memory approaching 512Mi limit',
      check:
        'kubectl top pods -n checkout -l app=checkout-api\nPromQL: container_memory_usage_bytes{namespace="checkout",pod=~"checkout-api.*"} / container_spec_memory_limit_bytes{namespace="checkout",pod=~"checkout-api.*"}',
      expected_findings:
        'Normal: memory usage < 70% of limit. Pressure: usage > 90% (>460Mi of 512Mi), OOMKill risk. INC-001: pods running 470–495Mi of 512Mi — virtually no headroom for traffic spikes.',
      reasoning:
        'INC-001 and INC-003 both had pods approaching memory limits under load. Memory pressure compounds other problems: a pod near OOM is more vulnerable to thundering herd patterns. Check this alongside connection pool investigation.',
      citations: ['INC-001', 'INC-003'],
      priority: 1,
      icon: 'graph',
    },
  ],
}

// Simulation responses for demo mode — keyed by turn number
// These simulate the INC-001 memory pressure cascade drill
export const MOCK_DRILL_ALERT =
  'p99 latency on checkout-api just hit 4.2s, error rate climbing to 12%. PagerDuty SEV-2 triggered. checkout-api pods showing restart activity.'

export const MOCK_DRILL_INITIAL_ACTIONS = [
  'Check pod health: kubectl get pods -n checkout',
  'Open Grafana checkout-api SLOs dashboard',
  'Check for recent deployments: kubectl rollout history',
  'Check Stripe status page',
]

export const MOCK_SIMULATION_TURNS: Record<string, SimulationResponse> = {
  'Check pod health: kubectl get pods -n checkout': {
    observation: `$ kubectl get pods -n checkout -l app=checkout-api
NAME                           READY   STATUS             RESTARTS   AGE
checkout-api-7d9f4b-xk2pl      0/1     CrashLoopBackOff   7          12m
checkout-api-7d9f4b-mn4rs      1/1     Running            0          45m
checkout-api-7d9f4b-pq9wz      0/1     CrashLoopBackOff   5          8m
checkout-api-7d9f4b-rt2kl      1/1     Running            2          18m
checkout-api-7d9f4b-vb8cx      0/1     OOMKilled          0          2m
checkout-api-7d9f4b-ws1ld      1/1     Running            0          45m

3 pods in CrashLoopBackOff or OOMKilled. Healthy pods: 3.`,
    is_resolved: false,
    is_on_track: true,
    hint: null,
    suggested_actions: [
      'Read crash logs: kubectl logs checkout-api-7d9f4b-xk2pl -n checkout --previous',
      'Check memory usage: kubectl top pods -n checkout',
      'Check Redis connection count in Grafana',
      'Check for recent deployments',
    ],
  },
  'Open Grafana checkout-api SLOs dashboard': {
    observation: `Grafana — checkout-api SLOs dashboard

Error Rate (5m): 18.3% ▲ (baseline: 0.4%)
p99 Latency: 4.2s ▲ (baseline: 340ms)
Request Rate: 8,240 req/min (normal for this time of day)

Endpoint breakdown:
  POST /v1/orders    → 22.1% error rate
  GET  /v1/cart      → 0.8% error rate (healthy)
  POST /v1/payments  → 0.3% error rate (healthy)

Errors concentrated on order creation. Traffic volume normal — this is not a traffic spike.`,
    is_resolved: false,
    is_on_track: true,
    hint: null,
    suggested_actions: [
      'Check pod health: kubectl get pods -n checkout',
      'Check for recent deployments',
      'Check Stripe status page',
      'Check PostgreSQL lock waits',
    ],
  },
  'Check for recent deployments: kubectl rollout history': {
    observation: `$ kubectl rollout history deployment/checkout-api -n checkout
REVISION  CHANGE-CAUSE
1         initial deploy — 2024-01-10
2         update redis client timeout — 2024-02-14
3         bump node version to 20.11 — 2024-03-01

Last deploy was 23 days ago. No recent rollout.

$ # Checking LaunchDarkly audit log...
No flag changes in the last 4 hours.`,
    is_resolved: false,
    is_on_track: false,
    hint: null,
    suggested_actions: [
      'Check pod health: kubectl get pods -n checkout',
      'Open Grafana checkout-api SLOs dashboard',
      'Check Redis connection count in Grafana',
      'Check Stripe status page',
    ],
  },
  'Check Stripe status page': {
    observation: `status.stripe.com

System Status: ✅ All Systems Operational
API: Operational
Dashboard: Operational
Webhooks: Operational
Payments: Operational

Last incident: 2024-01-18 (resolved)

Stripe is healthy. This is not a Stripe issue.`,
    is_resolved: false,
    is_on_track: false,
    hint: null,
    suggested_actions: [
      'Check pod health: kubectl get pods -n checkout',
      'Open Grafana checkout-api SLOs dashboard',
      'Check Redis connection count in Grafana',
      'Check for recent deployments',
    ],
  },
  'Read crash logs: kubectl logs checkout-api-7d9f4b-xk2pl -n checkout --previous': {
    observation: `$ kubectl logs checkout-api-7d9f4b-xk2pl -n checkout --previous --tail=30

[2024-03-14T03:51:02Z] INFO  Server starting on port 3000
[2024-03-14T03:51:02Z] INFO  Connecting to Redis at 10.128.0.45:6379
[2024-03-14T03:51:02Z] ERROR Redis connection refused at 10.128.0.45:6379
                              at RedisClient._createSocket (redis/lib/createClient.js:52)
[2024-03-14T03:51:03Z] INFO  Retry 1/3: connecting to Redis...
[2024-03-14T03:51:05Z] ERROR Redis connection refused at 10.128.0.45:6379
[2024-03-14T03:51:07Z] INFO  Retry 2/3: connecting to Redis...
[2024-03-14T03:51:09Z] ERROR Redis connection refused at 10.128.0.45:6379
[2024-03-14T03:51:09Z] FATAL could not initialize connection pool after 3 attempts. Exiting.

Exit code: 1`,
    is_resolved: false,
    is_on_track: true,
    hint: null,
    suggested_actions: [
      'Check Redis connection count: Grafana → Redis dashboard → Connected Clients',
      'Check memory usage: kubectl top pods -n checkout',
      'Check how many replicas are running vs expected',
      'Try connecting to Redis manually to verify it is up',
    ],
  },
  'Check Redis connection count: Grafana → Redis dashboard → Connected Clients': {
    observation: `Grafana — Redis dashboard — Connected Clients panel

Current connected_clients: 2,312
Redis maxclients setting: 2,000
⚠️  OVER LIMIT — new connections are being rejected

Timeline:
  03:42 UTC  —   960 connections (8 pods × 120 baseline)
  03:46 UTC  — 1,248 connections (HPA scaled to 10 pods)
  03:49 UTC  — 1,890 connections (HPA scaled to 14 pods)
  03:51 UTC  — 2,340 connections (crashing pods retrying on restart)
  Now        — 2,312 connections (3 stuck pods in TIME_WAIT)

Pool size per pod: 150 connections
Pods attempting to connect: 14+ (including restarts)
14 × 150 = 2,100 theoretical — already over the 2,000 limit`,
    is_resolved: false,
    is_on_track: true,
    hint: null,
    suggested_actions: [
      'Scale down replicas to relieve Redis pressure: kubectl scale deployment checkout-api -n checkout --replicas=6',
      'Check REDIS_MAX_CONNECTIONS env var to see current pool size',
      'Check if Redis itself is healthy or also degraded',
      'Page the Redis admin to increase maxclients',
    ],
  },
  'Scale down replicas to relieve Redis pressure: kubectl scale deployment checkout-api -n checkout --replicas=6':
    {
      observation: `$ kubectl scale deployment checkout-api -n checkout --replicas=6
deployment.apps/checkout-api scaled

$ # Watching pod status...
checkout-api-7d9f4b-mn4rs   1/1  Running   0   47m  ✓
checkout-api-7d9f4b-rt2kl   1/1  Running   2   20m  ✓
checkout-api-7d9f4b-ws1ld   1/1  Running   0   47m  ✓
checkout-api-7d9f4b-vx4nm   1/1  Running   0   3m   ✓
checkout-api-7d9f4b-pk8rz   1/1  Running   0   2m   ✓
checkout-api-7d9f4b-jl3qw   1/1  Running   0   1m   ✓

CrashLoopBackOff pods terminated.
Redis connected_clients: 900 (6 pods × 150)
Error rate dropping: 18% → 11% → 6% → 2.1%
p99 latency: 4.2s → 2.1s → 890ms`,
      is_resolved: false,
      is_on_track: true,
      hint: null,
      suggested_actions: [
        'Reduce connection pool size before scaling back up: kubectl set env deployment/checkout-api REDIS_MAX_CONNECTIONS=50 -n checkout',
        'Monitor error rate — is it still falling?',
        'Check if 6 replicas can handle current traffic load',
        'Scale back up to 10 pods now that Redis pressure is relieved',
      ],
    },
  'Reduce connection pool size before scaling back up: kubectl set env deployment/checkout-api REDIS_MAX_CONNECTIONS=50 -n checkout':
    {
      observation: `$ kubectl set env deployment/checkout-api -n checkout REDIS_MAX_CONNECTIONS=50
deployment.apps/checkout-api env updated

Rolling restart triggered (env change requires pod restart)...

New pod pool size: 50 connections per pod
At 10 pods: 500 total connections (25% of Redis 2,000 limit — safe headroom)

$ kubectl scale deployment checkout-api -n checkout --replicas=10
deployment.apps/checkout-api scaled

All 10 pods running. Redis connected_clients: 498
Error rate: 0.6% (baseline is 0.4%)
p99 latency: 380ms (baseline: 340ms)

✅ Incident mitigated. Service recovering.`,
      is_resolved: true,
      is_on_track: true,
      hint: null,
      suggested_actions: [],
      debrief: {
        incident_id: 'INC-001',
        incident_title:
          'Memory pressure cascade triggers pod eviction loop during Black Friday ramp',
        resolution_path:
          'Identified CrashLoopBackOff pods → read crash logs → found Redis ECONNREFUSED → checked Redis connected_clients (2,312 > 2,000 limit) → scaled down to 6 replicas to relieve pressure → patched REDIS_MAX_CONNECTIONS=50 → scaled back to 10 replicas. Total time to mitigate: ~37 minutes from alert.',
        divergence_points: [],
      },
    },
}
