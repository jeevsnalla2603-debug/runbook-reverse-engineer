import service from '@/data/sample-service.json'
import { MOCK_RUNBOOK } from '@/lib/mock-responses'
import Link from 'next/link'

export default function LandingPage() {
  return (
    <main style={{ background: 'var(--bg-primary)' }} className="min-h-screen">
      {/* Nav */}
      <nav
        className="flex items-center justify-between px-8 py-4 border-b"
        style={{ borderColor: 'var(--border)', background: 'var(--bg-secondary)' }}
      >
        <div className="flex items-center gap-2">
          <span style={{ color: 'var(--accent-green)' }} className="text-xl">⬡</span>
          <span className="font-semibold tracking-tight" style={{ color: 'var(--text-primary)' }}>
            runbook<span style={{ color: 'var(--accent-green)' }}>·</span>re
          </span>
        </div>
        <div className="flex items-center gap-4">
          <span
            className="text-xs px-2 py-1 rounded mono"
            style={{ background: 'var(--bg-card)', color: 'var(--accent-yellow)', border: '1px solid var(--border)' }}
          >
            SRE LAB
          </span>
          <a
            href="https://github.com/jeevsnalla2603-debug/runbook-reverse-engineer"
            className="text-sm"
            style={{ color: 'var(--text-secondary)' }}
          >
            GitHub
          </a>
        </div>
      </nav>

      {/* Hero */}
      <section className="max-w-5xl mx-auto px-5 sm:px-8 pt-12 sm:pt-20 pb-16">
        {/* Status badge */}
        <div className="flex items-center gap-2 mb-8">
          <span
            className="inline-block w-2 h-2 rounded-full"
            style={{ background: 'var(--accent-red)' }}
          />
          <span className="mono text-xs" style={{ color: 'var(--accent-red)' }}>
            SEV-2 · checkout-api · p99 latency 4.2s · error rate climbing
          </span>
        </div>

        <h1
          className="text-4xl sm:text-5xl font-bold tracking-tight leading-tight mb-6"
          style={{ color: 'var(--text-primary)' }}
        >
          What do you check first<br />
          <span style={{ color: 'var(--accent-green)' }}>when checkout fails?</span>
        </h1>
        <p className="text-lg sm:text-xl mb-7 max-w-2xl leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
          Explore five checkout incidents as a diagnostic graph. Trace a command to its source, then work through a simulated outage and see where your investigation diverges.
        </p>
        <div className="grid grid-cols-3 gap-2 mb-8 max-w-2xl">
          {[
            [service.incidents.length, 'Source incidents'],
            [MOCK_RUNBOOK.nodes.length, 'Sample nodes'],
            [MOCK_RUNBOOK.nodes.filter(node => node.parent_ids.length > 1).length, 'Shared steps'],
          ].map(([value, label]) => <div key={label} className="rounded-lg border p-4" style={{ borderColor: 'var(--border)', background: 'var(--bg-card)' }}>
            <p className="mono text-2xl font-semibold" style={{ color: 'var(--accent-green)' }}>{value}</p>
            <p className="text-xs mt-2" style={{ color: 'var(--text-secondary)' }}>{label}</p>
          </div>)}
        </div>

        {/* CTAs */}
        <div className="flex flex-col sm:flex-row gap-4">
          <Link
            href="/runbook"
            className="inline-flex items-center gap-2 px-6 py-3 rounded-lg font-semibold text-sm transition-all"
            style={{
              background: 'var(--accent-green)',
              color: '#0a0a0f',
            }}
          >
            <span aria-hidden="true">▶</span>
            Explore the runbook
          </Link>
          <Link
            href="/ingest"
            className="inline-flex items-center gap-2 px-6 py-3 rounded-lg font-semibold text-sm border transition-all"
            style={{
              borderColor: 'var(--border-bright)',
              color: 'var(--text-primary)',
              background: 'transparent',
            }}
          >
            <span aria-hidden="true">↗</span>
            Inspect the five incidents
          </Link>
        </div>
      </section>

      {/* How it works */}
      <section
        className="border-t border-b py-16"
        style={{ borderColor: 'var(--border)', background: 'var(--bg-secondary)' }}
      >
        <div className="max-w-5xl mx-auto px-8">
          <h2 className="text-xs font-semibold uppercase tracking-widest mb-10" style={{ color: 'var(--text-muted)' }}>
            How it works
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {[
              {
                step: '01',
                icon: '📄',
                title: 'Ingest incident history',
                desc: 'Inspect the timelines and causes of five checkout incidents. Generate a new graph with a server key or explore the included example.',
                color: 'var(--accent-blue)',
              },
              {
                step: '02',
                icon: '⬡',
                title: 'Build the decision tree',
                desc: 'Recurring failure classes are weighted to the root. Each check is specific: exact kubectl commands, Grafana panels, PromQL queries from your actual incidents.',
                color: 'var(--accent-green)',
              },
              {
                step: '03',
                icon: '🔥',
                title: 'Run drills',
                desc: 'Start a drill, choose an investigation step, and compare the route you took with the resolution.',
                color: 'var(--accent-orange)',
              },
            ].map(({ step, icon, title, desc, color }) => (
              <div
                key={step}
                className="p-6 rounded-xl"
                style={{ background: 'var(--bg-card)', border: '1px solid var(--border)' }}
              >
                <div className="flex items-center gap-3 mb-4">
                  <span className="mono text-xs" style={{ color: 'var(--text-muted)' }}>{step}</span>
                  <span className="text-2xl">{icon}</span>
                </div>
                <h3 className="font-semibold mb-2" style={{ color }}>
                  {title}
                </h3>
                <p className="text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                  {desc}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Problem framing */}
      <section className="max-w-5xl mx-auto px-8 py-16">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-12 items-center">
          <div>
            <h2 className="text-3xl font-bold mb-4" style={{ color: 'var(--text-primary)' }}>
              Tribal knowledge dies.
              <br />
              <span style={{ color: 'var(--accent-purple)' }}>Patterns don&apos;t.</span>
            </h2>
            <p className="mb-4 leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
              When your most experienced SRE leaves, they take years of incident intuition with them.
              The new on-call inherits 50+ postmortems that are impossible to read before a 3am
              incident — and even harder to recall under pressure.
            </p>
            <p className="leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
              The insight patterns in those postmortems are real: &ldquo;memory pressure almost
              always precedes connection pool failure&rdquo;, &ldquo;check the feature flag audit
              log before assuming infrastructure&rdquo;. This tool extracts those patterns and makes
              them navigable.
            </p>
          </div>

          {/* Terminal mockup */}
          <div
            className="rounded-xl overflow-hidden"
            style={{ background: 'var(--bg-card)', border: '1px solid var(--border)' }}
          >
            <div
              className="flex items-center gap-2 px-4 py-3 border-b"
              style={{ borderColor: 'var(--border)', background: 'var(--bg-secondary)' }}
            >
              <span className="w-3 h-3 rounded-full" style={{ background: 'var(--accent-red)' }} />
              <span className="w-3 h-3 rounded-full" style={{ background: 'var(--accent-yellow)' }} />
              <span className="w-3 h-3 rounded-full" style={{ background: 'var(--accent-green)' }} />
              <span className="mono text-xs ml-2" style={{ color: 'var(--text-muted)' }}>
                checkout-api · drill mode
              </span>
            </div>
            <div className="p-4 mono text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
              <div style={{ color: 'var(--accent-red)' }}>
                🔴 ALERT: p99 latency 4.2s · error rate 12%
              </div>
              <br />
              <div style={{ color: 'var(--text-muted)' }}>What do you check first?</div>
              <br />
              <div
                className="p-2 rounded"
                style={{ background: 'var(--bg-card-hover)', color: 'var(--accent-green)', border: '1px solid var(--border-bright)' }}
              >
                → kubectl get pods -n checkout
              </div>
              <br />
              <div style={{ color: 'var(--accent-blue)' }}>
                3 pods in CrashLoopBackOff<br />
                ECONNREFUSED at 10.128.0.45:6379
              </div>
              <br />
              <div style={{ color: 'var(--text-muted)' }}>Looks like Redis. What next?</div>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer
        className="border-t px-8 py-6 flex items-center justify-between"
        style={{ borderColor: 'var(--border)', background: 'var(--bg-secondary)' }}
      >
        <span className="mono text-xs" style={{ color: 'var(--text-muted)' }}>
          runbook.re · portfolio project
        </span>
        <Link
          href="/ingest"
          className="mono text-xs px-4 py-2 rounded"
          style={{
            background: 'var(--bg-card)',
            color: 'var(--accent-green)',
            border: '1px solid var(--border)',
          }}
        >
          get started →
        </Link>
      </footer>
    </main>
  )
}
