import {actionButton,el,downloadText} from './model.mjs'
import {preflight,handout,phrases} from './staff-check.mjs'
import {officeWindow} from './pickup-ui.mjs'
import {samplePickup} from './pickup.mjs'
import {readOnDevice,cancelReading} from './spoken.mjs'

const labels={action:'Next step',document:'Document',condition:'Condition',promise:'Office promise',
  status:'Reported status',estimate:'Estimate',clarify:'Check meaning'}

// All or nothing. A matching sentence inside a longer exception is unsafe.
export function readingGuide(parent,source){
  const tamil=handout(source,'ta').guide
  if(!tamil)return
  const hindi=handout(source,'hi').guide
  if(!hindi)return
  const guide=el(parent,'details','',{className:'mc-reading-guide'})
  el(guide,'summary','Compare in தமிழ் and हिन्दी')
  el(guide,'small','Fixed wording on this device. Check each line against the original before acting.')
  el(guide,'blockquote',source,{lang:'en'})
  for(const [lang,name,text] of [['ta','தமிழ்',tamil],['hi','हिन्दी',hindi]]){
    el(guide,'strong',name,{lang})
    el(guide,'p',text,{lang})
  }
}

export function readerView(parent,text,options={}){
  const result=preflight(text,options)
  const region=el(parent,'div','',{className:'mc-proof',tabindex:'-1'})
  if(result.issues.length){
    const callout=el(region,'div','',{className:'proof-questions'})
    el(callout,'strong',result.blocked?'Check this wording':'Questions a reader may ask')
    const list=el(callout,'ul')
    for(const item of result.issues)el(list,'li',item.note)
  }
  if(!result.blocked){
    el(region,'strong','How this may read')
    for(const {line,role} of result.rows){
      const note=el(region,'div','',{className:'proof-row'})
      el(note,'b',labels[role])
      el(note,'span',line,{dir:'auto'})
    }
    el(region,'small','Local wording checks only. Verify dates, audience, exceptions and the actual office decision.')
  }
  return {region,blocked:result.blocked}
}

// Shared by the demo inbox and the real staff editor. A preview has no ticket authority.
export function checkWording(parent,field,decision,deadline){
  const trigger=actionButton(parent,'Check wording',()=>{
    output.replaceChildren()
    const {region}=readerView(output,field.value,{decision:decision.value,deadline})
    region.focus()
  },'light')
  const output=el(parent,'div')
  const reset=()=>output.replaceChildren()
  field.addEventListener('input',reset)
  decision.addEventListener('change',reset)
  return trigger
}

export function templates(parent,field,decision){
  const box=el(parent,'details','',{className:'mc-presets'})
  el(box,'summary','Start from a reply template')
  officeWindow(box,field)
  for(const [label,body] of phrases){
    actionButton(box,label,()=>{
      if(field.value.trim()&&!confirm('Replace the current reply draft?'))return
      field.value=body
      if(decision)decision.value='needs information'
      field.dispatchEvent(new Event('input',{bubbles:true}))
      box.open=false
      field.focus()
    },'light')
  }
}

// A scratch draft, kept separate from case data and staff ticket actions.
export function noticeBuilder(parent,sample=false){
  const box=el(parent,'details','',{className:'mc-notice-proof'})
  el(box,'summary','Check an office notice')
  const area=el(box,'div','',{className:'proof-layout'})
  const editor=el(area,'div')
  el(editor,'small',sample?'Fictional text only. Nothing leaves this page.':'This draft stays on the page. Leave names and private case details out.')
  const field=el(el(editor,'label','Notice or reply draft'),'textarea','',
    {rows:5,maxlength:1200,dir:'auto',autocomplete:'off',spellcheck:'false',placeholder:'One instruction per line…'})
  const example='Bring your student ID.\nCollect your certificate tomorrow.'
  if(sample)field.value=example
  const options=el(editor,'div')
  box.addEventListener('toggle',()=>{
    if(box.open&&!options.childElementCount)templates(options,field)
  })
  if(sample)actionButton(editor,'Use the full pickup example',()=>{
    if(field.value.trim()&&field.value!==example&&!confirm('Replace this draft with the fictional example?'))return
    field.value=samplePickup()
    field.dispatchEvent(new Event('input'))
    field.focus()
  },'light')
  const language=el(el(editor,'label','Reading guide'),'select')
  for(const [value,label] of [['en','Original only'],['ta','தமிழ் · Tamil'],['hi','हिन्दी · Hindi']])el(language,'option',label,{value})
  const controls=el(editor,'div','',{className:'proof-actions'})
  const result=el(area,'div','',{className:'proof-result'})
  const note=el(result,'p','',{role:'status'})
  const preview=el(result,'div')
  function clear(){
    cancelReading()
    preview.replaceChildren()
    note.textContent='Review one line at a time. Tamil and Hindi guides cover exact templates only.'
  }
  field.addEventListener('input',clear)
  language.addEventListener('change',clear)
  box.addEventListener('toggle',()=>{if(!box.open)cancelReading()})
  clear()
  actionButton(controls,'Review notice',()=>{
    clear()
    const text=field.value,lang=language.value
    const {region,blocked}=readerView(preview,text)
    note.textContent=''
    if(!blocked){
      const doc=handout(text,lang)
      if(doc.guide){
        el(region,'strong','Fixed reading guide')
        el(region,'p',doc.guide,{lang,dir:'auto',className:'proof-guide'})
        el(region,'small','Check the meaning with a fluent speaker before distribution.')
        readOnDevice(region,doc.guide,lang)
      }else if(lang!=='en'){
        el(region,'p','No exact guide for this wording. Keeping the full original. Ask a fluent reviewer for help.')
      }
      const ack=el(region,'label','',{className:'proof-approve'})
      const agree=el(ack,'input','',{type:'checkbox'})
      ack.append('I checked the full wording and who it applies to.')
      const save=actionButton(region,'Download reviewed copy',()=>{
        if(field.value!==text||lang!==language.value||!agree.checked){clear();return}
        downloadText((sample?'Fictional example · Mudichachu\n\n':'')+doc.body,'mudichachu-notice.txt','text/plain;charset=utf-8')
        note.textContent='Download requested. Nothing has been published.'
      })
      save.disabled=true
      agree.onchange=()=>{save.disabled=!agree.checked}
    }
    region.focus()
    region.scrollIntoView({block:'nearest'})
  })
  actionButton(controls,'Clear draft',()=>{
    if(field.value&&!confirm('Clear this draft and its review?'))return
    field.value=''
    clear()
    field.focus()
  },'light')
  return box
}
