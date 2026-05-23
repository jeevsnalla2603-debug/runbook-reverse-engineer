'use client'

import { useCallback, useMemo, useState } from 'react'
import {
  ReactFlow,
  Background,
  Controls,
  MiniMap,
  useNodesState,
  useEdgesState,
  addEdge,
  type Node,
  type Edge,
  type Connection,
  MarkerType,
  BackgroundVariant,
} from '@xyflow/react'
import '@xyflow/react/dist/style.css'
import dagre from '@dagrejs/dagre'
import RunbookNodeComponent from './RunbookNode'
import NodeDetailPanel from './NodeDetailPanel'
import type { RunbookNode, Runbook, Incident } from '@/lib/types'

const NODE_WIDTH = 230
const NODE_HEIGHT = 120

function layoutDAG(
  nodes: Node[],
  edges: Edge[]
): { nodes: Node[]; edges: Edge[] } {
  const g = new dagre.graphlib.Graph()
  g.setDefaultEdgeLabel(() => ({}))
  g.setGraph({ rankdir: 'TB', nodesep: 40, ranksep: 60, marginx: 40, marginy: 40 })

  nodes.forEach((n) => g.setNode(n.id, { width: NODE_WIDTH, height: NODE_HEIGHT }))
  edges.forEach((e) => g.setEdge(e.source, e.target))

  dagre.layout(g)

  return {
    nodes: nodes.map((n) => {
      const pos = g.node(n.id)
      return {
        ...n,
        position: {
          x: pos.x - NODE_WIDTH / 2,
          y: pos.y - NODE_HEIGHT / 2,
        },
      }
    }),
    edges,
  }
}

const nodeTypes = { runbookNode: RunbookNodeComponent }

interface Props {
  runbook: Runbook
  incidents: Incident[]
}

export default function DecisionTree({ runbook, incidents }: Props) {
  const [selectedNode, setSelectedNode] = useState<RunbookNode | null>(null)

  const incidentMap = useMemo(
    () =>
      Object.fromEntries(incidents.map((i) => [i.id, { title: i.title, date: i.date }])),
    [incidents]
  )

  const handleSelect = useCallback((node: RunbookNode) => {
    setSelectedNode((prev) => (prev?.id === node.id ? null : node))
  }, [])

  const { nodes: layoutedNodes, edges: layoutedEdges } = useMemo(() => {
    const rfNodes: Node[] = runbook.nodes.map((n) => ({
      id: n.id,
      type: 'runbookNode',
      position: { x: 0, y: 0 },
      data: {
        ...n,
        isSelected: selectedNode?.id === n.id,
        onSelect: handleSelect,
      },
    }))

    // Build edges from parent_ids (DAG)
    const rfEdges: Edge[] = []
    runbook.nodes.forEach((n) => {
      n.parent_ids.forEach((parentId) => {
        rfEdges.push({
          id: `${parentId}→${n.id}`,
          source: parentId,
          target: n.id,
          type: 'smoothstep',
          animated: n.type === 'check',
          markerEnd: {
            type: MarkerType.ArrowClosed,
            color: n.type === 'resolution' ? '#39d353' : '#3a3a50',
          },
          style: {
            stroke:
              n.type === 'resolution'
                ? 'rgba(57, 211, 83, 0.5)'
                : n.type === 'symptom'
                ? 'rgba(255, 110, 110, 0.4)'
                : 'rgba(88, 166, 255, 0.35)',
            strokeWidth: 1.5,
          },
        })
      })
    })

    return layoutDAG(rfNodes, rfEdges)
  }, [runbook.nodes, selectedNode?.id, handleSelect])

  const [nodes, , onNodesChange] = useNodesState(layoutedNodes)
  const [edges, setEdges, onEdgesChange] = useEdgesState(layoutedEdges)

  const onConnect = useCallback(
    (params: Connection) => setEdges((eds) => addEdge(params, eds)),
    [setEdges]
  )

  return (
    <div className="flex h-full gap-0">
      {/* Tree */}
      <div className="flex-1 relative" style={{ minWidth: 0 }}>
        <ReactFlow
          nodes={nodes}
          edges={edges}
          onNodesChange={onNodesChange}
          onEdgesChange={onEdgesChange}
          onConnect={onConnect}
          nodeTypes={nodeTypes}
          fitView
          fitViewOptions={{ padding: 0.15 }}
          style={{ background: 'var(--bg-primary)' }}
          proOptions={{ hideAttribution: true }}
        >
          <Background
            variant={BackgroundVariant.Dots}
            gap={20}
            size={1}
            color="var(--border)"
          />
          <Controls
            style={{
              background: 'var(--bg-card)',
              border: '1px solid var(--border)',
              borderRadius: '8px',
            }}
          />
          <MiniMap
            style={{
              background: 'var(--bg-secondary)',
              border: '1px solid var(--border)',
              borderRadius: '8px',
            }}
            nodeColor={(n) => {
              const nodeData = n.data as unknown as RunbookNode
              return nodeData.type === 'symptom'
                ? '#ff6e6e44'
                : nodeData.type === 'resolution'
                ? '#39d35344'
                : '#58a6ff44'
            }}
          />
        </ReactFlow>

        {/* Legend */}
        <div
          className="absolute top-4 left-4 rounded-lg p-3 flex flex-col gap-2"
          style={{
            background: 'rgba(22, 22, 31, 0.9)',
            border: '1px solid var(--border)',
            backdropFilter: 'blur(8px)',
          }}
        >
          <div className="mono text-xs mb-1" style={{ color: 'var(--text-muted)' }}>
            NODE TYPES
          </div>
          {[
            { label: 'Symptom / alert', color: 'var(--accent-red)' },
            { label: 'Investigation check', color: 'var(--accent-blue)' },
            { label: 'Resolution action', color: 'var(--accent-green)' },
          ].map(({ label, color }) => (
            <div key={label} className="flex items-center gap-2">
              <span className="block w-2.5 h-2.5 rounded-sm flex-shrink-0" style={{ background: color, opacity: 0.7 }} />
              <span className="mono" style={{ fontSize: '10px', color: 'var(--text-secondary)' }}>
                {label}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Detail panel */}
      {selectedNode && (
        <div
          className="flex-shrink-0"
          style={{ width: '320px', padding: '12px', borderLeft: '1px solid var(--border)' }}
        >
          <NodeDetailPanel
            node={selectedNode}
            incidents={incidentMap}
            onClose={() => setSelectedNode(null)}
          />
        </div>
      )}
    </div>
  )
}
