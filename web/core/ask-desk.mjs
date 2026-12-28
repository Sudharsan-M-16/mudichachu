import {actionButton,el} from './model.mjs'
import {deskAnswer} from './desk-answer.mjs'
import {listenHere} from './device-voice.mjs'
import {cancelReading,readOnDevice} from './spoken.mjs'
import {tripApplies} from './pickup.mjs'
import {explainMove} from './announcement-ui.mjs'

const prompts={
  VISIT:['Can I go today?','இன்று போகலாமா?','क्या मैं आज जा सकता हूँ?'],
  DOCUMENTS:['What do I bring?','என்ன கொண்டு வர வேண்டும்?','क्या ले जाना है?'],
  CHANGES:['What changed?','என்ன மாறியது?','क्या बदला?'],
  DATES:['When?','எப்போது?','कब?'],
  NEXT:['What next?','அடுத்தது என்ன?','आगे क्या?'],
}
const timeFields={
  en:['Total minutes I need','Include travel, the queue and collection. Only used for this check.','Check time'],
  ta:['மொத்தம் எத்தனை நிமிடம் தேவை?','பயணம், காத்திருப்பு, சான்றிதழ் பெறும் நேரம் அனைத்தையும் சேர்க்கவும். இந்தக் கணக்குக்கு மட்டும்.','நேரம் சரிபார்'],
  hi:['कुल कितने मिनट चाहिए?','सफ़र, कतार और प्रमाणपत्र लेने का समय जोड़ें। सिर्फ़ इस जाँच के लिए।','समय जाँचें'],
}
const languages=['en','ta','hi']
const speech={en:'en-IN',ta:'ta-IN',hi:'hi-IN'}
const expired='Your task may have changed. Refresh My Desk after closing this window.'
const instruction='Read and draft only. Nothing here sends a message.'

// Desk answers can re-read the task or open an existing review. Only that review can save.
export function askDesk(parent,t,options){
  const trigger=actionButton(parent,'Ask my desk',()=>openQuestion(trigger,t,options),'light ask-desk')
}
function openQuestion(trigger,t,{fresh,checkPickup,compareUpdate,edit,voice}){
  const dialog=el(document.body,'dialog','',{className:'mc-visit mc-pack mc-ask','aria-labelledby':'askTitle'})
  const header=el(dialog,'div','',{className:'visit-header'})
  el(header,'small','One task · Read only')
  actionButton(header,'Close',()=>dialog.close())
  const title=el(dialog,'h2','Ask my desk',{id:'askTitle',tabindex:-1})
  el(dialog,'p',t.text,{className:'bag-task',dir:'auto'})
  const controls=el(dialog,'div','',{className:'ask-controls'})
  const top=el(controls,'div','',{className:'ask-tools'})
  const language=el(top,'select','',{'aria-label':'Question language'})
  languages.forEach((key,i)=>el(language,'option',['English','தமிழ்','हिन्दी'][i],{value:key,lang:key}))
  const speak=actionButton(top,'Speak',record,'ask-mic')
  const quick=el(controls,'div','',{className:'ask-options'})
  const form=el(controls,'form')
  const input=el(form,'input','',{type:'text',placeholder:'Your question',maxlength:200,
    'aria-label':'Your question',autocomplete:'off',enterkeyhint:'go',dir:'auto'})
  el(form,'button','Ask',{type:'submit',className:'primary'})
  const timing=el(controls,'div','',{className:'ask-time',hidden:true})
  const minuteLabel=el(timing,'label','',{for:'tripMinutes'})
  const help=el(timing,'small','',{id:'tripHelp'})
  const calc=el(timing,'form')
  const minutes=el(calc,'input','',{type:'text',id:'tripMinutes',inputmode:'numeric',autocomplete:'off',
    'aria-describedby':'tripHelp',placeholder:'30',enterkeyhint:'go'})
  const compare=el(calc,'button','',{type:'submit',className:'primary'})
  const status=el(dialog,'small','',{role:'status'})
  const output=el(dialog,'div')
  const events=new AbortController()
  const {signal}=events
  const audio=new AbortController()
  let attempt=0,cancel,timer,stale=false,handedOff=false
  const active=()=>dialog.open&&trigger.isConnected&&!document.hidden&&!stale
  const info='Speak uses an installed pack. Check the words before asking.'
  function reset(keepMinutes=false){
    if(!keepMinutes){
      timing.hidden=true
      minutes.value=''
    }
    attempt++
    clearTimeout(timer)
    minutes.removeAttribute('aria-invalid')
    minutes.setAttribute('aria-describedby','tripHelp')
    cancelReading()
    output.replaceChildren()
    status.textContent=info
  }
  function stop(){
    cancel?.()
    cancel=null
    speak.textContent='Speak'
    speak.setAttribute('aria-pressed','false')
    language.disabled=input.disabled=false
    for(const b of controls.querySelectorAll('.ask-options button,form button'))b.disabled=false
  }
  function invalidate(){
    stop()
    reset()
    stale=true
    audio.abort()
    controls.hidden=true
    if(pilot)pilot.hidden=true
    status.textContent=expired
    title.focus()
  }
  function record(){
    if(cancel){stop();status.textContent='Stopped. You can type instead.';return}
    reset()
    const token=attempt
    status.textContent='Checking your installed speech packs…'
    for(const b of controls.querySelectorAll('.ask-options button,form button'))b.disabled=b!==speak
    language.disabled=input.disabled=true
    speak.textContent='Stop'
    speak.setAttribute('aria-pressed','true')
    cancel=listenHere(speech[language.value],{
      maxLength:input.maxLength,
      listening(){
        status.textContent='Listening on this device…'
        return active()&&token===attempt
      },
      finish(reason,words){
        if(!active()||token!==attempt)return
        stop()
        if(!words){
          status.textContent=reason==='pack'?'No installed speech pack for this language. Type or tap a question.':
            'Could not hear a short question. Type or tap one instead.'
          return
        }
        input.value=words
        status.textContent='Check the words, then press Ask.'
        input.focus()
      },
    })
  }
  function choices(){
    input.lang=language.value
    quick.replaceChildren()
    const keys=tripApplies(t)?['VISIT','DOCUMENTS','CHANGES']:['NEXT','DATES','DOCUMENTS']
    for(const key of keys){
      const text=prompts[key][languages.indexOf(language.value)]
      const button=actionButton(quick,text,()=>{input.value=text;ask()})
      button.lang=language.value
    }
  }
  async function current(token){
    try{
      const task=await fresh()
      if(!active()||token!==attempt)return
      if(task)return task
    }catch{if(!active()||token!==attempt)return}
    invalidate()
  }
  async function ask(duration){
    if(!active()||cancel)return
    reset(duration!==undefined)
    const token=attempt
    const q=input.value.trim()
    if(!q){status.textContent='Type or tap a question.';input.focus();return}
    status.textContent='Checking the latest saved task…'
    const task=await current(token)
    if(!task)return
    const languageCode=/[\u0b80-\u0bff]/u.test(q)?'ta':/[\u0900-\u097f]/u.test(q)?'hi':language.value
    if(languageCode!==language.value){
      language.value=languageCode
      choices()
    }
    const checkedAt=Date.now()
    const answer=deskAnswer(task,q,checkedAt,languageCode,duration)
    timing.hidden=!answer.estimate
    if(timing.hidden)minutes.value=''
    else{
      timing.lang=answer.lang
      const [label,hint,action]=timeFields[answer.lang]
      minuteLabel.textContent=label
      help.textContent=hint
      compare.textContent=action
      if(answer.state==='estimate'&&duration!==undefined)minutes.setAttribute('aria-invalid','true')
    }
    status.textContent=''
    const box=el(output,'section','',{className:'ask-answer',tabindex:-1,'aria-labelledby':'askResult'})
    box.dataset.state=answer.state
    el(box,'h3',answer.title,{id:'askResult',lang:answer.lang})
    if(answer.estimate){
      const [slot,...summary]=answer.detail.split('\n')
      el(box,'small',slot,{lang:'en'})
      el(box,'p',summary.join('\n'),{lang:answer.lang,dir:'auto',id:'tripResult'})
      minutes.setAttribute('aria-describedby','tripHelp tripResult')
    }else{
      const detail=el(box,'p','',{dir:'auto'})
      // The explanation can change language while the original stays English.
      for(const [i,line] of answer.detail.split('\n').entries()){
        if(i)detail.append('\n')
        const lang=/[\u0b80-\u0bff]/u.test(line)?'ta':/[\u0900-\u097f]/u.test(line)?'hi':'en'
        el(detail,'span',line,{lang})
      }
    }
    if(answer.state==='ready')el(box,'small','Based on saved hours and your packing check. Confirm the office is open.')
    if(answer.state==='conflict'&&answer.topic==='CHANGES')explainMove(box,task)
    const row=el(box,'div','',{className:'ask-tools'})
    if(answer.state==='clarify'){
      const label={en:'Edit my question',ta:'கேள்வியைத் திருத்தவும்',hi:'सवाल बदलें'}
      actionButton(row,label[answer.lang],()=>{
        reset()
        input.focus()
        input.scrollIntoView({block:'nearest'})
      }).lang=answer.lang
    }
    // A shortcut can only open an existing review. Re-read its version, just
    // as for a draft handoff. Never carry a choice or approval across dialogs.
    const conflict=answer.state==='conflict'
    const packing=['condition','missing','documents'].includes(answer.state)
    const review=conflict?compareUpdate:packing&&checkPickup
    const shortcut=review?actionButton(row,conflict?'Compare update':'Check pickup',async()=>{
      const latest=await current(token)
      if(!latest||!shortcut.isConnected)return
      const check=deskAnswer(latest,q,Date.now(),languageCode,duration)
      if(check.state!==answer.state)return invalidate()
      handedOff=true
      dialog.close()
      review()
    },'primary'):null

    if(answer.timePrompt)actionButton(row,answer.timePrompt,()=>{
      input.value=answer.timePrompt
      ask()
    }).lang=answer.lang
    if(answer.draft)actionButton(row,'Draft the question',e=>{
      shortcut?.remove()
      e.currentTarget.remove()
      const area=el(box,'div','',{className:'ask-draft'})
      const field=el(el(area,'label','Your draft'),'textarea','',{rows:3,maxlength:500,dir:'auto',autocomplete:'off'})
      field.value=answer.draft
      el(area,'small',instruction)
      if(edit)actionButton(area,'Edit in thread',async()=>{
        const text=field.value.trim()
        if(!text){field.focus();return}
        const updated=await current(token)
        if(!updated||text!==field.value.trim())return
        const check=deskAnswer(updated,q,Date.now(),languageCode,duration)
        if(check.draft!==answer.draft||check.state!==answer.state)return invalidate()
        handedOff=true
        dialog.close()
        edit(text)
      },'primary')
      field.focus()
    })
    readOnDevice(row,answer.speech,answer.lang,'Listen')
    if(answer.evidence.length){
      const evidence=el(box,'details','',{className:'bag-evidence'})
      el(evidence,'summary','Compare saved words')
      for(const line of answer.evidence)el(evidence,'blockquote',line,{dir:'auto'})
    }
    const focus=answer.state==='estimate'?minutes:box
    focus.focus({preventScroll:true})
    focus.scrollIntoView({block:'nearest'})
    // A snapshot must never remain a green light when the stated hour ends.
    if(['ready','margin','estimate'].includes(answer.state)){
      timer=setTimeout(()=>{
        if(token!==attempt||!active())return
        reset(answer.estimate)
        status.textContent=answer.estimate?'Time has moved on. Check time again.':'Time has moved on. Ask again before leaving.'
      },Math.min(45000,60000-(checkedAt%60000)))
    }
  }
  form.onsubmit=e=>{e.preventDefault();ask()}
  input.oninput=()=>reset()
  minutes.oninput=()=>{reset(true);status.textContent=''}
  calc.onsubmit=e=>{
    e.preventDefault()
    if(!timing.hidden)ask(minutes.value)
  }
  language.onchange=()=>{reset();input.value='';choices()}
  const hide=()=>{if(dialog.open)dialog.close()}
  for(const name of ['session-ended','hashchange','pagehide'])window.addEventListener(name,hide,{signal})
  document.addEventListener('visibilitychange',()=>{if(document.hidden)hide()},{signal})
  window.addEventListener('storage',e=>{if(!e.key||e.key==='mudichachu:demo:tasks:v2')invalidate()},{signal})
  dialog.onclose=()=>{
    events.abort()
    audio.abort()
    stop()
    reset()
    dialog.remove()
    // Native close may already have restored focus or the user may have moved on.
    if(!handedOff&&trigger.isConnected&&document.activeElement===document.body)trigger.focus({preventScroll:true})
  }
  choices()
  stop()
  reset()
  const pilot=voice?el(dialog,'div'):null
  voice?.(pilot,{signal:audio.signal,active,fresh,lock(value){
    if(!active()||cancel)return false
    if(value){reset();status.textContent=''}
    controls.inert=value
    return true
  },review(text,key){
    if(!active()||cancel)return
    reset()
    input.value=text
    status.textContent='Review the transcript. Edit it or choose a question.'
    if(Object.hasOwn(prompts,key)){
      const suggestion=prompts[key][languages.indexOf(language.value)]
      const area=el(output,'div','',{className:'ask-route'})
      el(area,'small','Sarvam Voice Agent suggestion')
      actionButton(area,suggestion,()=>{input.value=suggestion;reset();input.focus()})
    }
    input.focus()
  }})
  dialog.showModal()
  title.focus({preventScroll:true})
}
