import 'server-only'
import Anthropic from '@anthropic-ai/sdk'

export const DEMO_MODE = !process.env.ANTHROPIC_API_KEY

let _client: Anthropic | null = null

export function getClient(): Anthropic {
  if (!process.env.ANTHROPIC_API_KEY) {
    throw new Error('ANTHROPIC_API_KEY is not set')
  }
  if (!_client) {
    _client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY })
  }
  return _client
}

export const MODEL = 'claude-sonnet-4-5'
