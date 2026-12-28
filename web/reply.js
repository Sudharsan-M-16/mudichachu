import {recorder} from './recorder.js'
import {transcriptSpace} from './reply-space.mjs'

const $=id=>document.getElementById(id)
const show=(id,on)=>{$(id).hidden=!on}
const say=(id,text)=>{$(id).textContent=text}
let key=location.hash.slice(1),permit='',clip,clear,review,busy=false
history.replaceState(null,'',location.pathname)
let expiry,expiryTimer
function checkWindow(){
  if(expiry && (Date.now()>=expiry.wall || performance.now()>=expiry.elapsed)){
    end('Link expired','The message and draft were cleared. Check with the sender before requesting a new link.')
  }
  return Boolean(key&&permit)
}
document.addEventListener('visibilitychange',checkWindow)
window.addEventListener('focus',checkWindow)


async function post(path,payload){
  const wall=Date.now(),elapsed=performance.now()
  const response=await fetch('/api/reply/'+path,{
    method:'POST',mode:'same-origin',credentials:'omit',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer',
    headers:{'X-Reply-Key':key,'Content-Type':'application/json'},
    signal:AbortSignal.timeout(16000),body:JSON.stringify(payload),
  })
  const data=await response.json()
  if(!response.ok){
    if(response.status===410)end('Link unavailable','Ask the sender whether a reply arrived before requesting a new link.')
    if(response.status===429)throw Error('Wait a minute before trying again.')
    throw Error(typeof data.error==='string'?data.error:'Check this link or contact the sender.')
  }
  if(path==='open'&&key){
    // Use a server duration instead of trusting a recipient's local time zone or clock.
    // Start at request time and allow for one second of server timestamp rounding.
    const ttl=Number(response.headers.get('X-Reply-TTL'))
    const ms=Number.isInteger(ttl)&&ttl>1&&ttl<=86400?(ttl-1)*1000:0
    expiry={wall:wall+ms,elapsed:elapsed+ms}
    expiryTimer=setTimeout(checkWindow,Math.ceil(Math.max(0,expiry.elapsed-performance.now())))
  }
  return data
}
function detach(){
  $('player').pause()
  if($('player').src)URL.revokeObjectURL($('player').src)
  $('player').removeAttribute('src')
  clip=null
  show('filed',false)
  show('device',true)
  $('permission').checked=false
}
function wipe(){
  clearTimeout(expiryTimer)
  expiry=null
  key=permit=''
  clear?.()
  detach()
  $('words').value=''
  review=null
  for(const id of ['subject','message','text','problem','result','valid'])say(id,'')
  for(const id of ['letter','editor','reviewPane','gate'])show(id,false)
}
function end(title,msg){
  wipe()
  const h=document.querySelector('h1')
  h.textContent=title
  say('notice',msg)
  h.focus()
}
window.addEventListener('pagehide',wipe)
// Pasting another link into this same tab changes only the fragment. Start a
// fresh view to release the previous clip, strip the new key and check it anew.
window.addEventListener('hashchange',()=>{
  if(location.hash){wipe();location.reload()}
})
window.addEventListener('pageshow',e=>{if(e.persisted)end('View closed','Reopen the private link from the sender.')})
if(!/^[A-Za-z0-9_-]{43}$/.test(key))end('Private link needed','Open the entire link sent by the requester.')
else show('gate',true)
$('open').onclick=async()=>{
  if(busy||!key)return
  busy=$('open').disabled=true
  say('notice','Opening just this message…')
  try{
    const record=await post('open',{})
    if(!key)return
    permit=record.permit
    if(!checkWindow())return
    say('notice','')
    document.querySelector('h1').textContent='Their request'
    say('subject',record.subject)
    say('message',record.body)
    say('valid','Link expires '+new Date(record.expires*1000).toLocaleString('en-IN',{dateStyle:'medium',timeStyle:'short'})+' · The sender can close it sooner.')
    show('gate',false)
    show('letter',true)
    show('editor',true)
    show('audio',record.voice)
    if(record.voice){
      if(location.protocol==='https:')$('record').hidden=true
      clear=recorder($('device'),data=>{
        const file=data.get('file')
        if(!file)return
        detach()
        clip=file
        $('player').src=URL.createObjectURL(file)
        say('problem','')
        clear()
        show('filed',true)
        show('device',false)
        $('remove').focus()
      },()=>Boolean(key&&permit),{forwarded:true})
      $('discard').addEventListener('click',()=>{
        say('problem','')
        if($('record').hidden)$('file').focus()
      })
    }
    document.querySelector('h1').focus()
  }catch(e){
    if(key)say('notice',e instanceof TypeError?'Cannot open this message. Check your connection.':e.message)
  }finally{busy=$('open').disabled=false}
}
$('remove').onclick=()=>{detach();$('device').querySelector('summary').focus()}
$('review').onclick=()=>{
  if(!checkWindow()||busy)return
  const text=$('words').value.trim()
  if(!$('device').hidden&&(!$('preview').hidden||$('record').disabled)){
    $('device').open=true
    if(!$('sendAudio').hidden){
      say('problem','Attach or discard the audio preview before reviewing.')
      $('sendAudio').focus()
    }else if(!$('stop').hidden){
      say('problem','Stop recording or discard the recording before reviewing.')
      $('stop').focus()
    }else{
      say('problem','Wait for the audio preview or discard it before reviewing.')
      $('discard').focus()
    }
    return
  }
  const room=transcriptSpace(text)
  if((!text&&!clip)||room.lines<0){
    say('problem','Include a reply of up to 12 lines or attach an allowed clip.')
    $('words').focus()
    return
  }
  if(clip&&(room.lines===0||room.characters<1)){
    say('problem','Leave room for a transcript. Shorten the written reply or remove the audio before continuing.')
    $('words').focus()
    return
  }
  review={text,clip}
  say('text',text)
  show('text',!!text)
  show('clip',!!clip)
  $('permission').checked=false
  $('send').disabled=!!clip
  say('result','')
  say('problem','')
  show('editor',false)
  show('reviewPane',true)
  $('previewHeading').focus()
}
$('permission').onchange=()=>{$('send').disabled=busy||!$('permission').checked}
$('edit').onclick=()=>{
  if(busy)return
  review=null
  $('player').pause()
  $('permission').checked=false
  show('editor',true)
  show('reviewPane',false)
  $('words').focus()
}
function encode(file){
  return new Promise((resolve,reject)=>{
    const reader=new FileReader()
    reader.onload=()=>resolve(reader.result.split(',')[1])
    reader.onerror=()=>reject(Error('Could not read this clip. Remove it and retry with text.'))
    reader.readAsDataURL(file)
  })
}
$('send').onclick=async()=>{
  if(!checkWindow()||busy||!review||(review.clip&&!$('permission').checked))return
  busy=$('send').disabled=$('edit').disabled=$('permission').disabled=true
  $('player').pause()
  say('result','Sharing your reviewed reply…')
  try{
    const payload={text:review.text,reviewed:true,permit}
    if(review.clip){
      payload.voice=await encode(review.clip)
      payload.consent=true
    }
    if(!checkWindow())return
    const r=await post('answer',payload)
    if(key&&r.received)end('Reply received.','It’s in the requester’s desk for review. This link is now closed.')
  }catch(e){
    if(key)say('result',e instanceof TypeError||e.name==='TimeoutError'?'Delivery uncertain. Ask the requester to check their desk before trying again.':e.message)
  }finally{
    busy=$('edit').disabled=$('permission').disabled=false
    $('permission').checked=false
    $('send').disabled=!!clip
  }
}
