'use client'

import { useState } from 'react'
import { readRunbook } from '@/lib/read-runbook'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import IncidentCard from '@/components/ingest/IncidentCard'
import GenerationProgress from '@/components/ingest/GenerationProgress'
import serviceData from '@/data/sample-service.json'
import type { Incident } from '@/lib/types'

const GENERATION_STEPS = [
  'Reading incident 1 of 5 — INC-001: Memory pressure cascade',
  'Reading incident 2 of 5 — INC-002: LaunchDarkly flag misconfiguration',
  'Reading incident 3 of 5 — INC-003: Stripe webhook outage',
  'Reading incident 4 of 5 — INC-004: mTLS certificate expiry',
  'Reading incident 5 of 5 — INC-005: Database lock contention',
  'Extracting failure patterns and recurrence weights',
  'Identifying convergent investigation paths',
  'Building decision tree with citations',
  'Checking graph links and incident citations',
]

type StepStatus = 'pending' | 'active' | 'done'

export default function IngestPage() {
  const router = useRouter()
  const [sample, setSample] = useState(false)
  const [generating, setGenerating] = useState(false)
  const [stepStatuses, setStepStatuses] = useState<StepStatus[]>(
    GENERATION_STEPS.map(() => 'pending')
  )
  const [error, setError] = useState<string | null>(null)

  const incidents = serviceData.incidents as Incident[]

  async function handleGenerate() {
    setGenerating(true)
    setError(null)
    setStepStatuses(GENERATION_STEPS.map(() => 'pending'))

    try {
      const response = await fetch('/api/generate-runbook', {
        signal: AbortSignal.timeout(120000),
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ incidents }),
      })

      if (!response.ok) {
        throw new Error(`Generation failed: ${response.statusText}`)
      }

      if (!response.body) throw new Error('No response body')

      setSample(response.headers.get('X-Runbook-Mode') === 'sample')
      const runbook = await readRunbook(response.body, (index) => {
        if (index < 0 || index >= GENERATION_STEPS.length) return
        setStepStatuses(GENERATION_STEPS.map((_, i) => i < index ? 'done' : i === index ? 'active' : 'pending'))
      })
      sessionStorage.setItem('runbook', JSON.stringify(runbook))
      sessionStorage.setItem('runbook-mode', response.headers.get('X-Runbook-Mode') ?? 'sample')
      setStepStatuses(GENERATION_STEPS.map(() => 'done'))
      router.push('/runbook')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Generation failed')
      setGenerating(false)
      setStepStatuses(GENERATION_STEPS.map(() => 'pending'))
    }
  }

  return (
    <main style={{ background: 'var(--bg-primary)', minHeight: '100vh' }}>
      {/* Nav */}
      <nav
        className="flex items-center justify-between px-8 py-4 border-b"
        style={{ borderColor: 'var(--border)', background: 'var(--bg-secondary)' }}
      >
        <Link href="/" className="flex items-center gap-2">
          <span style={{ color: 'var(--accent-green)' }}>⬡</span>
          <span className="font-semibold tracking-tight" style={{ color: 'var(--text-primary)' }}>
            runbook<span style={{ color: 'var(--accent-green)' }}>·</span>re
          </span>
        </Link>
        <div className="flex items-center gap-2 mono text-xs" style={{ color: 'var(--text-muted)' }}>
          <span style={{ color: 'var(--accent-green)' }}>●</span>
          {serviceData.service}
        </div>
      </nav>

      <div className="max-w-4xl mx-auto px-8 py-12">
        {/* Header */}
        <div className="mb-8">
          <div className="mono text-xs mb-2" style={{ color: 'var(--text-muted)' }}>
            Step 1 of 2 · Knowledge ingestion
          </div>
          <h1 className="text-3xl font-bold mb-2" style={{ color: 'var(--text-primary)' }}>
            {serviceData.service}
          </h1>
          <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
            {serviceData.description}
          </p>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-3 gap-4 mb-8">
          {[
            { label: 'Incidents', value: incidents.length, color: 'var(--accent-blue)' },
            { label: 'SEV-1s', value: incidents.filter((i) => i.severity === 'SEV-1').length, color: 'var(--accent-red)' },
            { label: 'SEV-2s', value: incidents.filter((i) => i.severity === 'SEV-2').length, color: 'var(--accent-orange)' },
          ].map(({ label, value, color }) => (
            <div
              key={label}
              className="rounded-lg p-4"
              style={{ background: 'var(--bg-card)', border: '1px solid var(--border)' }}
            >
              <div className="text-2xl font-bold mono mb-1" style={{ color }}>
                {value}
              </div>
              <div className="text-xs" style={{ color: 'var(--text-muted)' }}>
                {label}
              </div>
            </div>
          ))}
        </div>

        {/* Incidents */}
        <div className="mb-8">
          <h2 className="text-sm font-semibold mb-3" style={{ color: 'var(--text-secondary)' }}>
            Past incidents — click to preview
          </h2>
          <div className="space-y-3">
            {incidents.map((incident, i) => (
              <IncidentCard key={incident.id} incident={incident} index={i} />
            ))}
          </div>
        </div>

        {/* Generation */}
        {!generating ? (
          <div className="space-y-4">
            {error && (
              <div
                className="p-4 rounded-lg mono text-sm"
                style={{
                  background: 'rgba(255, 110, 110, 0.1)',
                  border: '1px solid rgba(255, 110, 110, 0.3)',
                  color: 'var(--accent-red)',
                }}
              >
                <span role="alert">{error}</span> <Link href="/runbook" className="underline">Open runbook</Link>
              </div>
            )}
            <button
              onClick={handleGenerate}
              className="w-full py-4 rounded-xl font-semibold text-sm transition-all"
              style={{
                background: 'var(--accent-green)',
                color: '#0a0a0f',
              }}
            >
              Generate runbook from these {incidents.length} incidents →
            </button>
          </div>
        ) : (
          <GenerationProgress
            steps={GENERATION_STEPS.map((label, i) => ({
              label,
              status: stepStatuses[i],
            }))}
            isDemoMode={sample}
          />
        )}
      </div>
    </main>
  )
}
