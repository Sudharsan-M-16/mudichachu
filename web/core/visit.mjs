// A private, offline aid at the counter. No storage or network access.
import {readOnDevice,cancelReading} from './spoken.mjs'
import {actionButton,el,downloadText} from './model.mjs'
import {checklist,cardWords,counterLanguages,localizedFacts,wordHints,earlierSource} from './next.mjs'
import {sourceLabel} from './thread.mjs'
import {eligibleVisit,sharedWindow} from './visits.mjs'
import {pickup} from './pickup.mjs'
import {practice} from './counter-turns.mjs'

let language='ta'
export function counterLanguage(code){
  if(counterLanguages.includes(code))language=code
  return language
}

export function openVisit(task,trigger){
  const steps=checklist(task)
  const next=Boolean(steps.length||task.reply)
  const dialog=el(document.body,'dialog','',{className:'mc-visit','aria-labelledby':'visitTitle'})
  const close=()=>dialog.close()
  dialog.addEventListener('close',()=>{
    dialog.remove()
    trigger?.focus({preventScroll:true})
  },{once:true})
  const top=el(dialog,'div','',{className:'visit-header'})
  el(top,'small','On this device')
  actionButton(top,'Close',close)
  el(dialog,'h2',steps.length?'Your office checklist':'At the counter',{id:'visitTitle'})
  const select=el(el(dialog,'label','Phrase language'),'select')
  for(const code of counterLanguages)el(select,'option',cardWords(code).name,{value:code})
  select.value=language
  const card=el(dialog,'div','',{className:'visit-card','aria-live':'polite'})
  let dictionary
  const exercises=el(dialog,'div')
  function update(){
    cancelReading()
    counterLanguage(select.value)
    card.replaceChildren()
    const words=cardWords(language)
    exercises.replaceChildren()
    practice(exercises,task,language)
    el(card,'strong',next?words.next:words.ask,{lang:language})
    el(card,'p',next?'What do I need to do next?':'What is the status of my request?')
    readOnDevice(card,next?words.next:words.ask,language)
    const roles=localizedFacts(task.facts||[],language)
    if(roles.length){
      const facts=el(card,'dl')
      for(const f of roles){
        el(facts,'dt',f.title,{lang:language})
        el(facts,'dd',f.value)
      }
      el(card,'small','Dates use year-month-day. Cross-check the approved copy.')
    }
    if(dictionary){
      dictionary.replaceChildren()
      for(const term of wordHints(steps,language)){
        el(dictionary,'dt',term.source,{lang:'en'})
        el(dictionary,'dd',term.label,{lang:language})
      }
    }
  }
  select.onchange=update
  el(dialog,'small','Fixed phrases and labels. Check the wording with a fluent speaker. No AI call.')
  if(steps.length){
    el(dialog,'h3','Still to do')
    const list=el(dialog,'ul')
    const lines=steps.map(step=>{
      const row=el(list,'li',step,{dir:'auto'})
      const earlier=(task.outstanding||[]).indexOf(step)
      const current=task.reply?.quotes?.some((q,i)=>!task.checked?.[i]&&q===step)
      const label=(earlier>=0&&sourceLabel(earlierSource(task,earlier),step))||
        (current&&sourceLabel(task.reply,step))
      if(label)el(row,'small',label)
      return '[ ] '+step+(label?' — '+label:'')
    })
    if(wordHints(steps,language).length){
      const glossary=el(dialog,'details','',{className:'visit-words'})
      el(glossary,'summary','Words in your checklist')
      el(glossary,'small','Vocabulary only. Read each full line to see what’s required and what to skip.')
      dictionary=el(glossary,'dl','',{'aria-live':'polite'})
    }
    el(dialog,'small','Check the full reply for conditions. The download includes open steps and any unverified source labels. Keep it private.')
    actionButton(dialog,'Download checklist',()=>downloadText(
      lines.join('\n')+'\n','mudichachu-checklist.txt','text/plain;charset=utf-8'
    ),'primary')
  }
  update()
  dialog.showModal()
}
export function offerVisits(parent,rows,show,check){
  const entries=rows.filter(({t})=>eligibleVisit(t))
  if(entries.length<2||!check)return
  const launch=actionButton(parent,'Can I combine these visits?',open,'light')
  function open(){
    cancelReading()
    const dialog=el(document.body,'dialog','',{className:'mc-visit mc-multi','aria-labelledby':'multiTitle'})
    const top=el(dialog,'div','',{className:'visit-header'})
    el(top,'small','From your saved requests')
    actionButton(top,'Close',()=>dialog.close())
    el(dialog,'h2','One trip or two?',{id:'multiTitle'})
    el(dialog,'small','Save a pickup check for each stop first. Include walking and waiting in your estimate.')
    const picks=el(dialog,'fieldset')
    el(picks,'legend','Which visits?')
    let target=null
    const checks=entries.map(({t,index})=>{
      const label=el(picks,'label','',{className:'mc-stop'})
      const field=el(label,'input','',{type:'checkbox'})
      const copy=el(label,'span')
      el(copy,'b',t.text,{dir:'auto'})
      const note=el(copy,'small')
      return {field,note,t,index}
    })
    const duration=el(el(picks,'label','Minutes I need in total'),'input','',{
      type:'number',inputmode:'numeric',required:true,min:1,max:720,step:1,placeholder:'e.g. 45'})
    const row=el(picks,'label','',{className:'mc-stop'})
    const same=el(row,'input','',{type:'checkbox'})
    el(row,'span','I checked that these counters are at the same site.')
    const compare=actionButton(dialog,'Compare windows',verify,'primary')
    const result=el(dialog,'div','',{tabindex:'-1',role:'status'})
    const life=new AbortController()
    let valid=true,checked=false,stamp=0
    function reset(){
      checked=false
      if(valid)result.replaceChildren()
    }
    function expire(){
      valid=false
      compare.disabled=picks.disabled=true
      result.replaceChildren()
      el(result,'p','My Desk changed or could not be checked. Refresh the desk and reopen this comparison.')
    }
    picks.oninput=e=>{
      if(checks.some(c=>c.field===e.target))same.checked=false
      reset()
    }
    function refresh(now){
      for(const {t,note} of checks){
        const view=pickup(t,now)
        const label=['ready','later'].includes(view.state)?[view.place,view.date,view.hours].join(' · '):view.title
        if(note.textContent!==label)note.textContent=label
      }
      if(checked){
        const minute=Math.floor(now/60000)
        if(minute!==stamp){
          reset()
          el(result,'p','Time has moved on. Compare again for the remaining minutes.')
        }
      }
    }
    async function verify(){
      const chosen=checks.filter(c=>c.field.checked)
      const minutes=/^[1-9]\d{0,2}$/.test(duration.value)?Number(duration.value):0
      reset()
      const preview=sharedWindow(chosen.map(c=>c.t),minutes,same.checked)
      if(['choose','duration','location'].includes(preview.state)){
        el(result,'p',preview.text)
        result.focus()
        return
      }
      compare.disabled=picks.disabled=true
      const current=life.signal
      try{
        const currentItems=await check()
        if(!currentItems||!valid){expire();return}
        if(current.aborted||!dialog.open||document.hidden)return
        const now=Date.now()
        const view=sharedWindow(chosen.map(c=>currentItems[c.index]),minutes,same.checked,now)
        if(view.state==='overlap'){
          const ticket=el(result,'div','',{className:'visit-card'})
          el(ticket,'small',view.date+' · '+view.minutes+' whole minutes overlap')
          el(ticket,'strong',view.hours)
          el(ticket,'p','This fits your estimate. Recheck with each office before leaving. No appointment was made.')
          for(const [i,stop] of view.stops.entries()){
            const details=el(result,'div','',{className:'mc-stop-source'})
            el(details,'b',stop.place+' · '+chosen[i].t.text,{dir:'auto'})
            el(details,'p',stop.source)
            const list=el(details,'ul')
            for(const line of stop.documents)el(list,'li',line)
          }
        }else{
          el(result,'p',view.text)
          if(view.state==='check'){
            const {index,t}=chosen[view.index]
            actionButton(result,'Open '+t.text,()=>{target=index;dialog.close()})
          }
        }
        actionButton(result,'Back to brief',()=>dialog.close())
        stamp=Math.floor(now/60000)
        checked=true
        result.focus()
      }catch{expire()}
      finally{if(valid)compare.disabled=picks.disabled=false}
    }
    const {signal}=life
    window.addEventListener('storage',e=>{
      if(!e.key||e.key==='mudichachu:demo:tasks:v2'){expire();for(const c of checks)c.note.textContent=''}
    },{signal})
    window.addEventListener('session-ended',()=>dialog.close(),{signal})
    document.addEventListener('visibilitychange',()=>{
      if(document.hidden){same.checked=false;reset();if(picks.disabled)expire()}
      if(valid)refresh(Date.now())
    },{signal})
    refresh(Date.now())
    const timer=setInterval(()=>{if(valid)refresh(Date.now())},1000)
    dialog.onclose=()=>{
      clearInterval(timer)
      life.abort()
      dialog.remove()
      if(target!==null&&valid)show(target)
      else launch.focus({preventScroll:true})
    }
    dialog.showModal()
  }
}
