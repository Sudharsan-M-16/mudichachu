import {recorder} from './core/recorder.mjs'

import {listenHere} from './core/device-voice.mjs'

// The public build has no transport. Only the browser's explicitly local
// recognizer, with an already installed pack, may produce a transcript.
export function mountVoice(root,capture){
  const by=key=>root.querySelector('#'+key)
  const control=key=>root.querySelector('[data-voice="'+key+'"]')
  const clearAudio=recorder(root,()=>{},()=>false)
  const stop=control('stop'),record=control('record'),preview=control('preview')
  const dictate=by('deviceDictate'),cancel=by('dictationCancel'),language=by('deviceLanguage')
  const status=by('dictationStatus'),review=by('dictationReview'),draft=by('voiceDraft')
  const compose=by('voiceCompose'),editor=document.getElementById('taskDraft')
  const initial=status.textContent
  const unavailable='On-device dictation is unavailable for this language. Listen back and type the task.'
  let stopDictation

  function finish(message){
    stopDictation?.()
    stopDictation=null
    if(!cancel.hidden)record.disabled=false
    cancel.hidden=true
    language.disabled=false
    dictate.disabled=record.disabled
    status.textContent=message
  }
  function reset(){
    finish(initial)
    review.hidden=true
    draft.value=''
  }
  function clear(){
    clearAudio()
    reset()
  }
  function whileOpen(){return root.open && !document.hidden && !root.closest('[hidden]')}
  new MutationObserver(()=>{
    if(!whileOpen())return
    if(dictate.disabled!==record.disabled)dictate.disabled=record.disabled
    if(!stop.hidden&&document.activeElement!==stop)stop.focus()
  }).observe(root,{subtree:true,attributes:true,attributeFilter:['disabled','hidden']})
  const hint=by('voiceHint'),use=by('useDraft')
  function combined(){
    const note=capture.value
    return (note.trim()?note+(/\s$/.test(note)?'':' '):'')+draft.value.trim()
  }
  function editorBusy(){
    return editor.disabled||!!editor.closest('[inert],[aria-busy="true"]')
  }
  function updateReview(){
    // Never join separate notes into a saved task without a combined text review.
    compose.hidden=!!capture.value.trim()
    const excess=combined().length-capture.maxLength
    const waiting=editorBusy()
    const message=excess>0?'Shorten the combined note to 1,200 characters or fewer.':
      compose.hidden?'Add these words to your existing note, then check the full text.':
      waiting?'The editor is opening. You can still add these words to the note.':
      'Only the text is saved in this browser. Nothing is sent.'
    if(hint.textContent!==message)hint.textContent=message
    use.disabled=excess>0||!draft.value.trim()||record.disabled||!cancel.hidden
    compose.disabled=use.disabled||waiting
  }
  const ready=new MutationObserver(()=>{if(!review.hidden)updateReview()})
  ready.observe(editor.closest('#taskDesk'),{attributeFilter:['aria-busy','inert']})
  ready.observe(editor,{attributeFilter:['disabled','inert']})
  capture.addEventListener('input',updateReview)
  draft.addEventListener('input',updateReview)
  preview.addEventListener('loadedmetadata',()=>{
    if(!whileOpen()||preview.hidden)return
    review.hidden=false
    updateReview()
    preview.focus()
  })
  control('discard').addEventListener('click',()=>{reset();dictate.focus()})
  root.addEventListener('toggle',()=>{if(!root.open)reset()})
  root.addEventListener('keydown',e=>{
    if(e.key==='Escape'){
      clear()
      root.querySelector('summary').focus()
    }
  })
  window.addEventListener('pagehide',reset)
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&!cancel.hidden)clear()})
  language.onchange=()=>{status.textContent=initial}
  cancel.onclick=()=>{finish('Stopped. You can type the task.');dictate.focus()}
  dictate.onclick=()=>{
    if(!whileOpen()||record.disabled||!cancel.hidden)return
    preview.pause()
    language.disabled=record.disabled=dictate.disabled=true
    cancel.hidden=false
    cancel.focus()
    status.textContent='Checking for the language on this device…'
    stopDictation=listenHere(language.value,{
      maxLength:draft.maxLength,
      listening(){
        status.textContent='Listening on this device…'
        return whileOpen()
      },
      finish(reason,words){
        if(!whileOpen())return reset()
        const messages={
          timeout:'Stopped after 20 seconds. Try a shorter sentence or type it in the note.',
          error:'Could not hear the task. Check permission or type it in the note.',
          length:'Try a shorter sentence or type the task.',
          empty:'No words captured. You can type instead.',
          ok:'Check names, numbers and dates before you save.',
        }
        finish(messages[reason]||unavailable)
        if(!words){updateReview();return}
        draft.value=words
        review.hidden=false
        updateReview()
        draft.focus()
      },
    })
  }
  function addWords(openDraft){
    if(review.hidden||!whileOpen()||!cancel.hidden||record.disabled)return
    if(openDraft&&(capture.value.trim()||editorBusy()))return
    const joined=combined()
    if(!draft.value.trim()||joined.length>capture.maxLength){
      updateReview()
      draft.focus()
      return
    }
    capture.value=joined
    capture.dispatchEvent(new Event('input',{bubbles:true}))
    clear()
    if(openDraft)editor.click()
    else capture.focus()
  }
  use.onclick=()=>addWords(false)
  compose.onclick=()=>addWords(true)
  return {clear}
}
