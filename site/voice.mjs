import {recorder} from './core/recorder.mjs'

// The public build has no transport. Only the browser's explicitly local
// recognizer, with an already installed pack, may produce a transcript.
export function mountVoice(root,capture){
  const by=key=>root.querySelector('#'+key)
  const control=key=>root.querySelector('[data-voice="'+key+'"]')
  const clearAudio=recorder(root,()=>{},()=>false)
  const stop=control('stop'),record=control('record'),preview=control('preview')
  const dictate=by('deviceDictate'),cancel=by('dictationCancel'),language=by('deviceLanguage')
  const status=by('dictationStatus'),review=by('dictationReview'),draft=by('voiceDraft')
  const initial=status.textContent
  const unavailable='On-device dictation is unavailable for this language. Listen back and type the task above.'
  let attempt=0,engine,timer

  function finish(message){
    attempt++
    clearTimeout(timer)
    const running=engine
    engine=null
    if(running){
      running.onresult=running.onend=running.onerror=null
      try{running.abort()}catch{}
    }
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
  preview.addEventListener('loadedmetadata',()=>{if(whileOpen()&&!preview.hidden)preview.focus()})
  control('discard').addEventListener('click',reset)
  root.addEventListener('toggle',()=>{if(!root.open)reset()})
  root.addEventListener('keydown',e=>{
    if(e.key==='Escape'){
      clear()
      root.querySelector('summary').focus()
    }
  })
  window.addEventListener('pagehide',reset)
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&!cancel.hidden)clear()})
  language.onchange=reset
  cancel.onclick=()=>{finish('Stopped. You can type the task above.');dictate.focus()}
  dictate.onclick=async()=>{
    if(!whileOpen()||record.disabled||!cancel.hidden)return
    const Engine=window.SpeechRecognition||window.webkitSpeechRecognition
    if(!Engine?.available){status.textContent=unavailable;return}
    const lang=language.value
    const token=++attempt
    const current=()=>attempt===token&&whileOpen()
    preview.pause()
    language.disabled=record.disabled=dictate.disabled=true
    cancel.hidden=false
    cancel.focus()
    status.textContent='Checking for the language on this device…'
    timer=setTimeout(()=>finish('Stopped after 20 seconds. Try a shorter sentence or type it above.'),20000)
    try{
      const pack=await Engine.available({langs:[lang],processLocally:true})
      if(!current())return
      if(pack!=='available')return finish(unavailable)
      engine=new Engine()
      if(!('processLocally' in engine))return finish(unavailable)
      engine.processLocally=true
      if(engine.processLocally!==true)return finish(unavailable)
      engine.lang=lang
      engine.interimResults=false
      engine.continuous=false
      engine.onresult=e=>{
        if(!current())return
        const words=e.results?.[0]?.[0]?.transcript?.trim()
        if(!words||words.length>draft.maxLength)return finish('Try a shorter sentence or type the task above.')
        finish('Check names, numbers and dates before you save.')
        draft.value=words
        review.hidden=false
        draft.focus()
      }
      engine.onerror=()=>{if(current())finish('Could not hear the task. Check permission or type it above.')}
      engine.onend=()=>{if(current())finish('No words captured. You can type instead.')}
      status.textContent='Listening on this device…'
      engine.start()
    }catch{if(current())finish(unavailable)}
  }
  by('useDraft').onclick=()=>{
    if(review.hidden||!whileOpen()||!cancel.hidden)return
    const words=draft.value.trim()
    const joined=capture.value+(capture.value&&!/\s$/.test(capture.value)?' ':'')+words
    if(!words||joined.length>capture.maxLength){
      status.textContent='Check the words. Your whole task can have up to 1,200 characters.'
      draft.focus()
      return
    }
    capture.value=joined
    capture.dispatchEvent(new Event('input',{bubbles:true}))
    clear()
    capture.focus()
  }
  return {clear}
}
