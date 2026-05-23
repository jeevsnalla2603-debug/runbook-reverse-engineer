'use client'

interface Props {
  alert: string
  serviceName: string
}

export default function AlertBanner({ alert, serviceName }: Props) {
  return (
    <div
      className="rounded-xl p-4 pulse-alert"
      style={{
        background: 'rgba(255, 110, 110, 0.06)',
        border: '1px solid rgba(255, 110, 110, 0.4)',
      }}
    >
      {/* PagerDuty-style header */}
      <div className="flex items-center gap-3 mb-3">
        <span
          className="block w-2.5 h-2.5 rounded-full flex-shrink-0"
          style={{ background: 'var(--accent-red)', boxShadow: '0 0 8px var(--accent-red)' }}
        />
        <span className="mono text-xs" style={{ color: 'var(--accent-red)' }}>
          PAGERDUTY · SEV-2 · {serviceName.toUpperCase()} · TRIGGERED NOW
        </span>
      </div>

      {/* Alert body */}
      <p
        className="mono text-sm leading-relaxed"
        style={{ color: 'var(--text-primary)' }}
      >
        {alert}
      </p>

      {/* Fake metrics */}
      <div className="flex gap-4 mt-3">
        {[
          { label: 'p99 latency', value: '4.2s', bad: true },
          { label: 'error rate', value: '12%', bad: true },
          { label: 'req/min', value: '8,240', bad: false },
        ].map(({ label, value, bad }) => (
          <div key={label}>
            <div
              className="mono text-xs"
              style={{ color: bad ? 'var(--accent-red)' : 'var(--text-secondary)' }}
            >
              {value}
            </div>
            <div className="mono" style={{ fontSize: '9px', color: 'var(--text-muted)' }}>
              {label}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
