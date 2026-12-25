// Canonical operating-mode adapter contract separating presentation from execution.
import { createDemoAdapter } from './demo-adapter.mjs'
import { createLiveAdapter } from './live-adapter.mjs'

export function detectMode(search = '', defaultMode = 'demo') {
  const params = new URLSearchParams(search)
  const requested = params.get('mode')
  if (requested === 'demo') return 'demo'
  return defaultMode
}

export function createRuntime({ mode = 'demo', getState = null, storage = null } = {}) {
  if (mode === 'demo') return createDemoAdapter({ storage })
  return createLiveAdapter({ getState })
}
