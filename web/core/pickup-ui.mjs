import {collectionNote} from './collection-note.mjs'
import {el,actionButton,downloadText} from './model.mjs'
import {collectionText,pickup,packingFor,pickupDay,pickupQuestion,tripApplies} from './pickup.mjs'
import {sourceLabel} from './thread.mjs'
import {cancelReading,readOnDevice} from './spoken.mjs'
import {counterLanguage} from './visit.mjs'

export function officeWindow(parent,field){
  const form=el(parent,'details','',{className:'mc-window'})
  el(form,'summary','Set collection details')
  const grid=el(form,'div')
  const input=(title,type,attrs={})=>el(el(grid,'label',title),'input','',{type,...attrs})
  const place=input('Collection point','text',{placeholder:'Window 3',maxlength:40,autocomplete:'off'})
  const day=input('Pickup date','date')
  const start=input('From · IST','time')
  const end=input('Until · IST','time')
  const item=el(el(form,'label','Required item'),'select')
  for(const [value,name] of [['','Choose a document'],['original','Original student ID'],['copy','Photocopy of student ID'],['receipt','Original receipt']])el(item,'option',name,{value})
  const proxy=box(form,'Require a signed collection slip if someone else collects it')
  el(form,'small','Use a numbered window, desk, room or counter. Confirm the actual hours before sharing.')
  const error=el(form,'p','',{role:'status'})
  actionButton(form,'Insert pickup instructions',()=>{
    const text=collectionText({day:day.value,start:start.value,end:end.value,place:place.value.trim(),document:item.value,proxy:proxy.checked})
    if(!text||day.value<pickupDay()){
      error.textContent='Enter a collection point such as Window 3, today or a later date, a start before the end, and a document.'
      return
    }
    if(field.value.trim()&&!confirm('Replace this draft with the new collection details?'))return
    field.value=text
    field.dispatchEvent(new Event('input',{bubbles:true}))
    error.textContent=''
    form.open=false
    field.focus()
  },'light')
}

function box(parent,label,checked=false){
  const row=el(parent,'label','',{className:'bag-line'})
  const input=el(row,'input','',{type:'checkbox',checked})
  el(row,'span',label,{dir:'auto'})
  return input
}
function slotInfo(parent,view){
  if(!view.place)return
  const ticket=el(parent,'div','',{className:'bag-ticket'})
  el(ticket,'strong',view.place)
  const right=el(ticket,'div')
  el(right,'b',view.date)
  if(view.hours)el(right,'span',view.hours)
}
function evidence(parent,t,view){
  const details=el(parent,'details','',{className:'bag-evidence'})
  el(details,'summary','Check the original instructions')
  const seen=new Set()
  for(const row of view.rows){
    const source=row.index<(t.outstanding?.length||0)?t.carry?.[row.index]:t.reply
    const origin=row.guest?sourceLabel(source||{},row.line)||'Unverified reply link':row.from
    const key=JSON.stringify([origin,row.source,row.recorded])
    if(seen.has(key))continue
    seen.add(key)
    const day=row.recorded?' · saved '+pickupDay(row.recorded*1000):' · date unknown'
    el(details,'small',origin+day)
    el(details,'blockquote',row.source||row.line,{dir:'auto'})
  }
  for(const update of t.changes||[]){
    el(details,'small',update.origin+' · '+update.state)
    el(details,'blockquote',update.text,{lang:'en'})
    if(update.caption)el(details,'blockquote',update.caption,{lang:'ta'})
  }
  if(t.body){
    el(details,'small','Your approved request')
    el(details,'blockquote',t.body,{dir:'auto'})
  }
  for(const f of t.facts||[])el(details,'small',f.line+' · '+f.quote)
  if(t.deadline)el(details,'small','Your deadline · '+t.deadline)
}

export function pickupCard(parent,t,save,showQuestion,canAsk,nextAction){
  if(!tripApplies(t)||t.ticket?.pending||t.external?.pending)return
  const view=pickup(t)
  // Put the decision before secondary tools. A conflict, incoming reply or
  // follow-up must keep its own priority until the requester reviews it.
  const primary=nextAction && ['condition','missing','verify','ready','later'].includes(view.state)
  let start
  if(nextAction?.classList.contains('change-alert')){
    // Allow a read-only look at the blocked visit without a second call to prepare.
    start=actionButton(nextAction,'Check pickup',e=>open(e.currentTarget),'light')
  }else if(primary){
    nextAction.classList.add('mc-trip','mc-prepare')
    const owner=nextAction.querySelector('.mc-owner')
    if(view.state==='condition')owner.textContent='You · Confirm who’s collecting'
    start=actionButton(nextAction,'Check pickup',e=>open(e.currentTarget),'primary')
    owner.after(start)
  }else{
    const strip=el(parent,'div','',{className:'mc-trip'})
    const head=el(strip,'div')
    el(head,'small','Before you leave')
    el(head,'strong',['ready','later'].includes(view.state)?'Recheck the pickup window':view.title)
    start=actionButton(strip,'Check pickup',e=>open(e.currentTarget),'light')
  }
  return ()=>open(start,true)
  function open(trigger,fromQuestion=false){
    const dialog=el(document.body,'dialog','',{className:'mc-visit mc-pack','aria-labelledby':'pickupTitle'})
    const top=el(dialog,'div','',{className:'visit-header'})
    el(top,'small','Before you leave · India time')
    const close=actionButton(top,'Close',()=>dialog.close())
    el(dialog,'h2','Can I go now?',{id:'pickupTitle'})
    el(dialog,'p',t.text,{className:'bag-task'})
    const hold=t.clockSkew||t.changes?.some(c=>c.state==='pending')
    const fresh=packingFor(t)
    let person
    if(!hold&&view.conditional){
      const who=el(dialog,'label','Who are you collecting for?',{className:'bag-who'})
      person=el(who,'select')
      for(const [value,text] of [['unknown','Choose who'],['self','Myself'],['proxy','Someone else']])el(person,'option',text,{value})
      person.value=fresh.person
    }
    slotInfo(dialog,view)
    const message=el(dialog,'div','',{role:'status',className:'bag-message'})
    const title=el(message,'strong')
    const next=el(message,'span')
    // This is navigation only. Packing never changes a checklist step.
    const proceed=actionButton(dialog,'Go to checklist',()=>{
      update()
      if(proceed.hidden||waiting)return
      const card=trigger.closest('article')
      const target=card?.querySelector('input[data-checklist-step]:enabled:not(:checked)')
      if(!target?.isConnected)return
      dialog.addEventListener('close',()=>{
        target.focus({preventScroll:true})
        target.closest('label').scrollIntoView({block:'center'})
      },{once:true})
      focusTrigger=false
      dialog.close()
    },'bag-proceed')
    proceed.hidden=true
    evidence(dialog,t,view)
    const question=el(dialog,'div','',{className:'bag-ask',hidden:true})
    let lastQuestion
    function displayQuestion(status){
      if(lastQuestion===status.question)return
      if(lastQuestion)cancelReading()
      lastQuestion=status.question
      question.replaceChildren()
      if(!lastQuestion)return
      const insert=words=>{
        focusTrigger=false
        dialog.close()
        showQuestion(words)
      }
      el(question,'small','A question to ask')
      el(question,'p',lastQuestion,{lang:'en'})
      if(canAsk)actionButton(question,'Edit question for the office',()=>insert(status.question),'primary')
      const local=el(question,'details')
      el(local,'summary','Ask in தமிழ் or हिन्दी')
      const lang=el(el(local,'label','Question language'),'select')
      for(const [value,text] of [['ta','தமிழ் · Tamil'],['hi','हिन्दी · Hindi']])el(lang,'option',text,{value})
      lang.value=counterLanguage()==='hi'?'hi':'ta'
      const output=el(local,'div')
      const write=()=>{
        cancelReading()
        output.replaceChildren()
        if(!local.open)return
        const words=pickupQuestion(status,lang.value)
        el(output,'p',words,{lang:lang.value,dir:'auto'})
        el(output,'small','Suggested phrase. Check the wording and details before you use it.')
        readOnDevice(output,words,lang.value)
        if(canAsk)actionButton(output,'Edit this wording',()=>insert(words),'light')
      }
      local.ontoggle=write
      lang.onchange=()=>{counterLanguage(lang.value);write()}
    }
    const fields=el(dialog,'div')
    if(!hold&&view.docs.length)el(fields,'h3','In my bag')
    const checks=(hold?[]:view.docs).map(doc=>{
      const input=box(fields,doc.name,fresh.packed.includes(doc.index))
      if(doc.conditional)el(input.parentElement.lastElementChild,'small','Only for someone else')
      return {input,doc}
    })
    const canReview=!hold&&['condition','missing','verify','later','ready'].includes(view.state)&&!view.rows.some(r=>r.guest)
    const current=canReview?box(fields,'I checked the source. These instructions and India time apply to my visit.',fresh.current):null
    const choices=()=>({
      packed:checks.filter(({input})=>input.checked&&!input.disabled).map(({doc})=>doc.index),
      current:current?.checked||false,person:person?.value||'unknown',
    })
    const slip=el(fields,'details','',{className:'bag-permission',hidden:true})
    el(slip,'summary','Prepare a collection slip')
    const instruction=el(slip,'blockquote')
    const sample=el(slip,'p','',{className:'bag-slip'})
    el(slip,'small','Unsigned draft. Check whether the office requires its own form. Downloading leaves your packing list unchanged.')
    const download=actionButton(slip,'Download blank slip',()=>{
      update()
      if(!waiting&&!slip.hidden)downloadText(sample.textContent,'collection-slip.txt','text/plain;charset=utf-8')
    },'light')
    function presentSlip(note){
      slip.hidden=!note
      if(!note)slip.open=false
      download.disabled=!note||waiting
      if(sample.textContent!==(note?.body||'')){
        instruction.textContent=note?.source||''
        sample.textContent=note?.body||''
      }
    }
    const info=el(dialog,'small',t.clockSkew?'Close and refresh after checking your clock.':hold?'Compare the update on your task before checking your bag.':'Private packing notes reset each day. Checking your bag leaves your task open.')
    const day=pickupDay()
    let saved=false,waiting=false,focusTrigger=true,changed=false,verifiedAt=0
    const warning=el(dialog,'p','',{role:'alert'})
    const saveButton=(checks.length||current)?actionButton(dialog,'Save pickup check',async()=>{
      if(waiting||changed||day!==pickupDay())return
      const data=choices()
      waiting=true
      saveButton.disabled=close.disabled=true
      fields.inert=true
      if(person)person.disabled=true
      proceed.hidden=true
      warning.textContent=''
      const result=await save(data)
      waiting=false
      fields.inert=false
      if(person)person.disabled=false
      close.disabled=false
      if(!dialog.open)return
      if(changed){update();return}
      if(!result.ok){
        warning.textContent=result.error||'Could not save. Refresh My Desk and check the latest reply.'
        saveButton.disabled=false
        return
      }
      trigger=result.trigger||trigger
      if(result.task?.clockSkew||packingFor(result.task||{}).expired){
        warning.textContent='Your device and My Desk disagree on the time. Check your clock and refresh My Desk.'
        changed=true
        update()
        return
      }
      saved=true
      verifiedAt=Date.now()
      info.textContent='Saved privately. Confirm collection separately when you have it.'
      update()
      message.tabIndex=-1
      const focus=message.hidden?person:message
      focus.focus({preventScroll:true})
      dialog.scrollTop=0
    },'primary'):null
    function update(){
      const expired=pickupDay()!==day
      // A successful save verifies the revision once. Recheck after a minute,
      // a day change, a browser time correction, or leaving this tab.
      if(saved&&(Date.now()-verifiedAt>=60000||Date.now()<verifiedAt))saved=false
      if(changed){
        presentSlip(null)
        if(!question.hidden)cancelReading()
        message.hidden=false
        title.textContent='My Desk changed'
        next.textContent='Close this check and refresh My Desk before leaving.'
        message.classList.remove('bag-good')
        question.hidden=true
        fields.inert=true
        if(person)person.disabled=true
        proceed.hidden=true
        if(saveButton)saveButton.disabled=true
        return
      }
      for(const {doc,input} of checks){
        input.disabled=doc.conditional&&person.value!=='proxy'
        if(input.disabled)input.checked=false
      }
      const status=pickup(t,Date.now(),choices())
      presentSlip(!expired&&canReview&&collectionNote(status,person?.value))
      question.hidden=expired||!status.question
      displayQuestion(status)
      const positive=['ready','later'].includes(status.state)
      // The adjacent selector already asks this question in full.
      message.hidden=!expired && !changed && status.state==='condition' && !!person
      const summary=expired?'Check again today':positive&&!saved?'Review complete':status.title
      const detail=expired?'Close and reopen the pickup check.':positive&&!saved?'Save to check the latest reply and time.':status.next
      if(title.textContent!==summary)title.textContent=summary
      if(next.textContent!==detail)next.textContent=detail
      message.classList.toggle('bag-good',saved&&positive&&!expired)
      proceed.hidden=!saved||waiting||expired||!trigger.isConnected||status.state!=='ready'||
        !trigger.closest('article')?.querySelector('input[data-checklist-step]:enabled:not(:checked)')
      if(saveButton)saveButton.disabled=waiting||expired||saved
    }
    fields.onchange=()=>{saved=false;info.textContent='Save your changes to keep them with this task.';update()}
    if(person)person.onchange=fields.onchange
    update()
    const life=new AbortController()
    const {signal}=life
    const refresh=()=>{if(!waiting&&dialog.open)update()}
    window.addEventListener('storage',e=>{
      if(!e.key||e.key==='mudichachu:demo:tasks:v2'){changed=true;refresh()}
    },{signal})
    document.addEventListener('visibilitychange',()=>{
      if(document.hidden)saved=false
      refresh()
    },{signal})
    window.addEventListener('session-ended',()=>dialog.close(),{signal})
    const timer=setInterval(refresh,1000)
    dialog.oncancel=e=>{if(waiting)e.preventDefault()}
    dialog.onclose=()=>{
      clearInterval(timer)
      life.abort()
      dialog.remove()
      if(focusTrigger&&trigger?.isConnected&&document.activeElement===document.body)trigger.focus({preventScroll:true})
    }
    dialog.showModal()
    if(fromQuestion&&person?.value==='unknown')person.focus({preventScroll:true})
  }
}
