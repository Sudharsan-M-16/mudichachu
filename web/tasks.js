// Display untrusted reply text as plain text. No draft authority is restored.
export function mountTasks(state){
  const el=id=>document.getElementById(id)
  const desk=el('taskDesk'), list=el('tasks'), preview=el('proposal'), capture=el('capture')
  const live=state().mode==='live'
  let version=0,working=false
  function add(parent,tag,text){
    const child=document.createElement(tag)
    child.textContent=text
    parent.append(child)
    return child
  }
  function button(parent,label,fn){
    const b=add(parent,'button',label)
    b.onclick=fn
    return b
  }
  async function call(op,data={}){
    if(working)return
    working=true
    desk.inert=true
    el('taskStatus').textContent='Checking…'
    preview.replaceChildren()
    try{
      const r=await fetch('/api/tasks',{method:'POST',headers:{'Content-Type':'application/json','X-Nonce':state().nonce},body:JSON.stringify({op,version,...data})})
      const result=await r.json()
      if(!r.ok)throw Error(typeof result.error==='string'?result.error:'Session expired. Reload and check your tasks.')
      version=result.version
      list.replaceChildren()
      result.items.forEach(card)
      if(['add','accept','erase'].includes(op))capture.value=''
      const p=result.proposal
      el('taskStatus').textContent=p?'Check against the original before saving.':result.items.length+' saved · Nothing sent'
      if(p){
        add(preview,'h3',p.kind||'Proposed tasks')
        add(preview,'blockquote',p.source)
        if(p.tamil)add(preview,'p',p.tamil).lang='ta'
        const ul=add(preview,'ul','')
        p.quotes.forEach(q=>add(ul,'li',q))
        if(p.index!==null)add(preview,'p','Accepting this reply clears the old reminder. Check each step yourself.')
        button(preview,'Confirm and save',()=>call('accept',{preview:p.preview}))
        button(preview,'Discard proposal',()=>call('discard'))
      }
      if(op!=='list')el('taskStatus').scrollIntoView({block:'nearest'})
    }catch(error){el('taskStatus').textContent=error.message}
    finally{desk.inert=false;working=false}
  }
  function card(t,index){
    const a=add(list,'article','')
    const act=(op,data={})=>call(op,{index,...data})
    add(a,'small',t.stage)
    add(a,'h3',t.text)
    if(t.body){
      const details=add(a,'details','')
      add(details,'summary','Approved snapshot · read only')
      add(details,'p',t.body)
      for(const f of t.facts)add(details,'small',f.line+' · “'+f.quote+'”')
    }
    const done=t.stage==='Completed'
    if(t.reply){
      add(a,'p','Reply · '+t.reply.kind)
      add(a,'blockquote',t.reply.source)
      if(t.reply.tamil)add(a,'p',t.reply.tamil).lang='ta'
      if(t.stage==='Clarify')add(a,'p','Ask which details are needed and when. Verify before marking resolved.')
      t.reply.quotes.forEach((q,part)=>{
        const l=add(a,'label',''),box=add(l,'input','')
        box.type='checkbox'
        box.checked=t.checked[part]
        box.disabled=done||t.stage==='Waiting'
        box.onchange=()=>{box.checked=!box.checked;act('check',{part})}
        l.append(' Resolved · '+q)
      })
    }
    if(!done){
      const ready=!t.checked||t.checked.every(Boolean)
      if(t.due){
        const today=new Date().toLocaleDateString('sv-SE')
        add(a,'p',(t.due<=today?'Follow up now · ':'Next check · ')+t.due)
      }
      const date=add(add(a,'label','Check again on '),'input','')
      date.type='date';date.value=t.due
      button(a,'Save reminder date',()=>date.value?act('schedule',{text:date.value}):date.focus())
      if(t.due)button(a,'Cancel reminder',()=>act('schedule'))
      if(t.stage!=='Waiting'&&ready)button(a,'I sent it · waiting',()=>act('waiting'))
      if(t.stage==='Waiting'){
        const follow=add(a,'details','')
        add(follow,'summary','Follow-up suggestion')
        add(follow,'p','Could you please update me on my earlier request regarding “'+t.text+'”?')
        add(follow,'small','Suggestion only. Review in the request editor before sending.')
      }
      const reply=add(add(a,'label','Office reply · one line per manual step'),'textarea','')
      reply.maxLength=1200
      button(a,'Preview manual checklist',()=>act('suggest',{text:reply.value}))
      if(live)button(a,'Share reply with Sarvam for analysis',()=>act('suggest',{ai:true,text:reply.value}))
      if(ready)button(a,'Complete task',()=>act('complete'))
    }
    if(t.history.length){
      const history=add(a,'details','')
      add(history,'summary','History')
      for(const event of t.history)add(history,'p',new Date(event.time*1000).toLocaleString()+' · '+event.event)
      for(const reply of t.prior||[])add(history,'blockquote',reply.source)
    }
    button(a,'Delete task',()=>{if(confirm('Delete this saved task?'))act('delete')})
  }
  desk.hidden=el('track').hidden=false
  desk.ontoggle=()=>{if(desk.open&&!working)call('list')}
  el('refreshTasks').onclick=()=>call('list')
  el('taskSplit').hidden=!live
  el('taskSplit').onclick=()=>call('plan',{ai:true,text:capture.value})
  el('taskAdd').onclick=()=>call('add',{text:capture.value})
  el('fromSource').onclick=()=>{capture.value=el('source').value;capture.focus()}
  el('track').onclick=async()=>{
    if(!state().approved)return
    const digest=state().digest
    desk.open=true
    await call('list')
    if(state().approved&&digest===state().digest)await call('save',{digest})
    desk.scrollIntoView()
  }
  el('eraseTasks').onclick=()=>{if(confirm('Permanently delete all saved tasks in this browser?'))call('erase')}
}
