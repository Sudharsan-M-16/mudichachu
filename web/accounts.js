import {briefing} from './office-brief.js'
import {officeUpdates} from './core/announcement-ui.mjs'
import {shiftPanel} from './core/recheck-ui.mjs'
import {addNote} from './thread-voice.js'
import {templates,checkWording,readerView,noticeBuilder} from './core/staff-ui.mjs'
import {el,actionButton,badge} from './core/model.mjs'

// The server chooses the role, unit and current ticket version on every request.
export async function accountEntry(getState) {
  const state=getState()
  if(!state.accounts) return false
  const $=id=>document.getElementById(id)
  const user=state.account
  const staff=user?.role==='staff'
  const destination=document.querySelector('main')
  const message=$('status')
  const temporary=state.temporary_until
  if(temporary){
    const end=new Date(temporary*1000).toLocaleString(undefined,{dateStyle:'medium',timeStyle:'short'})
    const notice=el(null,'p','',{className:'temporary-desk'})
    el(notice,'strong','Fictional records only. ')
    notice.append('Access ends '+end+' (your time). '+(state.persistent_desk
      ?'Saved tasks survive a restart. Sign in again to resume before the test ends.'
      :'Sleep or restart clears the desk. Download your checklist before leaving.'))
    destination.prepend(notice)
  }
  for(const item of [document.querySelector('nav'),document.querySelector('.mc-shortcuts'),$('reset')]) item.hidden=!user||staff
  document.body.classList.add('with-account')
  const goHome=()=>{
    // Wipe any previously rendered private content before navigating away.
    document.body.inert=true
    document.body.replaceChildren()
    location.replace(location.pathname)
  }
  window.addEventListener('pageshow',event=>{if(event.persisted) goHome()})
  async function post(path,data) {
    const response=await fetch('/api/'+path,{
      method:'POST', headers:{'Content-Type':'application/json','X-Nonce':getState().nonce},
      body:JSON.stringify(data)
    })
    const result=await response.json()
    if(!response.ok) {
      if(user && (response.status===401 || result.error?.code==='SESSION')) goHome()
      throw Error(typeof result.error==='string'?result.error:result.error?.message||'Refresh and check your session.')
    }
    return result
  }
  async function dub(t,blob,text){
    const data=new FormData()
    for(const [name,value] of Object.entries({target:t.id,version:t.version,text,review:'yes',consent:'yes'}))
      data.append(name,value)
    data.append('file',blob,'pickup.mp4')
    const response=await fetch('/api/office/dub',{
      method:'POST',headers:{'X-Nonce':getState().nonce},body:data,signal:AbortSignal.timeout(110000)
    })
    if(response.status===401)goHome()
    if(!response.ok){
      const issue=response.status===422?await response.json():{}
      const failure=new Error('Dubbing stopped')
      if(issue.step==='create'&&[401,402,403].includes(issue.upstream_status))failure.checkAccess=true
      throw failure
    }
    const result=await response.json()
    const bytes=Uint8Array.from(atob(result.video),s=>s.charCodeAt(0))
    return {video:new Blob([bytes],{type:'video/mp4'}),caption:result.caption}
  }
  if(!user){
    $('mode').textContent=temporary?'Practice desk':'Private workspace'
    const gate=el(destination,'section','',{className:'account-gate'})
    const story=el(gate,'div')
    const title=el(story,'h1','Open your ')
    el(title,'em','desk.')
    el(story,'p',temporary?'Sign in on separate devices. Students choose what to submit. Staff see only the copies shared with their office. No Sarvam calls.':'Students can follow a request from the first draft to a reply. Staff see the approved copies shared with their office.')
    el(story,'a','Try the fictional workspace instead',{href:'/?mode=demo'})
    const form=el(gate,'form','',{className:'access-form',autocomplete:'off'})
    el(form,'label','Personal access key',{for:'accessKey'})
    el(form,'small',temporary?'Use the student or staff invitation you received privately. Never enter a provider key.':'Use the private key issued by your office. Your role is already assigned.',{id:'keyHelp'})
    const key=el(form,'input','',{id:'accessKey',type:'password',autocomplete:'off',autocapitalize:'off',
      'aria-describedby':'keyHelp',required:true,maxlength:43,spellcheck:'false'})
    const button=el(form,'button','Sign in',{type:'submit',className:'primary'})
    const hint=el(form,'p','',{role:'alert'})
    el(form,'small',temporary?'Sign out after use. A session lasts up to 30 minutes.':'Sign out after use. Sessions expire after 30 minutes or a server restart.')
    form.onsubmit=async e=>{
      e.preventDefault()
      if(button.disabled)return
      button.disabled=true
      hint.textContent='Opening your desk…'
      const value=key.value.trim()
      key.value=''
      try{await post('account/login',{key:value});goHome()}
      catch(err){hint.textContent=err.message;key.focus();button.disabled=false}
    }
    return true
  }
  // Only a sign-out notification crosses tabs. Never store keys, messages or
  // student identities in browser storage. The server remains authoritative.
  const peers='BroadcastChannel' in window ? new BroadcastChannel('mudichachu-session') : null
  peers?.addEventListener('message',e=>{if(e.data==='signed-out')goHome()})
  const expires=Date.now()+(state.session_seconds+1)*1000
  const checkExpiry=()=>{ if(Date.now()>=expires)goHome() }
  document.addEventListener('visibilitychange',checkExpiry)
  window.addEventListener('session-ended',goHome,{once:true})
  setTimeout(goHome,(state.session_seconds+1)*1000)
  const strip=el(null,'div','',{className:'workspace-id'})
  const identity=el(strip,'div')
  el(identity,'strong',user.handle)
  el(identity,'span',(staff?'Office':'Student')+' · '+user.unit)
  const exit=actionButton(strip,'Sign out',async()=>{
    exit.disabled=true
    try{await post('account/logout',{});peers?.postMessage('signed-out');goHome()}
    catch(err){message.textContent='Sign out failed. Reload and sign out again.';exit.disabled=false}
  })
  destination.prepend(strip)
  if(!staff){
    document.querySelector('#request .actions small').textContent='Review and approve first. You choose when to submit.'
    $('officeHint').after($('track'))
    $('track').classList.add('primary')
    $('track').setAttribute('aria-describedby','officeHint')
    $('copy').classList.remove('primary')
    $('shareHint').textContent='Email and WhatsApp are separate from the office inbox. Opening a draft shares its text and recipient with the chosen app and may leave them in browser history. You decide whether to send.'
    document.querySelector('#taskDesk > summary').textContent='My Desk · Tasks and office replies'
    document.querySelector('#deskSettings p').textContent=state.persistent_desk
      ?'These fictional tasks are stored for this exercise and removed during cleanup. Deleting a request withdraws it from the office inbox.'
      :temporary?'This temporary desk can reset at any time. Export your fictional records first. Deleting a request removes it from the staff inbox.':'Your account stores saved tasks on this installation. Submitting a snapshot shares it with '+user.unit+' staff. Deleting a task withdraws it from this inbox. Export any records you need first.'
    return false
  }
  document.title='Mudichachu · Office inbox'
  $('mode').textContent='Office Desk'
  const workspace=el(destination,'section','',{className:'office-room'})
  const heading=el(workspace,'div','',{className:'office-heading'})
  const title=el(heading,'h1','Office ')
  el(title,'em','inbox')
  const refresh=actionButton(heading,'Refresh inbox',()=>command('list'))
  noticeBuilder(workspace)
  const filters=el(workspace,'div','',{className:'office-filters',hidden:true})
  const search=el(el(filters,'label','Search this office'),'input','',{type:'search',autocomplete:'off',maxlength:100,placeholder:'Student or subject'})
  const stateFilter=el(el(filters,'label','Show requests'),'select','',{'aria-label':'Show requests'})
  for(const [value,label] of [['all','All requests'],['review','For my review'],['student','With student'],['closed','Resolved or rejected']]){
    el(stateFilter,'option',label,{value})
  }
  const count=el(workspace,'p','',{role:'status'})
  const refreshHandover=shiftPanel(workspace,open,(parent,rows)=>briefing(parent,rows,post))
  const queue=el(workspace,'div','',{className:'office-layout'})
  const requests=el(queue,'div','',{className:'office-list',role:'group','aria-label':'Assigned requests'})
  const detail=el(queue,'article','',{className:'office-detail',tabindex:'-1'})
  const drafts=new Map()
  let busy=false
  let selected
  let inbox=[]
  function open(t,focus){
    selected=t.id
    for(const b of requests.children)b.setAttribute('aria-pressed',String(b.dataset.ticket===selected))
    detail.replaceChildren()
    const meta=el(detail,'div','',{className:'mc-meta-row'})
    badge(meta,t.status)
    el(meta,'span',t.student+' · Revision '+t.version)
    if(t.deadline)el(meta,'span','Application due '+t.deadline)
    el(detail,'h2',t.subject)
    el(detail,'blockquote',t.body)
    const history=el(detail,'details')
    el(history,'summary','Shared history ('+t.events.length+')')
    for(const e of t.events){
      el(history,'small',new Date(e.time*1000).toLocaleString()+' · '+e.actor+' · '+e.status)
      if(e.text)el(history,'p',e.text)
      if(e.caption)el(history,'p',e.caption,{lang:'ta'})
    }
    const last=t.events.at(-1)
    const incoming=last.status==='seen'?t.events.at(-2):last
    if(['question','student response'].includes(incoming?.status)){
      el(detail,'h3',incoming.status==='question'?'Student question':'Student response')
      el(detail,'blockquote',incoming.text,{dir:'auto'})
    }
    if(t.awaiting_review){
      el(detail,'p','Awaiting student review',{className:'desk-note'})
      el(detail,'blockquote',last.text)
    }else if(t.status==='received')actionButton(detail,'Mark as seen',()=>command('seen',t),'primary')
    else if(['seen','needs information'].includes(t.status)){
      const key=t.id+'-'+t.version
      const compose=el(detail,'div')
      const decision=el(el(compose,'label','Decision'),'select','',{'aria-label':'Decision'})
      for(const text of ['needs information','resolved','rejected'])el(decision,'option',text)
      const reply=el(el(compose,'label','Office reply'),'textarea','',{rows:3,maxlength:1200,required:true,
        placeholder:'Give a clear next step. Include the year on dates.'})
      reply.value=drafts.get(key)?.text||''
      decision.value=drafts.get(key)?.decision||'needs information'
      const preview=el(detail,'div','',{className:'desk-note',hidden:true})
      const save=()=>drafts.set(key,{text:reply.value,decision:decision.value})
      reply.oninput=decision.onchange=save
      templates(compose,reply,decision)
      checkWording(compose,reply,decision,t.deadline)
      if(!temporary)addNote(compose,reply,{purpose:'staff',target:t.id,version:t.version},getState(),'Speak a reply')
      actionButton(compose,'Preview reply',()=>{
        if(!reply.value.trim()){reply.focus();return}
        const data={text:reply.value.trim(),decision:decision.value}
        preview.replaceChildren()
        const previewHeading=el(preview,'h3',data.decision+' · '+t.student,{tabindex:'-1'})
        el(preview,'p',data.text,{dir:'auto'})
        const checks=el(preview,'details')
        el(checks,'summary','Check how it reads')
        const {region,blocked}=readerView(checks,data.text,{decision:data.decision,deadline:t.deadline})
        checks.open=blocked||Boolean(region.querySelector('.proof-questions'))
        const send=actionButton(preview,'Share reply with student',()=>command('respond',t,data),'primary')
        actionButton(preview,'Edit',()=>{preview.hidden=true;compose.hidden=false;reply.focus()})
        preview.hidden=false
        compose.hidden=true
        send.disabled=blocked
        if(blocked)region.focus()
        else previewHeading.focus()
      },'primary')
    }else el(detail,'p','The office marked this request '+t.status+'. The student controls their own checklist.')
    if(last.status==='pickup update'){
      const note=el(detail,'div','',{className:'desk-note',role:'status'})
      el(note,'strong','Pickup update shared with '+t.student)
      el(note,'p',last.text,{lang:'en'})
      if(last.caption)el(note,'p',last.caption,{lang:'ta'})
    }
    officeUpdates(detail,t,{recipient:t.student,save:(op,data)=>command(op,t,data),
      dub:getState().pickup_dub?(blob,text)=>dub(t,blob,text):null})
    if(focus)detail.focus()
  }
  function renderQueue(){
    const query=search.value.trim().toLocaleLowerCase()
    const filter=stateFilter.value
    const visible=inbox.filter(t=>{
      if(query && !(t.student+' '+t.subject).toLocaleLowerCase().includes(query))return false
      const decided=['resolved','rejected'].includes(t.status)
      const studentTurn=t.awaiting_review || t.status==='needs information'
      return filter==='all'||(filter==='closed'?decided:!decided && (filter==='student'?studentTurn:!studentTurn))
    })
    refreshHandover(visible)
    requests.replaceChildren()
    detail.replaceChildren()
    filters.hidden=inbox.length<2 && !query && filter==='all'
    queue.hidden=!visible.length
    if(!visible.length){
      count.textContent=inbox.length?'No matching requests. Change the filter or clear your search.':
        'No requests yet. Approved submissions to '+user.unit+' will appear here.'
      return
    }
    count.textContent=(visible.length===inbox.length?'':visible.length+' of ')+inbox.length+
      (inbox.length===1?' request':' requests')+' · '+user.unit+' · Earliest deadlines first'
    for(const ticket of visible){
      const item=actionButton(requests,'',()=>open(ticket,true))
      item.dataset.ticket=ticket.id
      el(item,'small',ticket.student+' · '+ticket.status)
      el(item,'b',ticket.subject)
      if(ticket.deadline)el(item,'small','Due '+ticket.deadline)
    }
    open(visible.find(t=>t.id===selected)||visible[0],false)
  }
  search.oninput=stateFilter.onchange=renderQueue
  async function command(op,t,extra={}){
    if(busy)return
    const previous=workspace.contains(document.activeElement)?document.activeElement:null
    busy=true
    workspace.inert=true
    count.textContent=op==='list'?'Loading requests…':'Saving the decision…'
    try{
      const result=await post('office',t?{op,id:t.id,version:t.version,...extra}:{op})
      if(t)drafts.delete(t.id+'-'+t.version)
      inbox=result.tickets
      const present=new Set(inbox.map(t=>t.id+'-'+t.version))
      for(const key of drafts.keys())if(!present.has(key))drafts.delete(key)
      renderQueue()
      message.textContent=''
      return true
    }catch(err){message.textContent=err.message;count.textContent='Your previous view is unchanged. Refresh to check the current decision.'}
    finally{
      workspace.inert=false
      busy=false
      if(previous && document.activeElement===document.body){
        if(previous.isConnected)previous.focus()
        else if(!queue.hidden)detail.focus()
        else if(!filters.hidden)stateFilter.focus()
        else refresh.focus()
      }
    }
  }
  await command('list')
  return true
}
