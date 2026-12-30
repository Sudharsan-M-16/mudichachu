import {actionButton, el} from './model.mjs'
import {compose, destination} from './handoff.mjs'

// The browser sample has no inbox access. Keep the destination in this panel
// only. Construct a URL synchronously, on an explicit click, after rechecking.
export function publicShare(parent,read){
  const panel=el(parent,'details','',{className:'mc-share'})
  el(panel,'summary','Email or WhatsApp draft')
  const body=el(panel,'div')
  panel.ontoggle=()=>{
    body.replaceChildren()
    if(!panel.open)return
    const stale=()=>{
      body.replaceChildren()
      const msg=el(body,'p','This draft is no longer current. Refresh My tasks and review the message again.',{role:'alert',tabindex:-1})
      msg.focus()
    }
    let draft
    try{draft=read()}catch{return stale()}
    el(body,'small','Use fictional details. Opening a draft shares this text and any recipient with the chosen app. It may keep a copy in drafts or history. You decide whether to send.')
    el(body,'blockquote',draft.copy,{dir:'auto'})
    const fields=el(body,'div','',{className:'mc-share-fields'})
    const channel=el(el(fields,'label','Open with'),'select')
    for(const [value,name] of [['gmail','Gmail'],['mail','Mail app'],['whatsapp','WhatsApp']]){
      el(channel,'option',name,{value})
    }
    const label=el(fields,'label')
    const title=el(label,'span')
    const recipient=el(label,'input','',{dir:'ltr',autocomplete:'off',autocapitalize:'off',spellcheck:'false'})
    const hint=el(body,'small','Leave the recipient blank to choose one in the app.')
    const actions=el(body,'div','',{className:'mc-share-actions'})
    const status=el(body,'small','',{role:'status'})
    function current(){
      if(!panel.open||!panel.isConnected)return false
      try{if(read().copy===draft.copy)return true}catch{}
      stale()
      return false
    }
    const open=actionButton(actions,'',()=>{
      if(!current())return
      const kind=channel.value
      try{destination(kind,recipient.value)}
      catch(err){
        recipient.setAttribute('aria-invalid','true')
        status.textContent=err.message
        recipient.focus()
        return
      }
      try{
        const url=compose(kind,draft,recipient.value)
        if(kind==='mail')location.assign(url)
        else window.open(url,'_blank','noopener,noreferrer')
        status.textContent='Check the full draft and recipient in the app. If it didn’t open, use Copy text.'
      }catch{status.textContent='Could not open a draft. Use Copy text instead.'}
    })
    actionButton(actions,'Copy text',async()=>{
      if(!current())return
      try{
        await navigator.clipboard.writeText(draft.copy)
        status.textContent='Copied the subject and message. Nothing sent.'
      }catch{status.textContent='Select the text above and copy it on your device.'}
    },'light')
    recipient.oninput=()=>{
      recipient.removeAttribute('aria-invalid')
      status.textContent=''
    }
    channel.onchange=()=>{
      const phone=channel.value==='whatsapp'
      title.textContent=phone?'WhatsApp number (optional)':'Email address (optional)'
      recipient.type=phone?'tel':'text'
      recipient.inputMode=phone?'tel':'email'
      recipient.value=''
      recipient.oninput()
      hint.textContent=(phone?'Include + and the country code. ':'')+'Leave blank to choose a recipient in the app.'
      open.textContent='Open in '+channel.selectedOptions[0].textContent
    }
    channel.onchange()
  }
}
