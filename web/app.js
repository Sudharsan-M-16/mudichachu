import {accountEntry} from './accounts.js'
import {translation,noticeTools} from './assist.js'
import {mountTasks} from './tasks.js'
import {recorder} from './recorder.js'
import {compose,destination} from './core/handoff.mjs'
import {createRuntime,detectMode} from './core/runtime.mjs'
import {renderAdvisory,renderCapabilities,renderNoticeAnalysis,renderWorkflowCatalog} from './core/desk-ui.mjs'
const $=id=>document.getElementById(id)
const show=(id,on)=>$(id).hidden=!on
const say=text=>{
  if(text.startsWith('Copied')||text.startsWith('Clipboard'))$('copy').after($('status'))
  else $('desk').before($('status'))
  $('status').textContent=text
  $('status').classList.toggle('success',text.startsWith('Copied'))
}
const node=(name,text)=>Object.assign(document.createElement(name),{textContent:text})
let s,epoch=0,busy=false,spoken=false,controller,clearPage
function lock(value){
  busy=value
  $('status').classList.toggle('busy',value)
  $('desk').setAttribute('aria-busy',String(value))
  $('desk').inert=value
}
function clearAddressError(field){
  field.removeAttribute('aria-invalid')
  $(field.id+'Error').textContent=''
  $('delivery').textContent=''
}
function clearRecipients(){
  for(const field of [$('emailTo'),$('phoneTo')]){
    field.value=''
    clearAddressError(field)
  }
}
async function act(action,data={},next=render){
  if(busy && action!=='reset')return
  if(s?.mode==='offline' && $('audio').open)clearAudio()
  if(action==='reset')controller?.abort()
  controller=new AbortController()
  const ticket=++epoch
  lock(true)
  say(({prism:'Checking the draft against your confirmed details…',speak:'Preparing Tamil explanation…',listen:'Generating Tamil audio…',hear:'Checking audio and requesting transcription…',correct:spoken?'Checking the spoken correction…':'Checking the new value…',draft:'Drafting your email…',interpret:'Checking your request…'})[action]||'Working…')
  try{
    const headers={'X-Nonce':s.nonce}
    let body=data
    if(data instanceof FormData)data.append('revision',s.revision)
    else{
      headers['Content-Type']='application/json'
      body=JSON.stringify({...data,revision:s.revision})
    }
    const response=await fetch('/api/'+action,{method:'POST',headers,body,signal:controller.signal})
    const result=await response.json().catch(()=>{throw Error('Could not read the response. Reload to check your work.')})
    if(ticket!==epoch)return
    if(s.account && (response.status===401 || result.error?.code==='SESSION')){
      window.dispatchEvent(new Event('session-ended'))
      return
    }
    if(!response.ok && action==='correct' && spoken &&
       ['INCOMPLETE_CORRECTION','CORRECTION'].includes(result.error?.code)){
      lock(false)
      say('')
      spoken=false
      $('role').disabled=false
      $('role').selectedIndex=-1
      $('value').value=''
      $('value').placeholder='Choose a detail first'
      $('propose').textContent='Preview typed change'
      show('repairHint',true)
      $('repairHint').textContent=result.error.message
      $('role').focus()
      return
    }
    if(!response.ok&&s.approved&&(response.status===409||result.error?.code==='SESSION')){
      s.approved=false
      delete s.copy
      clearRecipients()
      $('fallback').value=''
      $('reviewed').checked=$('ack').checked=false
      for(const id of ['finish','copy','fallback','consent'])show(id,false)
      $('workspaceHeading').textContent='Draft needs review'
      document.title='Mudichachu · Draft needs review'
      throw Error('This draft is out of date. Reload to review the latest version before sharing.')
    }
    if(!response.ok)throw Error(result.error?.message||'Reload and try again.')
    if(action!=='reset' && (result.nonce!==s.nonce||result.revision<s.revision||
       (action==='nudge' && result.revision!==s.revision+1)||
       (action!=='nudge' && data.digest && (result.digest!==data.digest||result.revision!==s.revision))))throw Error('Version changed. Reload to review.')
    s=result
    // Keep the imported source available, but remove the earlier analysis
    // from the reading order while the user resolves the comparison.
    if(action==='attach'&&s.comparison)$('noticeLab').open=false
    say(s.caption?'':s.notice||'')
    lock(false)
    await next(ticket)
  }catch(e){
    if(ticket===epoch){
      say(e instanceof TypeError?'Connection interrupted. Reload to check your work.':e.message)
      $('status').scrollIntoView({block:'nearest'})
    }
  }
  finally{if(ticket===epoch)lock(false)}
}
const clearAudio=recorder($('audio'),data=>{
  const correction=s.stage==='review'
  data.append('purpose',correction?'correction':'source')
  act('hear',data,()=>{
    render()
    if(correction){
      spoken=true
      $('value').value=s.heard.text
      $('role').disabled=true
      $('value').focus()
      $('propose').textContent='Interpret voice correction'
    }else{
      $('source').value=s.heard.text
      highlightNumbers()
      $('source').focus()
      say('Check names, dates and amounts before continuing.')
    }
  })
},()=>s?.mode==='live')
function highlightNumbers(){
  const box=$('heardValues'), source=$('source')
  box.replaceChildren()
  show('heardValues',false)
  if(s.sources.at(-1)?.kind!=='transcript')return
  $('sourceLabel').textContent='Check your transcript'
  const matches=Array.from(source.value.matchAll(/(?:₹ *|INR +|Rs\.? +)?[0-9]+(?:[,.][0-9]+)*/gi))
  if(!matches.length)return
  box.append(node('small','Did you say these numbers? Select one to edit it in the transcript.'))
  for(const match of matches.slice(0,12)){
    const button=node('button',match[0])
    button.onclick=()=>{
      source.focus()
      source.setSelectionRange(match.index,match.index+match[0].length)
    }
    box.append(button)
  }
  show('heardValues',true)
}
$('source').oninput=highlightNumbers
function localSoundCheck(){
  return s.mode==='offline'&&location.protocol==='http:'&&['127.0.0.1','localhost','[::1]'].includes(location.hostname)
}
function render(){
  clearRecipients()
  show("desk",true)
  clearAudio()
  $('readback').querySelector('audio')?.pause()
  $('readback').replaceChildren()
  $('fallback').value=''
  spoken=false
  $('role').disabled=false
  $('value').value=''
  show('repairHint',false)
  $('propose').textContent='Preview change'
  const pending=s.stage==='pending'
  const ready=s.stage==='ready', final=s.stage==='review', confirmed=s.stage==='confirmed'
  const start=!pending&&!ready&&!final&&!confirmed
  document.querySelectorAll('nav span').forEach((n,i)=>{
    const active=i===(start?0:final?2:1)
    n.classList.toggle('active',active)
    if(active)n.setAttribute('aria-current','step')
    else n.removeAttribute('aria-current')
  })
  $('desk').classList.toggle('final',final)
  show('request',start)
  show('examples',s.mode==='offline'&&!s.linked)
  $('sourceLabel').textContent=s.linked?.first?'Request from My Desk':'Your request'
  show('guide',start)
  show('workspaceHeading',!start)
  const title=start?'Request desk':pending?'Confirm the correction':final?(s.approved?'Approved message':'Review your draft'):'Verify your details'
  $('workspaceHeading').textContent=title
  document.title='Mudichachu · '+title
  show('review',final)
  show('evidence',!start)
  if(s.stage==='clarify')$('sourceLabel').textContent='Add the answer to your request'
  highlightNumbers()
  $('question').textContent=s.stage==='unsupported'?'Use an office follow-up or a request to a professor. In offline mode, choose a fictional example.':s.question||''
  $('intent').textContent=(s.recipient||'')+' · '+s.workflow
  $('factsTitle').textContent=pending?'Review the change':ready?'Check the details':'Confirmed details'
  show('tip',ready)
  renderNoticeGate()
  show('comparison',ready&&!s.notice_review&&(!!s.comparison||s.items.some(i=>i.role==='application_deadline')))
  show('compareForm',!s.comparison)
  show('decision',!!s.comparison)
  show('useRequest',s.conflict)
  show('useNotice',s.conflict)
  $('compareForm').open=false
  $('sources').textContent=''
  if(s.comparison){
    const {request,notice}=s.comparison
    const amount=request.role==='amount'
    $('useRequest').textContent=amount?'Use my amount':'Use my date'
    $('useNotice').textContent=amount?'Use notice amount':'Use notice date'
    $('difference').textContent=amount?(s.conflict?'These amounts differ. Which applies to the claim?':s.decision==='match'?'Both amounts match.':s.decision==='notice'?'Using the notice amount.':'Using your amount.'):s.conflict?'These deadlines differ. Which should I use?':
      s.decision==='match'?'Both dates match.':s.decision==='notice'?'Using the notice date.':'Using your date.'
    for(const [name,value] of [['Your request',request.quote],['Notice',s.comparison.line||notice.quote]]){
      const line=node('div','')
      line.append(node('b',name),node('q',value))
      $('sources').append(line)
    }
    $('decision').toggleAttribute('data-conflict',Boolean(s.conflict))
  }
  $('items').replaceChildren()
  const corrected=s.items.some(i=>i.role&&s.sources.some(src=>src.id===i.source_id&&['spoken','manual','notice'].includes(src.kind)))
  const original=corrected?node('details',''):null
  if(original) original.append(node('summary','Original request · before correction'))
  for(const item of s.items){
    const row=node('label','')
    const box=Object.assign(document.createElement('input'),{type:'checkbox',checked:true,value:item.id,disabled:!ready})
    row.id='source-'+item.id
    if(ready){box.dataset.point=String(!item.role);row.append(box)}
    row.append(' '+(item.role?item.label+' · '+item.shown:item.text),node('small',(s.sources.find(src=>src.id===item.source_id)?.kind==='notice'?'Notice · ':'')+'“'+item.quote+'”'))
    if(original&&!item.role&&!ready){
      original.append(row)
    }else $('items').append(row)
  }
  if(original&&original.children.length>1) $('items').append(original)
  const recovery=confirmed&&s.draft_errors
  show('recovery',recovery)
  $('basicRequest').value=recovery?s.suggestion||'':''
  show('confirm',!final&&!pending&&!recovery)
  updateSelection()
  show('pending',pending)
  $('intent').textContent+=(pending?' · proposed change':ready?' · check before confirming':' · confirmed')
  if(pending){
    const c=s.pending
    $('change').replaceChildren(node('small',(c.spoken?'Spoken':'Typed')+' correction · '+c.old.label),
      node('del',c.old.shown),' → ',node('ins',c.new.shown),
      node('small','“'+c.new.quote+'”'+(c.retained?' · Keeps the previously confirmed year.':'')))
  }
  const facts=s.items.filter(i=>i.role)
  show('toRepair',final&&facts.length&&!s.issues.length)
  show('repair',final&&facts.length&&!s.issues.length)
  $('role').replaceChildren(...facts.map(i=>new Option(i.label,i.id)))
  updateValueHint()
  const deviceTest=localSoundCheck()&&start
  show('deviceSlot',deviceTest)
  show('audio',deviceTest||(s.mode==='live'&&(start||(final&&facts.length&&!s.issues.length))))
  $(deviceTest?'deviceSlot':final?'spoken':'voice').append($('audio'))
  $('summary').textContent=deviceTest?'Check microphone & playback · On this device':
    final?'Say a correction or upload WAV':'Speak or upload WAV'
  for(const id of ['language','file']){
    show(id,!deviceTest)
    document.querySelector('label[for="'+id+'"]').hidden=deviceTest
  }
  if(deviceTest)$('recordHelp').textContent='Say a fictional sentence for up to 20 seconds. Play it back here. No upload, transcription or saved recording. Closing this panel discards the clip.'
  $('confirm').textContent=confirmed?'Create draft':'Confirm & draft →'
  if(final){
    const blocked=s.issues.length>0||s.needs_request
    $('result').textContent=s.needs_request?'Edit the email to include your request before approval.':blocked?'Edit the email to restore these lines.\n'+s.issues.map(issue=>issue.replace('application_deadline','Internship deadline').replace('request_date','Certificate request date')).join('\n'):s.warning?'Check extra numbers, timing, claims or praise. Edit anything you didn’t say.':s.workflow==='general'||!s.items.some(i=>i.role)?'Review the details yourself':'Highlighted lines match your confirmed details. Check the rest yourself.'
    $('result').className=blocked?'error':s.warning||s.workflow==='general'?'alert':''
    $('paper').replaceChildren(node('b','Subject: '+s.subject+'\n\n'))
    for(const line of s.body.split('\n')){
      const el=node('div',line)
      const item=facts.find(i=>i.line===line)
      if(item){
        el.className='lock'
        const link=node('a',line)
        link.href='#source-'+item.id
        link.title='See source quote'
        el.replaceChildren(link)
      }
      $('paper').append(el)
    }
    $('composition').textContent=s.composition==='basic'?'Basic draft · built locally from your request':''
    show('listen',s.mode==='live'&&s.caption&&s.attempts<2&&!s.synthesized)
    show('readback',true)
    $('readback').tabIndex=-1
    show('result',true)
    show('speak',!blocked&&!s.warning&&!s.caption&&s.attempts<2)
    $('speak').textContent=s.attempts?'Retry Tamil explanation':'Explain in Tamil'
    if(s.caption){
      $('readback').append(node('small',s.notice),Object.assign(node('p',s.caption),{lang:'ta'}))
      if(s.audio)$('readback').append(Object.assign(node('audio',''),{controls:true,src:'data:audio/wav;base64,'+s.audio}))
    }
    show('editor',false)
    show('translationOut',true)
    show('advisoryOut',true)
    show('paper',true)
    show('edit',true)
    show('fallback',false)
    $('reviewed').checked=$('ack').checked=s.approved
    $('reviewed').disabled=$('ack').disabled=s.approved
    show('consent',!blocked)
    show('warning',s.warning)
    show('approve',!blocked&&!s.approved)
    show('advisoryBtn',!blocked&&runtimeMode!=='demo')
    $('advisoryBtn').disabled=false
    $('advisoryOut').replaceChildren()
    $('translationOut').replaceChildren()
    show('prismBtn',!blocked && !s.approved && !s.advisory && !!activeRuntime?.prism)
    if(s.advisory){
      show('advisoryBtn',false)
      renderAdvisory($('advisoryOut'),s.advisory)
    }
    if(!blocked)translation($('translationOut'),s.body,activeRuntime,'draft')
    show('finish',s.approved)
    show('copy',s.approved)
    const first=!!s.linked?.first
    const saved=!!s.linked?.saved && (first || s.linked.saved===s.digest)
    $('track').disabled=saved
    const student=s.account?.role==='student'
    $('track').textContent=saved?'Saved to My Desk':first?'Save approval to this task':s.linked?'Save response to this task':student?'Save to My Desk':'Save approved snapshot to My Desk'
    show('officeHint',student)
    if(student){
      $('officeHint').textContent=saved?'This copy is on My Desk. Check the task for its sharing status.':
        s.linked&&!first?'Save your response privately. You can review sharing options on the task.':
        'Approved. Save privately, then choose “Review office submission” to check what staff will see.'
    }
    show('nudge',!s.nudge&&!first)
    show('nudgeHelp',!s.nudge&&!first)
    $('delivery').textContent=''
    $('when').value=''
    $('finish').querySelector('details').open=false
    $('review').querySelector('h2').textContent=s.nudge?'Your follow-up':'Your email'
    if(s.nudge && s.mode==='offline')show('speak',false)
    if(s.caption)$('readback').querySelector('audio')?.setAttribute('aria-label','Tamil explanation')
    updateApproval()
  }
  const focus=$(start?'request':final?'review':'evidence')
  focus.tabIndex=-1
  focus.focus({preventScroll:true})
  const focusTop=focus.getBoundingClientRect().top
  if(focusTop<0||focusTop>innerHeight-44)focus.scrollIntoView({block:'start'})
  if(final&&s.approved){
    const save=s.account?.role==='student'&&!$('track').hidden&&!$('track').disabled
    $(save?'track':'copy').focus()
  }
  if(pending)$('accept').focus()
  if(s.question)$('source').focus()
  if(recovery)$('basicRequest').focus()
  if(final&&s.notice?.startsWith('Ambiguous')){
    $('role').selectedIndex=-1
    show('repairHint',true)
    $('repairHint').textContent='Choose the detail to change and type only its new value.'
    $('role').focus()
  }
}
let readingPage=false
function renderNoticeGate(){
  const pending=s.notice_review
  show('noticeGate',!!pending)
  $('reviewLine').textContent=pending?.line||''
  show('reviewNotice',!!pending?.comparable)
  $('reviewTip').textContent=pending?.comparable?'Check which value applies before drafting.':'There is no single safe comparison. Check the original and revise the request if needed.'
  for(const button of document.querySelectorAll('#noticeLabOut .compare-offer button')){
    if(!pending && (s.comparison||s.stage!=='ready'||s.notice))button.parentElement.remove()
  }
}
function pageReview(loading,payload){
  readingPage=loading
  if(payload && s.stage==='ready'){
    s.notice_review=payload.notice_review
    renderNoticeGate()
    if(s.notice_review)show('comparison',false)
  }
  updateSelection()
}
$('reviewNotice').onclick=()=>act('attach',{preview:s.notice_review.preview,review:true})
$('dismissNotice').onclick=()=>{
  if(confirm('Keep the details from your request and set this notice aside?'))act('dismiss',{preview:s.notice_review.preview,review:true})
}
function updateSelection(){
  const missing=s.stage==='ready'&&!$('items').querySelector('input[data-point="true"]:checked')
  const unchecked=!$('comparison').hidden&&!s.comparison&&$('noticeLine').value.trim()
  $('confirm').disabled=!!(missing||s.conflict||unchecked||s.notice_review||readingPage)
  $('selectionHint').textContent=s.notice_review?'Review the notice first.':readingPage?'Checking the notice…':missing?'Choose a request before drafting.':unchecked?'Compare the notice or clear the line before drafting.':''
}
function updateValueHint(){
  const money=s.items.find(i=>i.id===$('role').value)?.kind==='amount'
  $('value').placeholder=money?'₹2,450 or INR 2450':'15 January 2027'
}
$('noticeLine').oninput=updateSelection
$('compare').onclick=()=>act('compare',{text:$('noticeLine').value})
$('useNotice').onclick=()=>act('resolve',{choice:'notice'})
$('useRequest').onclick=()=>act('resolve',{choice:'request'})
$('items').onchange=updateSelection
$('role').onchange=()=>{
  $('value').value=''
  updateValueHint()
}
function updateApproval(){
  $('approve').disabled=!$('reviewed').checked||(s.warning&&!$('ack').checked)
}
$('example').onchange=()=>$('source').value=s.examples[$('example').selectedIndex]
$('reviewed').onchange=$('ack').onchange=updateApproval
$('value').oninput=()=>{
  spoken=false
  $('role').disabled=false
  $('propose').textContent='Preview typed change'
}
$('propose').onclick=()=>{
  if(!spoken&&(!$('role').value||!$('value').value.trim())){
    show('repairHint',true)
    $('repairHint').textContent='Choose a detail and enter its new value.'
    $($('role').value?'value':'role').focus()
    return
  }
  act('correct',{text:$('value').value,fact_id:$('role').value,spoken})
}
$('accept').onclick=()=>act('accept')
$('cancel').onclick=()=>act('cancel')
$('recover').onclick=()=>act('recover',{request:$('basicRequest').value})
$('listen').onclick=()=>act('listen',{digest:s.digest},()=>{
  render()
  $('readback').querySelector('audio')?.focus()
  if(!s.audio)$('readback').focus()
})
$('speak').onclick=()=>act('speak' ,{digest:s.digest},()=>{
  render()
  if(s.caption){
    $('readback').focus()
    $('readback').scrollIntoView({block:'nearest'})
  }
})
function clearWork(revise){
  clearAudio()
  $('readback').querySelector('audio')?.pause()
  act('reset',{},()=>{
    for(const el of document.querySelectorAll('#desk textarea,#desk input')){
      if(!revise||el.id!=='source')el.value=''
    }
    clearPage?.()
    $('noticeLine').value=''
    $('paper').replaceChildren()
    $('change').textContent=''
    if(!revise)$('example').selectedIndex=-1
    render()
  })
}
function askToClear(revise){
  if(s.mode!=='live'||(!s.sources.length&&!busy&&!$('source').value.trim()&&$('preview').hidden)){
    clearWork(revise)
    return
  }
  const dialog=$('discardDialog')
  const session=s
  $('discardTitle').textContent=revise?'Keep only the request text?':'Clear this request and all its details?'
  $('discardWork').textContent=revise?'Discard details':'Clear request'
  $('discardWork').onclick=()=>{
    dialog.close()
    if(s===session)clearWork(revise)
    else say('Your request changed. Review it before clearing.')
  }
  dialog.showModal()
}
$('keepWork').onclick=()=>$('discardDialog').close()
$('discardDialog').onclose=()=>{$('discardWork').onclick=null}
$('reset').onclick=()=>askToClear(false)
$('back').onclick=()=>askToClear(true)
$('extract').onclick=()=>{
  if(!$('source').value.trim()){
    $('question').textContent='Enter your request first.'
    $('source').focus()
    return
  }
  act('interpret',{text:$('source').value})
}
$('confirm').onclick=async()=>{
  if(s.stage==='ready')await act('confirm',{include:Array.from(document.querySelectorAll('#items :checked'),e=>e.value)})
  if(s.stage==='confirmed')await act('draft')
}
$('edit').onclick=()=>act('edit',{subject:s.subject,body:s.body},()=>{
  render()
  $('subject').value=s.subject
  $('body').value=s.body
  for(const id of ['paper','edit','approve','finish','copy','readback','result','repair','speak','listen','consent','toRepair','prismBtn','advisoryBtn','advisoryOut','translationOut'])show(id,false)
  show('editor',true)
  $('subject').focus()
})
$('save').onclick=()=>act('edit',{subject:$('subject').value,body:$('body').value})
$('approve').onclick=()=>act('approve',{digest:s.digest,review:$('reviewed').checked,ack:$('ack').checked})
$('copy').onclick=()=>act('copy',{digest:s.digest},async ticket=>{
  if(!s.approved || s.copy!=='Subject: '+s.subject+'\n\n'+s.body)return
  lock(true)
  $('reset').disabled=true
  try{
    await navigator.clipboard.writeText(s.copy)
    if(ticket===epoch){say('Copied. Nothing was sent.');$('status').scrollIntoView({block:'nearest'})}
  }catch{
    show('fallback',true)
    $('fallback').value=s.copy
    lock(false)
    $('fallback').select()
    say('Clipboard blocked. Copy the selected email manually.')
  }finally{$('reset').disabled=false}
})
let runtimeMode='local-offline',activeRuntime=null
// Reveal the request and its tools together. An early tap on a half-mounted
// desk can otherwise jump to a different control when the form arrives.
const workspace=document.querySelector('main')
async function init(){
  const requestedMode=detectMode(location.search,'auto')
  if(requestedMode==='demo'){
    runtimeMode='demo'
    activeRuntime=createRuntime({mode:'demo'})
    $('workspaceHeading').textContent='My Desk · Offline demo'
    $('workspaceHeading').hidden=false
    $('mode').textContent='Demo'
    $('mode').classList.add('mc-mode-pill','is-demo')
    $('modeSwitch').textContent='Exit Demo'
    $('modeSwitch').href='/'
    $('modeSwitch').hidden=false
    $('reset').hidden=true
    $('taskDesk').hidden=false
    $('taskDesk').open=true
    $('noticeLab').hidden=false
    $('noticeDocFile').hidden=true
    document.querySelector('label[for=noticeDocFile]').hidden=true
    $('fromSource').hidden=true
    $('workflowDrawer').hidden=false
    $('capDrawer').hidden=false
    document.querySelector('nav[aria-label=Progress]').hidden=true
    $('privacy').textContent='Fictional details only. Saved in this browser. No backend writes or Sarvam calls.'
    $('taskDesk').before($('privacy'))
    renderCapabilities($('capGrid'),await activeRuntime.capabilities())
    const wf=await activeRuntime.workflows()
    renderWorkflowCatalog($('workflowCatalog'),wf.workflows,tpl=>{
      $('capture').value=tpl.sample_request
      $('noticeDocText').value=tpl.sample_notice
      $('taskDesk').open=true
      $('capture').focus()
    })
    const {mountUnifiedDesk}=await import('./core/desk-ui.mjs')
    const sharedDesk=mountUnifiedDesk({runtime:activeRuntime,getState:()=>({mode:'demo',approved:false,nonce:'',revision:0})})
    $('analyzeNoticeBtn').onclick=async()=>{
      const out=await activeRuntime.analyzeNotice($('noticeDocText').value)
      renderNoticeAnalysis($('noticeLabOut'),out,sharedDesk)
      $('noticeLabStatus').textContent='Local browser demo analysis complete.'
    }
    say('Demo mode active. Data stays in separate browser-local storage and never touches the backend.')
    return
  }
  const response=await fetch('/api/state')
  if(response.status===429){
    document.title='Desk busy · Mudichachu'
    $('mode').textContent='Busy'
    $('reset').hidden=true
    document.querySelector('nav[aria-label=Progress]').hidden=true
    document.querySelector('.mc-shortcuts').hidden=true
    const heading=$('workspaceHeading')
    heading.hidden=false
    heading.classList.remove('sr-only')
    heading.textContent='The desk is busy'
    say('This desk has reached its request limit. Wait one minute, then reload.')
    const retry=node('button','Reload desk')
    retry.className='primary'
    retry.onclick=()=>location.reload()
    $('status').after(retry)
    return
  }
  if(!response.ok)throw Error('Reload to begin.')
  s=await response.json()
  if(await accountEntry(()=>s))return
  runtimeMode=s.mode==='live'?'live':'local-offline'
  if(location.protocol==="http:"||s.account){
    const mounted=mountTasks(()=>s,async result=>{
      const current=await fetch('/api/state')
      if(!current.ok)throw Error('Could not reopen the task. Reload when connected.')
      const next=await current.json()
      if(next.nonce!==s.nonce){
        if(s.account)window.dispatchEvent(new Event('session-ended'))
        throw Error('The workspace changed. Reload before continuing.')
      }
      s=next
      clearPage?.()
      $('noticeLine').value=''
      $('source').value=s.captured||''
      render()
      if(s.linked?.first){
        say('Only this task was copied here. Check any shared details before continuing.')
        $('source').focus()
      }else say('Linked draft opened for fresh review.')
    })
    activeRuntime=mounted.runtime
    $('noticeLab').hidden=$('workflowDrawer').hidden=false
    $('modeSwitch').hidden=!!s.account
    const capabilities=await activeRuntime.capabilities().catch(()=>null)
    if(capabilities){
      renderCapabilities($('capGrid'),capabilities)
      $('capDrawer').hidden=false
      activeRuntime.prism=capabilities.products.prism.status==='live-configured'
      if(capabilities.products.mayura.status==='live-configured'){
        activeRuntime.translations=true
        activeRuntime.readIn=(parent,value,kind)=>translation(parent,value,activeRuntime,kind)
      }
      if(capabilities.products.document_ai.status==='live-configured'){
        $('noticeDocFile').accept='.txt,.png,.jpg,.jpeg'
        document.querySelector('label[for=noticeDocFile]').textContent='Or choose a .txt, PNG or JPEG · one page'
      }
    }
    activeRuntime.workflows().then(w=>renderWorkflowCatalog($('workflowCatalog'),w.workflows,tpl=>{
      $('source').value=tpl.sample_request
      $('noticeDocText').value=tpl.sample_notice
      $('workflowDrawer').open=false
      $('source').focus()
      say('Loaded fictional template. Review before clicking Check details.')
    })).catch(()=>{})
    clearPage=noticeTools(activeRuntime,mounted.desk,act,pageReview)
    $('prismBtn').onclick=()=>act('prism',{digest:s.digest,consent:true},()=>{
      render()
      $('advisoryOut').scrollIntoView({block:'center'})
    })
    $('advisoryBtn').onclick=async()=>{
      const button=$('advisoryBtn'),output=$('advisoryOut')
      if(busy||button.disabled||button.hidden)return
      const version=epoch
      const pending=node('small','Checking this wording…')
      const current=()=>version===epoch&&pending.parentNode===output
      button.disabled=true
      output.replaceChildren(pending)
      try{
        const adv=await activeRuntime.advisoryCheck(s.subject,s.body)
        if(current())renderAdvisory(output,adv)
      }catch(err){
        if(current())output.textContent=err.message
      }finally{
        if(pending.parentNode===output)pending.remove()
        if(version===epoch||!output.hasChildNodes())button.disabled=false
      }
    }
  }
  if (location.protocol!=='http:'&&!s.account) document.querySelector('.mc-shortcuts').hidden=true
  const offline=s.mode==='offline'
  $('mode').textContent=offline?'Offline':'Live'
  $('mode').classList.toggle('live',!offline)
  $('evidence').before($('review'))
  show('examples',offline)
  $('privacy').textContent=offline?'Fictional examples only. Try changing a date or amount. No Sarvam calls.':'Sarvam processes your request, shared audio and draft. Leave out names and private details.'
  if(offline&&s.search_available){
    $('mode').textContent='Local · Optional search'
    $('privacy').textContent='Requests use fictional examples. Only a reviewed search in My Desk can use Sarvam, with separate consent.'
  }
  if(!offline){
    $('extract').textContent='Share & check details →'
    $('privacy').before(Object.assign(node('p','தமிழில் பேசலாம் அல்லது எழுதலாம்.'),{lang:'ta'}))
  }
  if(s.temporary_until){
    $('mode').textContent='Practice desk'
    $('privacy').textContent='Try a sample and check the dates. Sending a copy to the practice office requires a separate step. No Sarvam calls.'
  }else if(location.protocol==='https:')$('privacy').append((offline?'':' Use fictional details.')+' Your session ends after 30 minutes or a server restart.')
  $('reset').disabled=$('extract').disabled=false
  $('source').value=s.sources.findLast(x=>x.kind==='typed'||x.kind==='transcript')?.text??s.captured??(offline?s.example:'')
  workspace.hidden=false
  render()
}
init().catch(()=>{
  $('mode').textContent='Unavailable'
  say('Could not load. Check the local server and reload.')
}).finally(()=>{workspace.hidden=false})

$('nudge').onclick=()=>act('nudge',{digest:s.digest})
for(const field of [$('emailTo'),$('phoneTo')]){
  field.oninput=()=>clearAddressError(field)
}
for(const target of ['gmail','mail','whatsapp','calendar']){
  $(target).onclick=async()=>{
    if(busy||!s.approved||$('finish').hidden)return
    const day=$('when').value
    if(target==='calendar'&&(!$('when').reportValidity()||!/^\d{4}-\d{2}-\d{2}$/.test(day)))return
    const field=target==='calendar'?null:$(target==='whatsapp'?'phoneTo':'emailTo')
    const recipient=field?.value
    if(field){
      clearAddressError(field)
      try{destination(target,recipient)}
      catch(error){
        $(field.id+'Error').textContent=error.message
        field.setAttribute('aria-invalid','true')
        field.focus()
        return
      }
    }
    const approved=s
    const popup=['gmail','whatsapp'].includes(target)
    const tab=popup?window.open('about:blank','_blank'):null
    if(popup&&!tab){
      $('delivery').textContent='Pop-up blocked. Copy the email instead.'
      return
    }
    if(tab)tab.opener=null
    let opened=false
    await act('copy',{digest:s.digest},()=>{
      if($('finish').hidden||!s.approved||s.subject!==approved.subject||s.body!==approved.body||
         s.copy!=='Subject: '+s.subject+'\n\n'+s.body||recipient!==field?.value){
        $('delivery').textContent='The draft or recipient changed. Check it and try again.'
        return
      }
      if(target==='calendar'){
        const stamp=new Date().toISOString().replace(/[-:]/g,'').split('.')[0]+'Z'
        const ics=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Mudichachu//Follow up//EN',
          'BEGIN:VEVENT','UID:'+crypto.randomUUID()+'@mudichachu.local','DTSTAMP:'+stamp,
          'DTSTART;VALUE=DATE:'+day.replaceAll('-',''),'SUMMARY:Follow up on my request',
          'BEGIN:VALARM','TRIGGER:PT9H','ACTION:DISPLAY','DESCRIPTION:Follow up on my request',
          'END:VALARM','END:VEVENT','END:VCALENDAR',''].join('\r\n')
        const url=URL.createObjectURL(new Blob([ics],{type:'text/calendar;charset=utf-8'}))
        Object.assign(document.createElement('a'),{href:url,download:'follow-up.ics'}).click()
        setTimeout(()=>URL.revokeObjectURL(url),10000)
        $('delivery').textContent='Import the downloaded file into your calendar.'
        return
      }
      const url=compose(target,s,recipient)
      if(target==='mail')location.assign(url)
      else{
        if(tab.closed){
          $('delivery').textContent='The other tab closed. Copy the email or open a new draft.'
          return
        }
        tab.location.replace(url)
        opened=true
      }
      $('delivery').textContent='Draft requested. Check the recipient and full message before sending. If anything is missing, use Copy email.'
    })
    if(tab&&!opened)tab.close()
  }
}

for (const [link, panel] of [['openDesk','taskDesk'],['openNotice','noticeLab']]) {
  $(link).onclick=()=>{ $(panel).open=true }
}
