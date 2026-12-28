import {el,actionButton} from './core/model.mjs'
import {conversation} from './conversation.js'

// Only attached to the exact authorized student on the isolated loopback server.
// The browser has no signing URL, provider credential, or agent tools.
export function pilotQuestion(state,{index,version}){
  const offer=state.voice_question
  if(offer?.index!==index||offer.version!==version||state.account?.role!=='student')return
  if(offer.conversation)return conversation(state,{index,version})
  return (parent,{signal,active,fresh,review,lock})=>{
    const panel=el(parent,'details','',{className:'voice-pilot'})
    el(panel,'summary','Try one Sarvam Voice Agent question')
    el(panel,'small','Use the authorized fictional WAV only. Your saved task stays here. This service suggests which question to ask.')
    const file=el(el(panel,'label','Question clip · up to 6 seconds'),'input','',{type:'file',accept:'audio/wav,.wav'})
    const listen=el(panel,'audio','',{controls:true,hidden:true,'aria-label':'Question preview'})
    function box(label){
      const row=el(panel,'label','',{className:'bag-line'})
      const input=el(row,'input','',{type:'checkbox'})
      el(row,'span',label)
      return input
    }
    const checked=box('I listened and checked that this is the authorized question.')
    const consent=box('Everyone recorded agrees to share this audio with Sarvam for one turn. This uses promotional credit.')
    const submit=actionButton(panel,'Use one voice turn',send,'primary')
    const note=el(panel,'small','',{role:'status'})
    let url,used=false
    function gate(){submit.disabled=used||!checked.checked||!consent.checked||!url}
    function clear(){
      listen.pause()
      listen.hidden=true
      listen.removeAttribute('src')
      listen.load()
      if(url)URL.revokeObjectURL(url)
      url=null
      checked.disabled=true
      consent.checked=checked.checked=false
      gate()
    }
    checked.onchange=consent.onchange=gate
    checked.disabled=true
    listen.onended=()=>{if(url&&!used)checked.disabled=false}
    gate()
    file.onchange=()=>{
      clear()
      note.textContent=''
      const clip=file.files[0]
      if(!clip||clip.size<=44||clip.size>192044||!clip.name.toLowerCase().endsWith('.wav')){
        note.textContent='Use a short 16 kHz mono WAV, or type a question instead.'
        return
      }
      listen.src=url=URL.createObjectURL(clip)
      listen.hidden=false
    }
    listen.onerror=()=>{
      if(url){clear();note.textContent='This file cannot be played. Type a question instead.'}
    }
    signal.addEventListener('abort',clear,{once:true})
    panel.ontoggle=()=>{if(!panel.open)listen.pause()}
    async function send(){
      gate()
      if(!active()||submit.disabled)return
      if(!lock(true))return
      used=true
      if(state.voice_question===offer)delete state.voice_question
      gate()
      file.disabled=consent.disabled=checked.disabled=true
      listen.pause()
      note.textContent='Checking the current task…'
      try{
        if(!await fresh()||!active()||!url)throw Error()
        const body=new FormData()
        for(const [k,v] of Object.entries({target:index,version,review:'yes',consent:'yes'}))body.append(k,v)
        body.append('file',file.files[0].slice(0,undefined,'audio/wav'),'question.wav')
        note.textContent='Asking for a question type…'
        const response=await fetch('/api/desk/ask-voice',{method:'POST',body,redirect:'error',
          signal:AbortSignal.any([signal,AbortSignal.timeout(19000)]),headers:{'X-Nonce':state.nonce}})
        if(!response.ok)throw Error()
        const {transcript,topic}=await response.json()
        if(!active()||!await fresh()||!active())throw Error()
        if(typeof transcript!=='string'||!transcript.trim()||transcript.length>200)throw Error()
        panel.open=false
        note.textContent='Turn used. Review the transcript before asking.'
        review(transcript,topic)
      }catch{
        note.textContent='Voice turn unavailable. No retry. Choose a question or type it above.'
      }finally{
        clear()
        file.value=''
        lock(false)
      }
    }
  }
}
