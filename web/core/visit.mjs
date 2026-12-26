// A private, offline aid at the counter. No storage or network access.
import {readOnDevice,cancelReading} from './spoken.mjs'
import {actionButton,el,downloadText} from './model.mjs'
import {checklist,cardWords,counterLanguages,localizedFacts,wordHints,earlierSource} from './next.mjs'
import {sourceLabel} from './thread.mjs'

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
  function update(){
    cancelReading()
    counterLanguage(select.value)
    card.replaceChildren()
    const words=cardWords(language)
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
