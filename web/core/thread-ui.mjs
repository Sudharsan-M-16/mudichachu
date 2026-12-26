import {officeWindow} from './pickup-ui.mjs'
import {actionButton,el,downloadText,todayISO} from './model.mjs'
import {roles,interpret,answerStatus,receipt,brief,actionOwner,sourceParts,sourceLabel} from './thread.mjs'
import {readOnDevice,cancelReading} from './spoken.mjs'
import {counterLanguage} from './visit.mjs'

export function renderSource(parent,r){
  for(const [label,value] of sourceParts(r)){
    if(label&&r.transcribed)el(parent,'small',label)
    el(parent,'blockquote',value,{dir:'auto'})
  }
}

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
  const offer=t.follow_up?.offer
  const referral=offer==='contact'
  const title=referral?'Ask who can help':'Review a follow-up'
  el(form,'summary',offer?title:'Ask the office a question')
  if(offer)el(form,'p',t.follow_up.reason+'. '+(referral?'Ask the same office for a better contact. Nothing is forwarded to another desk.':'Check for a reply elsewhere first.'))
  const field=el(el(form,'label','Your question'),'input','',{maxlength:500,autocomplete:'off',placeholder:'Can I bring a copy instead?'})
  const first='Could you confirm whether my request reached the right desk and when I should check back?'
  const route='Could you let me know which person or office can help me with this request?'
  field.value=drafts.get(key)??(offer?(referral?route:first):'')
  field.oninput=()=>drafts.set(key,field.value)
  const previous=t.ticket.events.filter(e=>e.status==='question')
  if(previous.length)el(form,'small','Last question · '+previous.at(-1).text)
  el(form,'small','The office sees this question in the same thread. Your checklist stays private.')
  attach(form,field,'question','Speak a question')
  actionButton(form,offer?'Preview follow-up':'Preview question',()=>field.value.trim()?act('question',{text:field.value.trim()}):field.focus())
}
export function questionPreview(preview,proposal,item,call){
  el(preview,'h3',proposal.offer?'Review your follow-up':'Review your question')
  if(proposal.clears_due)el(preview,'small','Sharing clears the due reminder here. Check any copy you added to your calendar.')
  el(preview,'small',(item.ticket.unit?'Office · '+item.ticket.unit:'Office simulation')+' · '+item.ticket.subject)
  el(preview,'blockquote',proposal.source,{dir:'auto'})
  const action=proposal.offer?(item.ticket.unit?'Share this follow-up':'Return follow-up to simulated office'):
    (item.ticket.unit?'Share this question':'Return question to simulated office')
  const send=actionButton(preview,action,()=>call('ask',{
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
// Fixed prompts about the user-confirmed roles. Never paraphrase the source here.
const guidance={
  document:['Check which document you need.','தேவையான ஆவணம் எது என்று சரிபாருங்கள்.','देखें कि कौन सा दस्तावेज़ चाहिए।'],
  condition:['Check when this instruction applies.','இந்த நிபந்தனை உங்களுக்குப் பொருந்துகிறதா என்று பாருங்கள்.','देखें कि यह शर्त आप पर लागू होती है या नहीं।'],
  promise:['Check whether the office kept its promise.','அலுவலகம் சொன்னபடி செய்ததா என்று சரிபாருங்கள்.','जाँचें कि दफ़्तर ने अपना वादा पूरा किया या नहीं।'],
  estimate:['This is an estimate. Ask for confirmation.','இது ஒரு கணிப்பு. உறுதிப்படுத்திக் கொள்ளுங்கள்.','यह एक अनुमान है। इसकी पुष्टि कर लें।'],
  clarify:['Ask the office before acting.','முதலில் அலுவலகத்தில் கேட்டுத் தெளிவுபடுத்துங்கள்.','पहले दफ़्तर से पूछकर बात स्पष्ट करें।'],
  status:['Check what you actually received.','உங்களுக்கு உண்மையில் என்ன கிடைத்தது என்று சரிபாருங்கள்.','देखें कि आपको वास्तव में क्या मिला।'],
  action:['Read the full instruction before acting.','செய்வதற்கு முன் முழு வழிமுறையையும் படியுங்கள்.','कुछ करने से पहले पूरा निर्देश पढ़ें।'],
}
export function guidePanel(parent,t){
  if(!t.reply?.roles?.length||t.ticket?.pending||t.external?.pending||t.checked.every(Boolean))return
  const panel=el(parent,'details','',{className:'mc-disclosure mc-step-guide'})
  el(panel,'summary','Understand each step · தமிழ் / हिन्दी')
  const select=el(el(panel,'label','Check each step in'),'select')
  const codes=['en','ta','hi']
  for(const [i,label] of ['English','தமிழ்','हिन्दी'].entries())el(select,'option',label,{lang:codes[i],value:codes[i]})
  select.value=counterLanguage()==='hi'?'hi':'ta'
  el(panel,'small','Fixed guidance for the labels you confirmed. The original words stay below each prompt. Check the full reply for details.')
  const content=el(panel,'div','',{'aria-live':'polite'})
  function render(){
    cancelReading()
    content.replaceChildren()
    if(!panel.open)return
    const lang=select.value,position=codes.indexOf(lang)
    const list=el(content,'ol')
    const speech=[]
    t.reply.quotes.forEach((q,i)=>{
      if(t.checked[i])return
      const cue=guidance[t.reply.roles[i]]?.[position]||guidance.clarify[position]
      const line=el(list,'li')
      el(line,'strong',cue,{lang})
      const origin=sourceLabel(t.reply,q)
      if(origin)el(line,'small',origin)
      el(line,'blockquote',q,{dir:'auto'})
      speech.push(cue)
    })
    readOnDevice(content,speech.join(' '),lang,'Read guidance on this device')
    for(const [label,value] of sourceParts(t.reply)){
      readOnDevice(content,value,null,label?'Read · '+label:'Read original on this device')
    }
  }
  select.onchange=()=>{if(select.value!=='en')counterLanguage(select.value);render()}
  panel.ontoggle=render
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
      el(line,'span',actionOwner(hint)+' · '+hint.text)
    }
    readOnDevice(parent,rows.slice(0,5).map(({t,hint})=>t.text+'. '+actionOwner(hint)+'. '+hint.text+'.').join(' '),'en',rows.length>5?'Read first five on device':'Listen on this device')
  }
}
export function templates(parent,field,decision){
  const box=el(parent,'details','',{className:'mc-presets'})
  el(box,'summary','Start from a reply template')
  officeWindow(box,field)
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
