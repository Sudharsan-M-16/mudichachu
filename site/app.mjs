import {cases,stages,start,step,facts,draft,message,tamil,conflicts,restore,reminder} from './core/demo-story.mjs'
import {youtubeURL} from './config.mjs'
import {roleOf} from './core/thread.mjs'
import {el} from './core/model.mjs'
import {createRuntime} from './core/runtime.mjs'
import {mountUnifiedDesk,postmark,renderCapabilities,renderNoticeAnalysis} from './core/desk-ui.mjs'
import {noticeBuilder} from './core/staff-ui.mjs'
import {samplePickup} from './core/pickup.mjs'
import {mountStudy} from './search-study.mjs'
import {matches as localMatches} from './core/source-find.mjs'
import {voice,editorReady} from './capture.mjs'
const $=id=>document.getElementById(id)
function menu(open){
 $('nav').hidden=!open
 $('menu').setAttribute('aria-expanded',open)
}
$('menu').onclick=()=>menu($('nav').hidden)
$('nav').onclick=()=>menu(false)
document.addEventListener('click',e=>{
 if(!e.target.closest('#nav,#menu'))menu(false)
})
document.addEventListener('focusin',e=>{
 if(!e.target.closest('#nav,#menu'))menu(false)
})
document.addEventListener('keydown',e=>{
 if(e.key==='Escape'&&!$('nav').hidden){menu(false);$('menu').focus()}
})
const frames=[
 [$('snippet').innerHTML,$('quote').textContent,'Illustrated request'],
 ['<strong>Check the source</strong><div>Requested · 18 March 2032</div><div>Deadline · 15 or 12 April?</div><div class="tick">Compare before drafting</div>','Two details to confirm','Evidence'],
 ['<strong>In your words</strong><span lang="ta">சான்றிதழ் என்ன ஆச்சுன்னு மட்டும் கேக்குறீங்க.</span>','Tamil explanation · text only','Sample meaning'],
 ['<strong>Ready for review</strong>Could you please let me know the status of my request?','You decide when to approve','Email preview']
]
let frame=0
$('next').onclick=()=>{
 frame=(frame+1)%frames.length
 const [html,quote,title]=frames[frame]
 $('next').closest('.art').dataset.frame=String(frame)
 $('snippet').innerHTML=html
 $('quote').textContent=quote
 $('frame').textContent='0'+(frame+1)+' / 04 · '+title
}
let swapped=false
function compare(){
 const list=facts(start('certificate'))
 const values=list.map(x=>x[1])
 if(swapped)values.reverse()
 const errors=conflicts(values)
 $('mistake').innerHTML=list.map(([role],i)=>'<p>'+role+' · <strong>'+values[i]+'</strong></p>').join('')+
 (errors.length?'<div class="error"><b>Two conflicts</b><br>'+errors.join('<br>')+'</div>':'<p>✓ Both roles match the source.</p>')
 $('swap').textContent=swapped?'Restore correct dates':'Introduce a mistake'
}
$('swap').onclick=()=>{swapped=!swapped;compare()}
compare()
const key='mudichachu:desk:v1'
const ids=Object.keys(cases)
let active=ids[0],tasks=ids.map(start)
function say(note){$('status').textContent=note}
function load(data){
 const recovered=restore(data)
 tasks=ids.map(id=>recovered.find(t=>t.id===id)||start(id))
}
try{load(localStorage.getItem(key)||'[]')}catch{say('Saved history unavailable. Showing fresh examples.')}
function persist(){
 try{localStorage.setItem(key,JSON.stringify(tasks))}
 catch{say('Storage unavailable. Export your progress before leaving.')}
}
function today(){return new Date().toLocaleDateString('sv-SE')}
function list(){
 const filter=$('filter').value
 const results=tasks.filter(t=>{
 const open=!['cancelled','completed'].includes(t.stage)
 return cases[t.id].title.toLowerCase().includes($('search').value.trim().toLowerCase())&&
 (filter==='Archived'?t.archived:!t.archived&&({'All tasks':true,Open:open,Priority:t.priority&&open,Waiting:t.stage==='waiting',Completed:t.stage==='completed'})[filter])
 }).sort((a,b)=>Number(b.priority)-Number(a.priority))
 $('tasks').innerHTML=results.map(t=>`<button data-id="${t.id}" aria-current="${active===t.id}">${t.priority?'★ ':''}${cases[t.id].title}<small>${stages[t.stage]}${t.due?' · '+(today()>t.due?'Overdue ': '')+t.due:''}</small></button>`).join('')||'<p>No matching samples.</p>'
}
$('filter').onchange=$('search').oninput=list
$('tasks').onclick=e=>{
 const b=e.target.closest('button')
 if(b){active=b.dataset.id;render()}
}
const btn=(op,label,light=false)=>`<button data-op="${op}" class="${light?'light':''}">${label}</button>`
const row=(...items)=>'<div class="actions">'+items.join('')+'</div>'
const info=(name,val,quote)=>`<div class="fact">${name}<strong>${val}</strong><small>Source · “${quote}”</small></div>`
// Templates interpolate only constants, validated ISO dates and replayed enum values.
function content(t){
 const c=cases[t.id],d=draft(t)
 const correction=t.id==='certificate'&&t.day===9&&t.variant==='initial'?btn('correct','Correct deadline',true):''
 const schedule=`<details><summary>Schedule a follow-up</summary><label>Check for a reply on<input type="date" id="date" min="1000-01-01" max="9999-12-31" value="${t.due}"></label>${row(btn('schedule','Save date'),t.due?btn('calendar','Download .ics',true)+btn('due:','Remove date',true):'')}<p>Import the file into your calendar. Changes here won’t update an imported event.</p></details>`
 const nudge=t.variant==='initial'?btn('nudge','Draft a follow-up',true):''
 const mail=`<div class="mail"><b>${d.subject}</b><p>${d.greeting}</p>${d.intro}${d.lines.map(f=>'<details><summary>'+f[3]+'</summary>'+f[0]+' · “'+f[2]+'”</details>').join('')}<p>${d.ask}</p>Thank you.</div>`
 switch(t.stage){
 case 'captured':return `<p>${c.category} · Sample transcript · No microphone</p><blockquote>“${c.request}”</blockquote><p>${c.intent}</p>${row(btn('inspect',t.id==='notice'?'Compare with notice →':'Check details →'))}`
 case 'conflict':return `
 <p class="date-gap"><strong>Three days apart.</strong> Whichever deadline you choose, the certificate request stays on <strong>18 March 2032</strong>.</p>
 <div class="date-sources">
   <section><h3>You said</h3><strong><span>15</span> April 2032</strong>
     <q>Internship application deadline April 15, 2032.</q>
     ${btn('mine','Use 15 April',true)}</section>
   <section><h3>Notice</h3><strong><span>12</span> April 2032</strong>
     <q>Internship deadline: April 12, 2032</q>
     ${btn('notice','Use 12 April',true)}</section>
 </div>
 <details><summary>Read the full request</summary><p>${c.request}</p></details>`
 case 'facts':return '<p>To '+c.recipient+' · '+c.intent+'</p><details><summary>Original request</summary>'+c.request+'</details>'+facts(t).map(f=>info(...f)).join('')+row(btn('confirm','Confirm & draft →'))
 case 'review':return '<p>Check the wording yourself. Expand any highlighted sentence to see its source.</p>'+mail+(t.variant==='response'?'':'<details><summary>Explain in Tamil</summary><p lang="ta">'+tamil(t)+'</p></details>')+row(correction,btn('approve','Approve this wording ✓'))
 case 'preview':return '<p>Sample correction · “Deadline April 12-ku maathunga.”</p>'+info('Internship deadline','9 April 2032 → 12 April 2032','April 12')+'<p>Keep the confirmed year. The request stays on 18 March 2032. Review again before copying.</p>'+row(btn('apply','Confirm change'),btn('back','Keep original',true))
 case 'approved':return '<p>Approved · No message sent</p>'+mail+row(btn('track','Save to My Desk →'),btn('copy','Copy approved email',true),correction,btn('wait','Simulate sending →',true))+'<details><summary>Preview Gmail or WhatsApp handoff</summary>Gmail uses the subject and body above. WhatsApp would open with this text. No external app opens here.<textarea readonly rows="7" aria-label="Approved message">'+message(t)+'</textarea></details>'+schedule+row(nudge)
 case 'waiting':return '<p>Simulated handoff to '+c.recipient+'. Waiting for a response.</p>'+row(btn('reply','Load sample reply →'),nudge)+schedule
 case 'reply':return '<blockquote>'+c.reply+'</blockquote><p lang="ta">'+c.translation+'</p><p>Next step · '+c.check+'</p>'+row(btn('check',t.checked?'✓ Undo checklist item':'Mark step done',true),t.checked?btn('complete','Complete task'):'',t.variant!=='response'?btn('respond','Draft a response',true):'')
 case 'completed':return '<div class="finished"></div>'
 case 'cancelled':return '<p>This example is cancelled. Reset it to begin again.</p>'
 }
}
function render(focus=true,imprint=false){
 list()
 const t=tasks.find(x=>x.id===active)
 const savedStage=tasks.find(sample=>sample.id==='notice').stage
 $('deadlineAction').textContent=['captured','conflict'].includes(savedStage)?'Compare the dates':'Return to the example'
 const ended=['completed','cancelled'].includes(t.stage)
 const title=t.stage==='conflict'?'Which internship deadline belongs in the email?':cases[active].title
 $('panel').dataset.stage=t.stage
 $('panel').innerHTML=`<div class="toolbar">Offline example · Fictional data <span>${stages[t.stage]}</span></div>
 <h2 id="current" tabindex="-1">${title}</h2>
 ${content(t)}
 <div class="actions secondary">${ended?btn('archive',t.archived?'Unarchive':'Archive',true):btn('priority',t.priority?'Remove priority':'Set priority',true)+btn('cancel','Cancel task',true)}${btn('reset','Reset example',true)}</div>
 <details><summary>Task history · ${t.history.length}</summary>${cases[t.id].request}<ol>${t.history.map(op=>'<li>'+op.replace('due:','Reminder · ')+'</li>').join('')}</ol></details>`
 if(t.stage==='completed'){
   const mark=postmark($('panel').querySelector('.finished'),'You finished this fictional example.')
   if(cases[active].category==='Student')mark.classList.add('mc-campus')
   if(imprint)mark.setAttribute('data-imprint','')
 }
 if(focus){say('');$('current').focus({preventScroll:true});$('panel').scrollIntoView({block:'nearest'})}
}
render(false)
function download(text,name,type){
 const a=document.createElement('a')
 a.href=URL.createObjectURL(new Blob([text],{type}))
 a.download=name
 a.click()
 setTimeout(()=>URL.revokeObjectURL(a.href),3000)
}
$('panel').onclick=async e=>{
 let op=e.target.closest('button')?.dataset.op
 if(!op)return
 const i=ids.indexOf(active),t=tasks[i]
 if(op==='track'){
   showView('experience')
   const saved=await workspace.snapshot(t)
   if(!saved){
     showView('examples')
     say($('taskStatus').textContent || 'Check My Desk.')
   }else history.replaceState(null,'','#experience')
   return
 }
 if(op==='copy'){
   try{await navigator.clipboard.writeText(message(t));say('Approved email copied.')}
   catch{say('Clipboard unavailable. Select the text in the handoff preview.')}
   return
 }
 if(op==='calendar'){download(reminder(t.due),'follow-up.ics','text/calendar');return}
 if(op==='schedule'){
   if(!$('date').value||!$('date').checkValidity()){say('Choose a valid reminder date.');$('date').focus();return}
   op='due:'+$('date').value
 }
 try{tasks[i]=op==='reset'?start(active):step(t,op)}
 catch{say('Action unavailable. Reset the example to start again.');return}
 render(true,op==='complete');persist()
}
$('export').onclick=()=>download(JSON.stringify(tasks),'mudichachu.json','application/json')
$('import').onchange=async e=>{
 const file=e.target.files[0]
 if(!file)return
 try{
   if(file.size>24000)throw Error()
   load(await file.text());render();say('History restored.');persist()
 }catch{say('Invalid sample history. Existing tasks unchanged.')}
 e.target.value=''
}
$('erase').onclick=()=>{
 tasks=ids.map(start);active=ids[0];$('filter').selectedIndex=0;$('search').value=''
 render()
 try{localStorage.removeItem(key);say('All sample history cleared.')}catch{say('Clear site storage in browser settings.')}
}
function videoID(value){
 if(!value)return ''
 let link
 try{link=new URL(value)}catch{return ''}
 if(link.protocol!=='https:'||link.username||link.password||link.port)return ''
 const id=link.hostname==='youtu.be'?link.pathname.slice(1):
   ['www.youtube.com','youtube.com'].includes(link.hostname)&&link.pathname==='/watch'?link.searchParams.get('v'):''
 return /^[a-zA-Z0-9_-]{11}$/.test(id)?id:''
}

function mountFilm(id,pause){
 const play=el($('demo').querySelector('.tour-links'),'button','Watch on YouTube',{className:'light',type:'button'})
 play.onclick=()=>{
   pause()
   const panel=el(document.body,'dialog','',{className:'tour-film','aria-label':'Mudichachu narrated demonstration'})
   const close=el(panel,'button','Close video',{type:'button'})
   const dismiss=()=>panel.close()
   close.onclick=dismiss
   document.addEventListener('desk-navigation',dismiss)
   panel.onclose=()=>{
     document.removeEventListener('desk-navigation',dismiss)
     panel.remove()
   }
   el(panel,'a','Open on YouTube',{href:'https://youtu.be/'+id,target:'_blank',rel:'noopener noreferrer'})
   el(panel,'iframe','',{referrerpolicy:'strict-origin',title:'Mudichachu narrated demonstration',allowfullscreen:true,
     src:'https://www.youtube-nocookie.com/embed/'+id+'?cc_load_policy=1'})
   panel.showModal()
 }
}

function mountTour(){
 const request=[
   ['capture','A request in plain words','The student needs a certificate for an internship. They asked on 6 January and remember a 15 January deadline.'],
   ['conflict','Two dates, one choice','The notice says 12 January. The student must choose which date applies before drafting.'],
   ['review','Check the dates in context','The deadline is now 12 January. The request date stays separate. The student spots one more correction and changes it to 5 January.'],
   ['office','A copy for the right office','The north office receives the approved revision with 5 and 12 January. The student’s private work stays out of the inbox.'],
   ['takeaway','Two things to remember','The office asks for an original student ID at pickup. The student takes a checklist and a Tamil phrase to the counter.'],
   ['complete','Collected and closed','The office has resolved the request. The student checks off both steps and marks the task complete.']
 ]
 const update=[
   ['packed','Ready for Window 3','The student packed an original ID and checked the hours for 7 January.'],
   ['clip','A new office video','Staff play the clip locally, type the English transcript and check it. Only the reviewed text goes to the student.'],
   ['hold','Two windows for one certificate','The message says Window 5. The old check says Window 3. The desk pauses the pickup until the student compares them.'],
   ['ask','“Can I go today?”','The student taps a Tamil question. A saved Tamil prompt says to check the change with the office. The student can edit a question before sharing.'],
   ['compare','Check what still applies','After checking with the office separately, the student confirms the change, keeps the date and hours and checks their bag again.'],
   ['collected','Two steps done','The office finished its part earlier. The student collected the certificate at Window 5 and closed the task.']
 ]
 let steps=request
 const link=$('video').querySelector('a')
 const shot=link.querySelector('img')
 let index=0,timer
 const progress=$('tourProgress')
 const duration=4200
 function pause(){
   clearInterval(timer)
   timer=undefined
   progress.value=0
   $('tourPlay').textContent='Play screen tour'
 }
 function show(next){
   index=(next+steps.length)%steps.length
   const [asset,title,copy]=steps[index]
   link.href=shot.src='screens/'+asset+(steps===request?'.png':'.webp')
   shot.alt='Enlarge screen · '+title
   const heading=document.createElement('strong')
   heading.textContent=(index+1)+' / '+steps.length+'   ·   '+title
   $('tourDescription').replaceChildren(heading,document.createTextNode(copy))
 }
 $('tour').hidden=false
 $('tourPrev').onclick=()=>{pause();show(index-1)}
 $('tourNext').onclick=()=>{pause();show(index+1)}
 $('tourPlay').onclick=()=>{
   if(timer)return pause()
   if(index===steps.length-1)show(0)
   $('tourPlay').textContent='Pause tour'
   let started=performance.now()
   timer=setInterval(()=>{
     const elapsed=performance.now()-started
     progress.value=Math.min(100,100*elapsed/duration)
     if(elapsed<duration)return
     started=performance.now()
     progress.value=0
     show(index+1)
     if(index===steps.length-1)pause()
   },80)
 }
 // Keep the visitor's draft, place in the tour and keyboard focus when
 // they inspect a screenshot. The link still opens the image without JS.
 link.setAttribute('aria-haspopup','dialog')
 link.addEventListener('click',event=>{
   pause()
   if(event.ctrlKey||event.metaKey||event.altKey||event.shiftKey||event.button!==0)return
   event.preventDefault()
   const viewer=el(document.body,'dialog','',{className:'screen-viewer','aria-label':'Screen tour'})
   const top=el(viewer,'div')
   const zoom=el(top,'button','Zoom in',{type:'button',className:'light','aria-pressed':'false'})
   const close=el(top,'button','Close',{type:'button'})
   const area=el(viewer,'div','',{className:'screen-area',role:'group','aria-label':'Screen image'})
   const image=el(area,'img')
   const bottom=el(viewer,'div')
   const back=el(bottom,'button','←',{className:'light','aria-label':'Previous screen'})
   const name=el(bottom,'strong','',{role:'status'})
   const next=el(bottom,'button','→',{className:'light','aria-label':'Next screen'})
   const dismiss=()=>viewer.close()
   const resize=expanded=>{
     area.classList.toggle('expanded',expanded)
     area.tabIndex=expanded?0:-1
     zoom.textContent=expanded?'Fit screen':'Zoom in'
     zoom.setAttribute('aria-pressed',String(expanded))
     if(expanded){
       area.focus()
       area.scrollTo(Math.max(0,(area.scrollWidth-area.clientWidth)/2),0)
     }else area.scrollTo(0,0)
   }
   const display=offset=>{
     if(offset)show(index+offset)
     image.src=shot.src
     image.alt=steps[index][2]
     name.textContent=(index+1)+' / '+steps.length+' · '+steps[index][1]
     resize(false)
   }
   zoom.onclick=()=>resize(!area.classList.contains('expanded'))
   image.onclick=zoom.onclick
   back.onclick=()=>display(-1)
   next.onclick=()=>display(1)
   close.onclick=dismiss
   viewer.onkeydown=e=>{
     if(e.altKey||e.ctrlKey||e.metaKey||e.shiftKey||area.classList.contains('expanded'))return
     if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
       e.preventDefault()
       display(e.key==='ArrowRight'?1:-1)
     }
   }
   document.addEventListener('desk-navigation',dismiss)
   viewer.onclose=()=>{
     document.removeEventListener('desk-navigation',dismiss)
     viewer.remove()
     if(link.getClientRects().length)link.focus({preventScroll:true})
   }
   display(0)
   viewer.showModal()
   close.focus()
 })
 document.addEventListener('desk-navigation',()=>{
   pause()
   const pickup=location.hash==='#window-tour'
   if(!pickup&&location.hash!=='#demo')return
   const next=pickup?update:request
   if(steps===next)return
   steps=next
   for(const choice of document.querySelectorAll('.story-switch a')){
     if(choice.hash===location.hash)choice.setAttribute('aria-current','page')
     else choice.removeAttribute('aria-current')
   }
   $('tourTitle').replaceChildren(pickup?'Window 3 or ':'From request to ')
   el($('tourTitle'),'em',pickup?'Window 5?':'collection.')
   $('tryStory').href=pickup?'#pickup':'#examples'
   $('tryStory').textContent=pickup?'Try the pickup →':'Try the story →'
   show(0)
 })
 document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()})
 window.addEventListener('pagehide',pause)
 const film=videoID(youtubeURL)
 if(film)mountFilm(film,pause)
 show(0)
}

mountTour()

$('plan').onclick=()=>{
 const planned=tasks.filter(t=>['certificate','expense'].includes(t.id)&&!['completed','cancelled'].includes(t.stage))
 if(!planned.length){say('Both examples are closed. Reset an example to use it again.');return}
 try{tasks=tasks.map(t=>planned.includes(t)&&!t.priority?step(t,'priority'):t)}
 catch{say('Reset these examples before starting again.');return}
 active=planned[0].id
 $('search').value=''
 $('filter').value='Priority'
 render();persist()
}
// Mount canonical shared modules in Demo mode (zero backend or network calls).
const demoRuntime=createRuntime({mode:'demo'})
demoRuntime.capabilities().then(data=>renderCapabilities($('sharedCaps'),data))
$('siteNoticeText').oninput=()=>$('siteNoticeOut').replaceChildren()
$('siteNoticeBtn').onclick=async()=>{
 renderNoticeAnalysis($('siteNoticeOut'),await demoRuntime.analyzeNotice($('siteNoticeText').value),workspace)
}

function updateTaskCount(){
 const desk=$('taskDesk')
 $('taskCount').hidden=!desk.hasAttribute('data-has-tasks')||
   desk.hasAttribute('data-office')||location.hash==='#staff'
}

// Keep the illustrated home independent of storage. My tasks and ongoing work
// open on the list. Reuse the same editor so an unfinished note survives.
let welcome=!location.hash||location.hash==='#top'
function placeEntry(){
 const desk=$('taskDesk'), entry=$('deskEntry')
 const review=desk.hasAttribute('data-review')
 const compact=desk.hasAttribute('data-has-tasks')&&(!welcome||review)
 desk.toggleAttribute('data-compact',compact)
 $('viewTitle').hidden=!compact&&!review&&location.hash!=='#pickup'
 // Reparenting a focused textarea dismisses the phone keyboard on a slow load.
 if(desk.hasAttribute('aria-busy') && (entry.contains(document.activeElement) || $('capture').value || $('voiceNote').open))return
 if(compact||review){
   if(entry.previousElementSibling!==$('deskTasks'))$('deskTasks').after(entry)
 }else if(entry.nextElementSibling!==$('resume'))$('resume').before(entry)
}
function arrangeDesk({home,view,count,reviewing}){
 const hasTasks=count>0
 $('taskCount').textContent=count
 const desk=$('taskDesk')
 desk.toggleAttribute('data-office',view==='Office Desk')
 desk.toggleAttribute('data-has-tasks',hasTasks)
 updateTaskCount()
 $('viewTitle').hidden=false
 $('backToTasks').hidden=home
 $('viewTitle').textContent=home&&reviewing?'Review':view
 if(!home || reviewing){
   welcome=false
   if(['#pickup','#noticeTools'].includes(location.hash))history.replaceState(null,'','#experience')
   $('pickup').hidden=true
   $('noticeTools').hidden=true
 }
 $('resume').hidden=!home||!hasTasks||reviewing
 if(!hasTasks)$('filters').setAttribute('aria-expanded','false')
 desk.toggleAttribute('data-review',reviewing&&home)
 if(home)placeEntry()
}
const workspace=mountUnifiedDesk({runtime:demoRuntime,onLayout:arrangeDesk})
workspace.ready.finally(()=>{
 const earlyFocused=document.activeElement===$('earlyDraft')
 $('starting').remove()
 editorReady()
 if(earlyFocused)$('taskDraft').focus()
 for(const node of document.querySelectorAll('[data-on-load]')){
   node.inert=false
   node.removeAttribute('data-on-load')
 }
 $('taskDesk').removeAttribute('aria-busy')
})
$('filters').onclick=()=>{
 const toggle=$('filters')
 const expanded=toggle.getAttribute('aria-expanded')==='true'
 toggle.setAttribute('aria-expanded',String(!expanded))
 if(!expanded)$('taskSearch').focus()
}
function prepareEditor(){
 if(location.hash!=='#top')history.pushState(null,'','#top')
 openLocation()
}
$('newTask').onclick=()=>{
 prepareEditor()
 $('capture').focus()
}
$('newVoice').onclick=()=>{
 prepareEditor()
 $('voiceNote').open=true
 $('voiceNote').querySelector('summary').focus()
 $('voiceNote').scrollIntoView({block:'center'})
}
mountStudy($('paperwork'),el,localMatches)
const staffCheck=noticeBuilder($('staff'),true)
let pickupText
// A sample may be read while drafting. Starting it cannot replace pending work.
function pendingWork(){
 if($('taskDesk').hasAttribute('data-review'))return 'review'
 if($('deskTasks').querySelector('.mc-compose:not([hidden])'))return 'draft'
 return ''
}
function refreshPickup(){
 const pending=pendingWork()
 $('pickupTry').firstElementChild.textContent=pending?'Return to my '+pending:'Check what to bring'
 pickupText=samplePickup()
 $('pickupSource').replaceChildren()
 for(const line of pickupText.split('\n'))el($('pickupSource'),'p',line)
}
refreshPickup()
$('pickupTry').onclick=()=>{
 if(pendingWork()){
   history.replaceState(null,'','#experience')
   showView('experience')
   const target=$('proposal').querySelector('h2,button') || $('deskTasks').querySelector('.mc-compose:not([hidden]) input')
   target?.focus()
   return
 }
 if(pickupText!==samplePickup()){
   refreshPickup()
   $('taskStatus').textContent='The sample hours changed. Check the updated date and try again.'
   $('pickup').focus()
   return
 }
 workspace.pickupExample(pickupText)
}
// Keep the original beside the same fictional translation used in the guided example.
$('letterReading').querySelector('p[lang=en]').textContent=cases.certificate.reply
$('letterReading').querySelector('p[lang=ta]').textContent=cases.certificate.translation
function syncEditor(){
 if($('capture').value.trim())$('emptyTip').hidden=true
 $('taskLines').hidden=!$('capture').value.trim().includes('\n')
}
$('useSuggestion').onclick=()=>{
 const input=$('capture')
 if(!input.value.trim())input.value='I asked for my bonafide last week. Still no reply.'
 input.focus()
 syncEditor()
}
$('capture').addEventListener('input',syncEditor)
syncEditor()
const firstHint=$('captureHint').textContent
$('capture').addEventListener('input',()=>{
 if($('captureHint').textContent!==firstHint)$('captureHint').textContent=firstHint
})
const entry=$('deskEntry')
new MutationObserver(()=>{
 if(entry.hidden)voice.clear()
}).observe(entry,{attributes:true,attributeFilter:['hidden']})
$('taskDesk').addEventListener('saved-capture',()=>{
 welcome=false
 if(!entry.hidden)placeEntry()
 voice.clear()
 syncEditor()
})
function showExample(id,compareDates=false){
 active=id
 const i=ids.indexOf(id)
 // An inbound link can only open a comparison. A visitor must choose a date.
 let feedback=''
 if(compareDates && tasks[i].stage==='captured'){
   try{tasks[i]=step(tasks[i],'inspect')}
   catch{feedback='This example has reached its history limit. Reset the example to compare again.'}
 }
 $('filter').value=tasks[i].archived?'Archived':'All tasks'
 $('search').value=''
 render(false)
 say(feedback)
 $('current').focus({preventScroll:true})
 $('panel').scrollIntoView({block:'start'})
}
for(const button of document.querySelectorAll('[data-sample]')){
 button.onclick=()=>{
   const hash=button.dataset.sample==='leave'?'leave':'examples'
   if(location.hash!=='#'+hash)history.pushState(null,'','#'+hash)
   showView('examples')
   showExample(button.dataset.sample)
 }
}
const why={
  document:['Your step','Prepare the form and check the signature before sending it.'],
  condition:['Only if dates change','If the dates stay the same, there’s no change to report.'],
  promise:['Their commitment','6 May is their reply date. It says nothing about whether your leave is approved.'],
}
for(const [index,source] of cases.leave.reply.split('\n').entries()){
  const part=el($('replyParts'),'details','',{open:index===0})
  const [label,detail]=why[roleOf(source)]
  const toggle=el(part,'summary')
  el(toggle,'span',source)
  const answer=el(part,'div')
  el(answer,'strong',label)
  el(answer,'p',detail)
}
// A tool is a focused view, never another landing page or a new workspace.
const sections=[...$('more').querySelectorAll(':scope > section')]
function showView(id){
 const tool=sections.find(s=>s.id===id)
 welcome=(!id||id==='top')&&!pendingWork()
 updateTaskCount()
 $('pickup').hidden=id!=='pickup'
 if(id==='pickup'){
   $('viewTitle').textContent='Certificate pickup'
   $('viewTitle').hidden=false
 }else if($('taskDesk').hasAttribute('data-review')){
   $('viewTitle').textContent='Review'
 }else if(!$('deskEntry').hidden){
   placeEntry()
   $('viewTitle').textContent='My tasks'
 }
 $('noticeTools').hidden=id!=='noticeTools'
 if(id==='pickup'||id==='noticeTools')voice.clear()
 document.title=(tool?.querySelector('h1')?.textContent || 'My Desk')+' · Mudichachu'
 if(tool)voice.clear()
 for(const section of sections)section.hidden=section!==tool
 $('more').hidden=!tool
 $('experience').hidden=!!tool
 return tool
}
function openLocation(){
 document.dispatchEvent(new Event('desk-navigation'))
 const id=location.hash.slice(1)
 const story=id==='deadlines'||id==='leave'
 if(['pickup','experience','top','noticeTools',''].includes(id)&&entry.hidden)workspace.selectView('My Desk')
 const tool=showView(story?'examples':id==='window-tour'?'demo':id)
 if(id==='staff')staffCheck.open=true
 if(id==='noticeTools')$('noticeTools').open=true
 if(id==='deadlines')return showExample('notice',true)
 if(id==='leave')return showExample('leave')
 if(id==='pickup')refreshPickup()
 const target=tool||(['top','','experience'].includes(id)?$('experience'):null)
   ||(['pickup','noticeTools'].includes(id)?$(id):null)
 if(!id&&$('taskDesk').hasAttribute('aria-busy'))return
 if(!target)return
 const focus=id==='noticeTools'?$('siteNoticeText'):target
 focus.focus({preventScroll:true})
 if(tool||target===$('experience'))window.scrollTo(0,0)
 else target.scrollIntoView({block:'start'})
}
for(const option of document.querySelectorAll('#nav [data-view]')){
 option.onclick=()=>{
   document.dispatchEvent(new Event('desk-navigation'))
   if(location.hash!=='#experience')history.pushState(null,'','#experience')
   showView('experience')
   workspace.selectView(option.dataset.view)
   $('experience').focus({preventScroll:true})
   window.scrollTo(0,0)
 }
}
window.addEventListener('hashchange',openLocation)
document.addEventListener('click',e=>{
 const link=e.target.closest('a[href^="#"]')
 if(link && !e.defaultPrevented && e.button===0 && !e.ctrlKey && !e.metaKey && !e.shiftKey && !e.altKey){
   e.preventDefault()
   if(link.hash!==location.hash)history.pushState(null,'',link.hash)
   openLocation()
   if(link.id==='myDesk' && $('taskCount').hidden && !$('taskDesk').hasAttribute('data-review')){
     if(!$('capture').value.trim())$('captureHint').textContent='No saved tasks yet. Type a request or use voice to start one.'
     $('capture').focus()
   }
 }
})
openLocation()
