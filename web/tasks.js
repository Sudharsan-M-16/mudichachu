// Thin entrypoint delegating to the canonical unified desk component.
import { createRuntime } from './core/runtime.mjs'
import { mountUnifiedDesk } from './core/desk-ui.mjs'

export function mountTasks(state, onPrepared) {
  const mode = state().mode === 'live' ? 'live' : 'local-offline'
  const runtime = createRuntime({ mode, getState: state })
  return {
    runtime,
    desk: mountUnifiedDesk({ runtime, getState: state, onPrepared }),
  }
}
