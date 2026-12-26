import {actionButton,el} from './model.mjs'

// Never pass the text to a default voice. Only a matching device voice may read it.
let stopReading
export function cancelReading(){stopReading?.()}
export function readOnDevice(parent,words,language,label='Listen on this device'){
  const output=globalThis.speechSynthesis
  if(!output || !words?.trim())return
  const lang=language||(/[\u0b80-\u0bff]/u.test(words)?'ta':/[\u0900-\u097f]/u.test(words)?'hi':'en')
  const area=el(parent,'div','',{className:'mc-read'})
  const button=actionButton(area,label,()=>{
    const stopping=button.getAttribute('aria-pressed')==='true'
    cancelReading()
    if(stopping)return
    const voice=output.getVoices().find(v=>v.localService===true && v.lang.toLowerCase().split(/[-_]/)[0]===lang)
    if(!voice||typeof SpeechSynthesisUtterance==='undefined'){
      feedback.textContent='No matching local voice. Use the written text or install a device voice.'
      return
    }
    const speech=new SpeechSynthesisUtterance(words)
    speech.voice=voice
    speech.lang=voice.lang
    const done=()=>{
      if(stopReading!==stop)return
      stopReading=null
      button.textContent=label
      button.setAttribute('aria-pressed','false')
      feedback.textContent=''
    }
    const stop=()=>{done();output.cancel()}
    stopReading=stop
    button.textContent='Stop reading'
    button.setAttribute('aria-pressed','true')
    feedback.textContent='Device voice · '+voice.lang
    speech.onend=done
    speech.onerror=()=>{if(stopReading===stop){done();feedback.textContent='Playback failed. Read the text above.'}}
    try{output.speak(speech)}catch{speech.onerror()}
  },'light')
  const feedback=el(area,'small','',{role:'status'})
  button.setAttribute('aria-pressed','false')
  area.closest('dialog')?.addEventListener('close',cancelReading,{once:true})
}
if(typeof window!=='undefined'){
  window.addEventListener('pagehide',cancelReading)
  window.addEventListener('session-ended',cancelReading)
  document.addEventListener('visibilitychange',()=>{if(document.hidden)cancelReading()})
}
