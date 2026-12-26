import {actionButton,el,downloadText,todayISO} from './model.mjs'
import {roles,interpret,answerStatus,receipt,brief} from './thread.mjs'
import {readOnDevice,cancelReading} from './spoken.mjs'

export function labelStep(line,q,index){
  const {role,values}=interpret(q)
  el(line,'p',q,{dir:'auto'})
  const select=el(line,'select','',{'aria-label':'What this means · '+(index+1)})
  for(const [value,name] of Object.entries(roles))el(select,'option',name,{value})
  select.value=role
  if(values.length)el(line,'small','Check the original · '+values.join(' · '))
  return select
}
export function askPanel(parent,t,act,drafts,index,attach){
  const key='ask'+index
  const form=el(parent,'details','',{className:'mc-disclosure'})
  form.classList.add('mc-question')
  el(form,'summary','Ask the office a question')
  const field=el(el(form,'label','Your question'),'input','',{maxlength:500,autocomplete:'off',placeholder:'Can I bring a copy instead?'})
  field.value=drafts.get(key)||''
  field.oninput=()=>drafts.set(key,field.value)
  const previous=t.ticket.events.filter(e=>e.status==='question')
  if(previous.length)el(form,'small','Last question · '+previous.at(-1).text)
  el(form,'small','The office sees this question in the same thread. Your checklist stays private.')
  attach(form,field,'question','Speak a question')
  actionButton(form,'Preview question',()=>field.value.trim()?act('question',{text:field.value.trim()}):field.focus())
}
export function questionPreview(preview,proposal,item,call){
  el(preview,'h3','Review your question')
  el(preview,'small',(item.ticket.unit?'Office · '+item.ticket.unit:'Office simulation')+' · '+item.ticket.subject)
  el(preview,'blockquote',proposal.source,{dir:'auto'})
  const send=actionButton(preview,item.ticket.unit?'Share this question':'Return question to simulated office',()=>call('ask',{
    index:proposal.index,preview:proposal.preview,text:proposal.source,
  }))
  actionButton(preview,'Back to edit',()=>call('discard'),'light')
  return send
}
export function resourcePanel(a,t,demo,attach){
  const panel=el(a,'details','',{className:'mc-disclosure mc-status'})
  el(panel,'summary','Check status or save a record')
  const input=el(el(panel,'label','Ask about this task'),'input','',{maxlength:280,placeholder:'What is pending?',autocomplete:'off'})
  const row=el(panel,'div','',{className:'mc-meta-row'})
  const answer=el(panel,'div','',{role:'status'})
  const run=()=>{
    answer.replaceChildren()
    const text=answerStatus(input.value||'What is pending?',t,todayISO())
    el(answer,'p',text,{dir:'auto'})
    readOnDevice(answer,text)
  }
  attach(row,input,'status','Speak a status question')
  actionButton(row,'Check status',run,'light')
  actionButton(row,'Show dates',()=>{input.value='When?';run()},'light')
  input.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();run()}}
  input.oninput=()=>{cancelReading();answer.replaceChildren()}
  panel.ontoggle=()=>{if(!panel.open)cancelReading()}
  el(panel,'small','Uses saved steps and dates only. Ask in English, Tamil or Hindi. A download includes original wording and retained history for this task.')
  actionButton(panel,'Download private record',()=>downloadText(receipt(t,demo),'request-record.txt','text/plain;charset=utf-8'),'light')
}
export function briefing(container,items,show){
  const today=todayISO(), rows=brief(items,today)
  if(!rows.length)return
  const panel=el(container,'details','',{className:'mc-brief'})
  el(panel,'summary','Today’s brief · '+rows.length+(rows.length===1?' open request':' open requests'))
  const content=el(panel,'div')
  panel.ontoggle=()=>{
    if(!panel.open)cancelReading()
    content.replaceChildren()
    if(panel.open)showBrief(content)
  }
  function showBrief(parent){
    const heading=el(parent,'div','',{className:'mc-meta-row'})
    el(heading,'small','As of '+today+' · From your saved requests')
    const list=el(parent,'ol')
    for(const {index,t,hint} of rows){
      const line=el(list,'li')
      actionButton(line,t.text,()=>show(index),'light')
      el(line,'span',hint.text)
    }
    readOnDevice(parent,rows.slice(0,5).map(({t,hint})=>t.text+'. '+hint.text+'.').join(' '),'en',rows.length>5?'Read first five on device':'Listen on this device')
  }
}
export function templates(parent,field,decision){
  const box=el(parent,'details','',{className:'mc-presets'})
  el(box,'summary','Start from a reply template')
  const messages=[
    ['College · missing document','Please bring the original student ID.\nPlease provide a signed copy of the application.'],
    ['College · collection','Your certificate is ready.\nBring your student ID when you collect it.'],
    ['HR · leave dates','Please confirm your first and last day of leave.\nPlease provide the name of your handover contact.'],
    ['HR · signed form','Please send the signed leave form.\nIf your dates have changed, please attach the updated schedule.'],
  ]
  for(const [label,body] of messages){
    actionButton(box,label,()=>{
      if(field.value.trim()&&!confirm('Replace the current reply draft?'))return
      field.value=body
      // The author must choose the actual status before sharing.
      decision.value='needs information'
      field.dispatchEvent(new Event('input',{bubbles:true}))
      box.open=false
      field.focus()
    },'light')
  }
}
