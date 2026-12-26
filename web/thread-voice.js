import {recorder} from './recorder.js'
import {el, actionButton} from './core/model.mjs'

// A separate, short-lived preview. Closing or changing desks releases all media.
export function addNote(parent, field, binding, state, label='Use a voice note'){
  const opener=actionButton(parent,label,()=>{
    const controller=new AbortController()
    const {signal}=controller
    const dialog=el(document.body,'dialog','',{className:'mc-visit thread-voice','aria-labelledby':'noteTitle'})
    const live=state.mode==='live'
    const group=el(dialog,'div','',{className:'visit-header'})
    el(group,'small','Private preview · Up to 20 seconds')
    const close=()=>dialog.close()
    actionButton(group,'Close',close)
    el(dialog,'h2',label,{id:'noteTitle'})
    const purpose=binding.purpose
    el(dialog,'p',live?'Listen first. Share only if everyone recorded agrees. Review the transcript before using it.':
      'Transcription is off. Play the clip here and type what you hear. The audio stays on this device.')
    const panel=el(dialog,'details','',{open:true})
    el(panel,'summary','Record or choose audio')
    const control=(id,tag,attrs={},parent=panel)=>el(parent,tag,'',{...attrs,'data-voice':id})
    const row=el(panel,'div','',{className:'actions'})
    for(const [id,text] of [['record','Record note'],['stop','Stop recording'],['discard','Discard audio']]){
      control(id,'button',{type:'button',hidden:id==='stop'},row).textContent=text
    }
    const pick=el(panel,'label','Forwarded audio · 1 MiB max')
    control('file','input',{type:'file',accept:'audio/*,.ogg,.opus,.m4a'},pick)
    el(panel,'small','WAV, MP3, Ogg, M4A or WebM if your browser can decode the clip.')
    control('mic','p',{role:'status'})
    control('preview','audio',{controls:true,hidden:true,'aria-label':'Voice note preview'})
    const sharing=el(panel,'div','',{hidden:!live})
    const select=control('language','select',{},el(sharing,'label','Spoken language'))
    for(const [value,name] of [['ta-IN','Tamil / Tanglish'],['hi-IN','Hindi'],['en-IN','English']]){
      el(select,'option',name,{value})
    }
    const consent=el(sharing,'label','',{className:'mc-step'})
    const allow=el(consent,'input','',{type:'checkbox'})
    consent.append('I have permission to share this clip with Saaras for transcription.')
    const share=control('sendAudio','button',{type:'button',className:'primary',hidden:true},sharing)
    share.textContent='Share this clip with Saaras'
    const status=el(dialog,'p','',{role:'status'})
    const note=el(el(dialog,'label',purpose==='status'?'Question to check':'Review the words · edit before using'),'textarea','',
      {rows:4,maxlength:1200,spellcheck:'false',autocomplete:'off'})
    let pending=false, use=false
    const disarm=()=>{allow.checked=false;share.disabled=true}
    panel.addEventListener('change',event=>{if(event.target!==allow)disarm()})
    for(const b of row.querySelectorAll('button'))b.addEventListener('click',disarm)
    panel.addEventListener('toggle',()=>{if(!panel.open)disarm()})
    disarm()
    allow.onchange=()=>{share.disabled=!allow.checked}
    const finish=actionButton(dialog,purpose==='status'?'Use this question':'Use reviewed text',()=>{
      if(pending||!field.isConnected||!note.value.trim()){note.focus();return}
      const combined=[field.value.trim(),note.value.trim()].filter(Boolean).join('\n')
      if(combined.length>field.maxLength){
        status.textContent='Shorten the text before adding it. The existing words will be kept.'
        return
      }
      field.value=combined
      field.dispatchEvent(new Event('input',{bubbles:true}))
      use=true
      close()
    },'primary')
    const submit=async data=>{
      if(!live||!allow.checked||pending||signal.aborted||!field.isConnected)return
      if(note.value.trim()&&!confirm('Replace the words in this preview with the new transcript?'))return
      pending=finish.disabled=panel.inert=note.readOnly=true
      status.textContent='Transcribing this clip once. No reply has been sent.'
      for(const [k,v] of Object.entries(binding))data.set(k,String(v))
      data.set('attempt',crypto.randomUUID())
      const attempt=new AbortController()
      const cancel=()=>attempt.abort()
      signal.addEventListener('abort',cancel,{once:true})
      const limit=setTimeout(cancel,36000)
      try{
        const r=await fetch('/api/desk/voice',{method:'POST',headers:{'X-Nonce':state.nonce},body:data,signal:attempt.signal})
        const result=await r.json()
        if(state.account&&(r.status===401||result.error?.code==='SESSION')){
          window.dispatchEvent(new Event('session-ended'))
          return
        }
        if(!r.ok||!field.isConnected||typeof result.transcript!=='string')throw Error()
        note.value=result.transcript
        status.textContent='Saaras transcript · check names, dates and negatives. Nothing saved.'
        note.focus()
      }catch{
        status.textContent='Transcription stopped. Recheck this task or type the words. No automatic retry.'
      }finally{
        clearTimeout(limit)
        signal.removeEventListener('abort',cancel)
        pending=finish.disabled=panel.inert=note.readOnly=false
        disarm()
      }
    }
    recorder(panel,submit,()=>live,{forwarded:true,signal})
    window.addEventListener('pagehide',close,{once:true,signal})
    window.addEventListener('session-ended',close,{once:true,signal})
    dialog.addEventListener('close',()=>{
      controller.abort()
      note.value=''
      dialog.remove()
      if(field.isConnected)(use?field:opener).focus()
    },{once:true})
    dialog.showModal()
  },'light')
  return opener
}
