'use client'

import { memo } from 'react'
import { Handle, Position } from '@xyflow/react'
import type { RunbookNode as RunbookNodeData } from '@/lib/types'

const ICON_MAP: Record<string, string> = {
  alert: '🔴',
  terminal: '⬛',
  graph: '📈',
  clock: '⏱',
  database: '🗄',
  network: '🌐',
  deploy: '🚀',
}

const TYPE_COLORS: Record<string, { bg: string; border: string; label: string }> = {
  symptom: {
    bg: 'rgba(255, 110, 110, 0.08)',
    border: 'rgba(255, 110, 110, 0.4)',
    label: 'var(--accent-red)',
  },
  check: {
    bg: 'rgba(88, 166, 255, 0.08)',
    border: 'rgba(88, 166, 255, 0.35)',
    label: 'var(--accent-blue)',
  },
  resolution: {
    bg: 'rgba(57, 211, 83, 0.08)',
    border: 'rgba(57, 211, 83, 0.4)',
    label: 'var(--accent-green)',
  },
}

type NodeData = RunbookNodeData & {
  isSelected: boolean
  onSelect: (node: RunbookNodeData) => void
}

interface Props {
  data: NodeData
}

function RunbookNode({ data }: Props) {
  const colors = TYPE_COLORS[data.type] ?? TYPE_COLORS.check
  const icon = ICON_MAP[data.icon] ?? '⬛'
  const isRoot = data.parent_ids.length === 0

  return (
    <>
      {/* Target handle (top) — not shown for root */}
      {!isRoot && (
        <Handle
          type="target"
          position={Position.Top}
          style={{ background: 'var(--border-bright)', border: 'none', width: 8, height: 8 }}
        />
      )}

      <button
        onClick={() => data.onSelect(data)}
        className="text-left transition-all"
        style={{
          background: data.isSelected ? colors.bg : 'var(--bg-card)',
          border: `1px solid ${data.isSelected ? colors.border : 'var(--border)'}`,
          borderRadius: '10px',
          padding: '10px 14px',
          minWidth: '180px',
          maxWidth: '220px',
          cursor: 'pointer',
          boxShadow: data.isSelected ? `0 0 0 2px ${colors.border}` : 'none',
          transition: 'all 0.15s ease',
        }}
      >
        {/* Icon + type badge */}
        <div className="flex items-center justify-between mb-2">
          <span style={{ fontSize: '14px' }}>{icon}</span>
          <span
            className="mono"
            style={{
              fontSize: '9px',
              color: colors.label,
              background: `${colors.bg}`,
              border: `1px solid ${colors.border}`,
              padding: '1px 5px',
              borderRadius: '4px',
              textTransform: 'uppercase',
              letterSpacing: '0.05em',
            }}
          >
            {data.type}
          </span>
        </div>

        {/* Label */}
        <div
          style={{
            fontSize: '11px',
            fontWeight: 600,
            color: 'var(--text-primary)',
            lineHeight: 1.3,
            marginBottom: '6px',
          }}
        >
          {data.label}
        </div>

        {/* Citations */}
        {data.citations.length > 0 && (
          <div className="flex flex-wrap gap-1">
            {data.citations.map((c) => (
              <span
                key={c}
                className="mono"
                style={{
                  fontSize: '9px',
                  color: 'var(--text-muted)',
                  background: 'var(--bg-secondary)',
                  padding: '1px 4px',
                  borderRadius: '3px',
                }}
              >
                {c}
              </span>
            ))}
          </div>
        )}

        {/* Priority indicator (small dot cluster for priority 1) */}
        {data.priority === 1 && (
          <div style={{ marginTop: '6px' }}>
            <span
              className="mono"
              style={{
                fontSize: '8px',
                color: 'var(--accent-yellow)',
                letterSpacing: '1px',
              }}
            >
              ● ● CHECK FIRST
            </span>
          </div>
        )}
      </button>

      {/* Source handle (bottom) */}
      <Handle
        type="source"
        position={Position.Bottom}
        style={{ background: 'var(--border-bright)', border: 'none', width: 8, height: 8 }}
      />
    </>
  )
}

export default memo(RunbookNode)
