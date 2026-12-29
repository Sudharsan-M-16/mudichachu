// Thin entrypoint delegating to the canonical unified desk component.
import {mountLink,showLink} from './reply-panel.js'
import {pilotQuestion} from './voice-question.js'
import {addNote} from './thread-voice.js'
import { createRuntime } from './core/runtime.mjs'
import { mountUnifiedDesk } from './core/desk-ui.mjs'

export function mountTasks(state, onPrepared) {
  const mode = state().mode === 'live' ? 'live' : 'local-offline'
  const runtime = createRuntime({ mode, getState: state })
  if(state().account?.role==='student'&&!state().temporary_until){
    runtime.voiceQuestion=binding=>pilotQuestion(state(),binding)
    runtime.link=(card,t,act,scope,drafts)=>mountLink(card,t,act,scope,state,drafts)
    runtime.showLink=showLink
  }
  if(!state().temporary_until)runtime.note=(parent,field,binding,label)=>addNote(parent,field,binding,state(),label)
  return {
    runtime,
    desk: mountUnifiedDesk({ runtime, getState: state, onPrepared }),
  }
}
