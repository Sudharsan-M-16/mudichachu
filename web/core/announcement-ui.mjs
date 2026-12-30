import {actionButton,el} from './model.mjs'
import {cancelReading,readOnDevice} from './spoken.mjs'
import {compareMove,hasPickup,pendingMove,sampleMove,validCaption} from './changes.mjs'
import {preflight} from './staff-check.mjs'
import {tripApplies} from './pickup.mjs'

function confirmBox(parent,label){
  const row=el(parent,'label','',{className:'bag-line'})
  const input=el(row,'input','',{type:'checkbox'})
  el(row,'span',label)
  return input
}

function modal(trigger,title,subtitle){
  const panel=el(document.body,'dialog','',{className:'mc-visit mc-pack mc-bulletin','aria-labelledby':'updateTitle'})
  const bar=el(panel,'div','',{className:'visit-header'})
  el(bar,'small',subtitle)
  const close=actionButton(bar,'Close',()=>panel.close())
  el(panel,'h2',title,{id:'updateTitle'})
  const body=el(panel,'div')
  const error=el(panel,'p','',{role:'alert'})
  const life=new AbortController()
  const end=()=>panel.close()
  for(const e of ['session-ended','pagehide','hashchange'])window.addEventListener(e,end,{signal:life.signal})
  let busy=false
  panel.oncancel=e=>{if(busy)e.preventDefault()}
  panel.onclose=()=>{
    life.abort()
    panel.remove()
    if(trigger?.isConnected&&document.activeElement===document.body)trigger.focus()
  }
  async function run(action){
    if(busy||!panel.open)return
    busy=close.disabled=body.inert=true
    error.textContent=''
    try{
      if(await action())panel.close()
    }catch{
      error.textContent='The update could not be saved. Refresh and check the latest reply.'
    }finally{busy=close.disabled=body.inert=false}
  }
  return {panel,body,error,run,signal:life.signal}
}

function pair(parent,item,playback=true){
  const original=el(parent,'div','',{className:'update-sources'})
  el(original,'small',item.origin+' · English')
  el(original,'blockquote',item.text,{lang:'en'})
  if(item.caption){
    el(original,'small','Tamil · staff reported a fluent review')
    el(original,'blockquote',item.caption,{lang:'ta'})
    if(playback)readOnDevice(original,item.caption,'ta','Read Tamil caption here')
  }
}

function contrast(parent,{from,to}){
  const panel=el(parent,'div','',{className:'counter-diff'})
  for(const [label,value] of [['Checklist',from],['Update',to]]){
    if(label==='Update')el(panel,'span','→',{'aria-hidden':true})
    const side=el(panel,'div')
    el(side,'small',label)
    el(side,'b',value)
  }
}

// A read-only answer and the explicit decision screen must refer to the
// same saved sources. Showing the comparison grants no write capability.
function moveSources(parent,item,{line,from,to,source},playback){
  if(to)contrast(parent,{from,to})
  if(line){
    el(parent,'small','Original instruction')
    el(parent,'blockquote',line,{dir:'auto'})
    if(source?.move?.slot===line&&from)el(parent,'small','Previously confirmed change to '+from+'.')
  }
  pair(parent,item,playback)
}

export function explainMove(parent,task){
  const item=pendingMove(task)
  if(!item)return
  const move=compareMove(task,item)
  if(!move.line||!move.to)return
  const block=el(parent,'div','',{className:'ask-change'})
  moveSources(block,item,move,false)
}

function decide(trigger,t,save,ask){
  const item=pendingMove(t)
  const move=compareMove(t)
  const {line,from,to}=move
  const {body,panel,run,error}=modal(trigger,to?'Which window?':'Does this apply to you?','Before you leave')
  moveSources(body,item,move,true)
  const controls=el(body,'div')
  const commit=(decision,text='')=>run(async()=>{
    const ok=await save('decide_update',{decision,text})
    if(!ok)error.textContent='Refresh My Desk and check the current instructions.'
    return ok
  })
  if(to){
    const confirm=confirmBox(controls,'I confirmed this change applies to me. The date, hours and documents still apply.')
    const submit=actionButton(controls,'Use '+to,()=>{if(confirm.checked)commit('apply',line)},'primary')
    submit.disabled=true
    confirm.onchange=()=>{submit.disabled=!confirm.checked}
    el(controls,'small','Check your bag again after this change.')
  }else el(controls,'p','Keep the visit on hold until the office confirms the full instructions.')
  const question=to?`Could you confirm the change from ${from} to ${to} and whether the original date, time and documents still apply?`:
    'Which pickup instructions apply to me? Could you confirm the counter, date, hours and documents?'
  if(ask)actionButton(controls,'Draft a question instead',()=>{panel.close();ask(question)})
  else el(controls,'p',question,{className:'draft-quote'})
  const other=el(controls,'details')
  el(other,'summary','This update does not apply')
  const unrelated=confirmBox(other,'I verified with the office that this update does not apply to my request.')
  const discard=actionButton(other,'Keep my existing instructions',()=>{if(unrelated.checked)commit('unrelated')})
  discard.disabled=true
  unrelated.onchange=()=>{discard.disabled=!unrelated.checked}
  panel.showModal()
}

// Review WAV locally. Only a separately granted, bound MP4 can reach the dub action.
function clip(parent,label,signal,onchange){
  const file=el(el(parent,'label',label),'input','',{type:'file',accept:'video/mp4,audio/wav,audio/x-wav,.wav'})
  const output=el(parent,'div')
  let url,player,revision=0
  const clear=()=>{
    revision++
    if(player){player.pause();player.removeAttribute('src');player.load();player=null}
    if(url)URL.revokeObjectURL(url)
    url=null
    output.replaceChildren()
  }
  signal.addEventListener('abort',clear,{once:true})
  const load=async blob=>{
    clear()
    if(!blob)return
    const current=revision
    const audio=['audio/wav','audio/x-wav','audio/wave','audio/vnd.wave'].includes(blob.type)||
      (!blob.type&&/\.wav$/i.test(blob.name||''))
    if((!audio&&blob.type!=='video/mp4')||blob.size>2_000_000||blob.size<32){
      el(output,'p','Choose a WAV or MP4 under 2 MB, or enter the words below.',{role:'alert'})
      return
    }
    const fail=()=>{
      if(revision!==current)return
      clear()
      onchange()
      el(output,'p','This device could not play the clip. Choose a 1–30 second WAV or MP4, or type the full transcript.',{role:'alert'})
    }
    if(audio){
      let header
      try{header=await blob.slice(0,12).text()}catch{return fail()}
      if(current!==revision||signal.aborted)return
      if(!header.startsWith('RIFF')||!header.endsWith('WAVE'))return fail()
    }
    url=URL.createObjectURL(blob)
    const v=player=el(output,audio?'audio':'video','',{controls:true,preload:'metadata',playsinline:true,'aria-label':label})
    v.onerror=fail
    v.onloadedmetadata=()=>{
      if(player!==v)return
      if(!(v.duration>=1&&v.duration<=30&&(audio||v.videoWidth&&v.videoHeight)))return fail()
      if(!audio)onchange(blob,v.duration)
    }
    v.onplay=()=>{
      for(const other of v.closest('dialog')?.querySelectorAll('audio,video')||[])if(other!==v)other.pause()
    }
    v.src=url
  }
  file.onchange=()=>{onchange();load(file.files[0])}
  return {show:load,clear:()=>{file.value='';clear()},selected:()=>Boolean(file.files.length||player)}
}

export function editUpdate(trigger,{staff=false,simulated=false,example=false,save,dub,recipient}){
  const {panel,body,run,error,signal}=modal(trigger,staff?'Share a pickup update':'Check an office video',
    simulated?'Fictional example · on this device':staff?'Office · '+recipient:'Private · on this device')
  if(!example)el(body,'small',staff?'Only the reviewed text goes to this student. Use a clip you have permission to process.':
    'Watch a clip here or type what you heard. Only the words are saved with this task.')
  const proof=el(body,'div')
  const play=example?el(proof,'div','',{className:'bulletin-actions'}):null
  const form=el(body,'div','',{className:'update-columns'})
  const left=el(form,'div')
  let video,duration,caption,fluent,consent,generate,voice,review,submit
  const invalidate=()=>{
    if(review)review.checked=false
    if(fluent){
      fluent.checked=false
      fluent.parentElement.hidden=!caption.value.trim()
    }
    if(consent)consent.checked=false
    if(generate)generate.disabled=true
    if(submit)submit.disabled=true
    error.textContent=''
  }
  const reset=()=>{
    if(example)cancelReading()
    if(caption)caption.value=''
    voice?.clear()
    invalidate()
  }
  const picker=example?el(left,'details','',{className:'local-choice'}):left
  if(example){
    el(picker,'summary','Use a clip on this device')
    el(picker,'small','Only the words are saved with this task.')
  }
  let autoFilled=false
  const local=clip(picker,'English original · WAV or MP4',signal,(blob,seconds)=>{
    video=blob
    duration=seconds
    proof.replaceChildren()
    reset()
    if(autoFilled)english.value=''
    autoFilled=false
    if(english.value.trim())el(proof,'small','Draft kept. Check every word against the new clip before continuing.',{role:'status'})
  })
  const compareLocally=simulated&&!staff
  if(compareLocally){
    voice=clip(picker,'Tamil dub · WAV or MP4',signal,invalidate)
    el(picker,'small','Compare both clips here. Check the old and new windows in each. Use fictional clips of 1–30 seconds, up to 2 MB each. No files are uploaded or saved.')
  }
  const english=el(el(left,'label','English transcript'),'textarea','',{maxlength:480,rows:3,placeholder:'Enter the full English wording.'})
  english.oninput=()=>{
    autoFilled=false
    if(compareLocally){
      if(example)cancelReading()
      invalidate()
    }else reset()
  }
  if(example){
    const sample=actionButton(play,'Play sample bulletin',()=>{
      local.clear()
      video=null
      reset()
      picker.open=false
      if(!english.value.trim()){english.value=sampleMove;autoFilled=true}
      if(!play.querySelector('.mc-read'))readOnDevice(play,sampleMove,'en','Hear sample')
      proof.querySelector('.bulletin-frame')?.remove()
      const frame=el(proof,'div','',{className:'bulletin-frame'})
      el(frame,'strong','Certificate pickup')
      contrast(frame,{from:'Window 3',to:'Window 5'})
      sample.textContent='Replay bulletin'
    },'light')
  }
  if(staff){
    const side=el(form,'div')
    voice=clip(side,'Tamil dub · WAV or MP4',signal,()=>{invalidate()})
    el(side,'small','Play the two clips here. WAV files stay on this device. Only the checked text goes to the student.')
    caption=el(el(side,'label','Tamil caption · optional'),'textarea','',{lang:'ta',maxlength:640,rows:3})
    caption.oninput=invalidate
    el(side,'small','Use a Tamil caption for one confirmed counter change. For other updates, share the full English transcript.')
    if(!dub)el(side,'small','Sarvam dubbing is off. Check an existing dub or share English only.')
    else{
      const grant=el(body,'div','',{className:'dub-grant'})
      el(grant,'small','One approved 1–8 second English clip. Sarvam uses a preset Tamil voice. No cloning.')
      consent=confirmBox(grant,'I have permission to share this exact video with Sarvam for a Tamil dub.')
      const canGenerate=()=>consent.checked&&review.checked&&!voice.selected()&&
        video?.type==='video/mp4'&&duration<=8&&video.size<=1_000_000
      consent.onchange=()=>{generate.disabled=!canGenerate()}
      generate=actionButton(grant,'Create Tamil dub',()=>run(async()=>{
        if(generate.disabled||!canGenerate())return false
        const blob=video,words=english.value.trim()
        invalidate()
        generate.hidden=consent.parentElement.hidden=true
        const progress=el(grant,'p','Preparing the dub…',{role:'status'})
        try{
          const result=await dub(blob,words)
          if(signal.aborted||!panel.open||blob!==video||english.value.trim()!==words)return false
          voice.show(result.video)
          caption.value=result.caption
          invalidate()
          progress.textContent='Compare the dub with the English. Both need human review.'
        }catch(failure){
          if(signal.aborted||!panel.open||blob!==video||english.value.trim()!==words)return false
          progress.textContent=failure?.checkAccess?
            'Dubbing stopped before upload. Ask the operator to check access and credits. You can still use the English original.':
            'Dubbing stopped. Use the English original or add a checked translation manually.'
        }
        return false
      }))
      generate.disabled=true
    }
  }
  review=confirmBox(body,'I checked the full English transcript against the announcement.')
  if(staff){
    fluent=confirmBox(body,'A fluent reviewer checked the Tamil, including any dub, against this English original.')
    fluent.parentElement.hidden=true
  }
  const enable=()=>{
    if(consent)consent.onchange()
    submit.disabled=!review.checked||!english.value.trim()||Boolean(caption?.value.trim()&&!fluent.checked)
  }
  review.onchange=enable
  if(fluent)fluent.onchange=enable
  const label=staff?(simulated?'Share simulated update':'Share text with student'):'Compare with my checklist'
  submit=actionButton(body,label,()=>run(async()=>{
    const text=english.value.trim()
    if(!review.checked||!text||preflight(text).blocked){
      error.textContent='Review the English and remove private codes or hidden formatting.'
      return false
    }
    const payload={decision:'reviewed',text}
    const tamil=caption?.value.trim()
    if(tamil){
      if(!fluent.checked||!validCaption(text,tamil)||preflight(tamil).blocked){
        error.textContent='Check the direction of the move and the order of every number. If the caption includes other instructions, clear it to share English alone.'
        return false
      }
      Object.assign(payload,{caption:tamil,fluent:true})
    }
    const ok=await save(staff?'announce':'record_update',payload)
    if(!ok)error.textContent='Update unavailable. Refresh and check the latest reply.'
    return ok
  }),'primary')
  submit.disabled=true
  panel.showModal()
}

export function officeUpdates(parent,ticket,options){
  if(!ticket.pending&&!ticket.awaiting_review&&hasPickup(ticket)&&ticket.version<20)
    actionButton(parent,'Add a pickup update',e=>editUpdate(e.currentTarget,{...options,staff:true}),'light')
}

export function pickupUpdates(parent,t,{save,ask,simulated,attention:hold}){
  const pending=pendingMove(t)
  const active=save&&!t.external&&!t.ticket?.pending
  let compare
  if(pending&&active){
    // Keep the two sources and the first decision in the same reading order.
    hold.classList.add('change-alert')
    const {from,to}=compareMove(t)
    const label=hold.querySelector('.mc-owner')||el(hold,'p','',{className:'mc-owner'})
    label.textContent=to?'Pickup on hold · Confirm the window with the office.':'Pickup on hold · Check if this notice applies to you.'
    if(to)contrast(hold,{from,to})
    else el(hold,'p',pending.text,{lang:'en'})
    const trigger=actionButton(hold,'Compare update',()=>compare(),'primary')
    compare=()=>decide(trigger,t,save,ask)
  }else if(active&&tripApplies(t)&&t.reply&&(t.changes?.length||0)<8){
    actionButton(parent,'Check an office video',e=>editUpdate(e.currentTarget,{save,simulated,example:t.example==='pickup'&&!t.changes?.length}),'light change-open')
  }
  if(t.changes?.length){
    const log=el(parent,'details','',{className:'update-history'})
    el(log,'summary','Pickup updates ('+t.changes.length+')')
    for(const entry of t.changes){
      el(log,'small',new Date(entry.time*1000).toLocaleString()+' · '+entry.state)
      pair(log,entry)
    }
  }
  return compare
}
