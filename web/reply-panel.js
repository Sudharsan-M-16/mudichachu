// Private FastAPI account desks only. This file is outside the Pages allowlist.
import {el,actionButton} from './core/model.mjs'

const time=n=>new Date(n*1000).toLocaleString()
const loopback=location.hostname==='127.0.0.1'
export function showLink(card,key){
  const box=card?.querySelector('.link-result')
  if(!box || !/^[A-Za-z0-9_-]{43}$/.test(key))return
  box.hidden=false
  el(box,'strong','Copy now · this is the only view of the link.')
  const input=el(el(box,'label','Private reply link'),'input','',{readOnly:true,autocomplete:'off',spellcheck:'false',type:'text'})
  input.value=location.origin+'/reply.html#'+key
  input.onfocus=()=>input.select()
  const message=el(box,'p','',{role:'status'})
  const copy=actionButton(box,'Copy private link',async()=>{
    try{
      await navigator.clipboard.writeText(input.value)
      message.textContent='Copied. No message sent. Share privately with one recipient.'
    }catch{
      input.focus()
      message.textContent='Select the entire link and copy it manually.'
    }
  })
  const hide=()=>{
    input.value=''
    box.replaceChildren()
    box.hidden=true
    window.removeEventListener('pagehide',hide)
  }
  actionButton(box,'Hide link',()=>{hide();card.focus()},'light')
  window.addEventListener('pagehide',hide,{once:true})
  return copy
}

export function mountLink(card,t,act,scope,getState,drafts){
  if(t.external){
    incoming(card,t.external,act,scope,getState,drafts)
    return
  }
  if(t.link?.active){
    const active=el(card,'div','',{className:'desk-note'})
    el(active,'strong','Waiting for a private reply')
    el(active,'p','Open until '+time(t.link.expires)+' · '+(t.link.voice?'Text or audio':'Text only'))
    el(active,'small','Refresh this desk to check. If you lose the link, revoke it before creating a new one.')
    el(active,'div','',{className:'link-result',hidden:true})
    actionButton(active,'Revoke reply link',()=>act('revoke_link'),'light')
    return
  }
  const panel=el(card,'details','',{className:'mc-disclosure'})
  el(panel,'summary',t.link?'Expired or revoked · create a new reply link':'Get a private reply link')
  el(panel,'p','Anyone with the link can read just this approved message and leave one unverified reply. It expires after 24 hours with at most eight views.')
  el(panel,'strong',t.text)
  el(panel,'blockquote',t.body,{dir:'auto'})
  if(loopback)el(panel,'p','Local installation · works only on this computer. Test with a separate browser profile.')
  el(panel,'small','Check for private details. No staff identity check. No provider calls. A link does not send or deliver this request.')
  const audio=el(panel,'label','',{className:'mc-step'})
  const voice=el(audio,'input','',{type:'checkbox'})
  audio.append('Allow a voice reply. The server may keep one clip for up to 24 hours.')
  const permission=el(panel,'label','',{className:'mc-step'})
  const allow=el(permission,'input','',{type:'checkbox'})
  permission.append('I want to share the exact subject and wording above.')
  const create=actionButton(panel,'Create one-use link',()=>{
    if(allow.checked)act('issue_link',{decision:voice.checked?'allow audio':'share',digest:t.digest})
  })
  create.disabled=true
  voice.onchange=()=>{allow.checked=false;create.disabled=true}
  allow.onchange=()=>{create.disabled=!allow.checked}
}

function incoming(card,ext,act,scope,getState,drafts){
  const box=el(card,'div','',{className:'desk-note'})
  el(box,'strong','Unverified reply link')
  el(box,'small',time(ext.received)+' · Anyone with the link could have written this.')
  if(ext.text)el(box,'blockquote',ext.text,{dir:'auto'})
  let field
  if(ext.voice_until){
    el(box,'p','Private audio expires '+time(ext.voice_until)+'. Saving or discarding the reply removes the clip.')
    actionButton(box,'Listen to private reply',e=>play(scope,getState,e.currentTarget),'light')
    field=el(el(box,'label','Type what you heard · one line per step'),'textarea','',{maxlength:1200,rows:3,spellcheck:'false',autocomplete:'off'})
    field.value=drafts.get('clip'+scope.index)||''
    field.oninput=()=>drafts.set('clip'+scope.index,field.value)
    el(box,'small','Only the written text will remain. No automated transcript or translation.')
  }
  const error=el(box,'p','',{role:'status'})
  actionButton(box,'Review unverified reply',()=>{
    const text=[ext.text,field?.value.trim()].filter(Boolean).join('\n')
    if(!text||text.length>1200||text.split(/\r?\n/).length>12){
      error.textContent='Use 1 to 12 lines, up to 1,200 characters including the original text.'
      field?.focus()
      return
    }
    act('suggest',{text,decision:'link'})
  })
  const reject=el(box,'details')
  el(reject,'summary','Discard this reply')
  el(reject,'p','This permanently removes the reply and any attached audio. The event remains in history.')
  actionButton(reject,'Confirm discard',()=>act('reject_reply'),'light')
}

async function play(scope,getState,trigger){
  const dialog=el(document.body,'dialog','',{className:'mc-visit','aria-labelledby':'replyHeading'})
  const controller=new AbortController()
  const media=new AbortController()
  const close=()=>dialog.close()
  const header=el(dialog,'div','',{className:'visit-header'})
  el(header,'small','Private audio')
  actionButton(header,'Close',close)
  el(dialog,'h2','Unverified reply',{id:'replyHeading'})
  const outcome=el(dialog,'p','Retrieving your clip…',{role:'status'})
  const player=el(dialog,'audio','',{controls:true,hidden:true,'aria-label':'Unverified voice reply'})
  const signal=media.signal
  window.addEventListener('pagehide',close,{once:true,signal})
  window.addEventListener('session-ended',close,{once:true,signal})
  dialog.addEventListener('close',()=>{
    controller.abort()
    media.abort()
    player.pause()
    if(player.src)URL.revokeObjectURL(player.src)
    dialog.remove()
    trigger.focus()
  },{once:true})
  dialog.showModal()
  const limit=setTimeout(()=>controller.abort(),12000)
  try{
    const response=await fetch('/api/reply/audio',{method:'POST',headers:{
      'X-Nonce':getState().nonce,'Content-Type':'application/json'},body:JSON.stringify(scope),signal:controller.signal})
    if(response.status===401||response.status===403)window.dispatchEvent(new Event('session-ended'))
    if(!response.ok||response.headers.get('content-type')!=='audio/wav')throw Error()
    const clip=await response.blob()
    if(signal.aborted)return
    player.src=URL.createObjectURL(clip)
    player.hidden=false
    outcome.textContent='Press play in a private space. Confirm instructions independently.'
  }catch{
    outcome.textContent='Audio unavailable or expired. Refresh the desk or ask for a written reply.'
  }finally{clearTimeout(limit)}
}
