export interface TimelineEntry {
  time: string
  event: string
}

export interface Incident {
  id: string
  title: string
  date: string
  duration: string
  impact: string
  severity: string
  tldr: string
  root_cause: string
  contributing_factors: string[]
  action_items: string[]
  timeline: TimelineEntry[]
  body: string
}

export interface ServiceData {
  service: string
  description: string
  incidents: Incident[]
}

export type NodeIcon =
  | 'alert'
  | 'terminal'
  | 'graph'
  | 'clock'
  | 'database'
  | 'network'
  | 'deploy'

export type NodeType = 'symptom' | 'check' | 'resolution'

// DAG node: parent_ids is an array so multiple parents are possible
export interface RunbookNode {
  id: string
  parent_ids: string[]
  type: NodeType
  label: string
  symptom: string
  check: string
  expected_findings: string
  reasoning: string
  citations: string[]
  priority: number
  icon: NodeIcon
}

export interface Runbook {
  service: string
  generated_at: string
  summary: string
  nodes: RunbookNode[]
}

export interface DrillTurn {
  action: string
  observation: string
  is_on_track: boolean
  hint: string | null
}

export interface DrillState {
  incident: Incident
  alert: string
  history: DrillTurn[]
  is_resolved: boolean
  started_at: string
}

export interface SimulationResponse {
  observation: string
  is_resolved: boolean
  is_on_track: boolean
  hint: string | null
  suggested_actions: string[]
  debrief?: {
    incident_id: string
    incident_title: string
    resolution_path: string
    divergence_points: string[]
  }
}
