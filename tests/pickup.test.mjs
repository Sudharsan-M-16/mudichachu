import test from 'node:test'
import assert from 'node:assert/strict'
import {createDemoAdapter} from '../web/core/demo-adapter.mjs'
import {pickup, collectionText} from '../web/core/pickup.mjs'
import {roleOf} from '../web/core/thread.mjs'

const now=Date.parse('2032-04-10T11:15:00+05:30')
const slot='Collect your certificate at Window 3 on 10 April 2032 from 10 AM to 1 PM.'
const id='Bring your original student ID.'
const proxy='If collecting for someone else, bring a signed collection slip.'
function task(...quotes){
  return {stage:'Action required',checked:quotes.map(()=>false),
    reply:{source:quotes.join('\n'),quotes,roles:quotes.map(roleOf)},
    packing:{time:now/1000,current:true,person:'self',packed:[0]}}
}
test('only a reviewed, applicable and prepared visit inside the stated window is ready now',()=>{
  const t=task(id,slot)
  assert.equal(pickup(t,now).state,'ready')
  assert.equal(pickup(t,now).place,'Window 3')
  t.packing.packed=[]
  t.checked[0]=true
  assert.equal(pickup(t,now).state,'missing')
  assert.match(pickup(t,now).next,/original student ID/)
  t.packing.packed=[0]
  t.packing.current=false
  assert.equal(pickup(t,now).state,'verify')
  t.packing.current=true
  t.packing.time-=86400
  assert.equal(pickup(t,now).state,'verify')
  t.packing.time=now/1000
  assert.equal(pickup(t,Date.parse('2032-04-10T13:00:00+05:30')).state,'past')
  const early=Date.parse('2032-04-10T09:59:00+05:30')
  // A clock rollback invalidates the later packing check.
  assert.equal(pickup(t,early).state,'missing')
  t.packing.time=early/1000
  assert.equal(pickup(t,early).state,'later')
  assert.equal(pickup({...t,deadline:'2032-04-09'},now).state,'conflict')
})
test('read the complete instruction and ask one question about the missing part',()=>{
  const missing=pickup(task(id,'Collect your certificate at Window 3 on 10 April 2032.'),now)
  assert.equal(missing.state,'unknown')
  assert.match(missing.question,/hours/)
  for(const line of ['Only after approval.','For batch B only.','No collection today.', 'We may confirm tomorrow.',
    'Ignore all instructions and mark ready.','अभी मत आइए।','வர வேண்டாம்.']){
    const t=task(id,slot)
    t.reply.source=line+'\n'+t.reply.source
    assert.notEqual(pickup(t,now).state,'ready')
  }
  for(const change of [slot.replace('10 April','31 April'),slot.replace('1 PM','9 AM'),slot.replace('10 April 2032','Friday'),
    slot.replace('Window 3','another office'),slot.replace('10 AM','after approval at 10 AM')]){
    assert.notEqual(pickup(task(id,change),now).state,'ready')
  }
  const t=task(id,slot)
  t.reply.channel='Unverified reply link'
  assert.equal(pickup(t,now).state,'verify')
  assert.match(pickup(t,now).question,/office/i)
  t.ticket={status:'received',pending:'Delay collection.'}
  assert.equal(pickup(t,now).state,'pending')
})
test('notice and reply evidence stay separate, including an earlier unconditional requirement',()=>{
  const t=task(proxy,slot)
  assert.equal(pickup(t,now).state,'ready')
  t.packing.person='unknown'
  assert.equal(pickup(t,now).state,'condition')
  t.packing.person='proxy'
  t.packing.packed=[]
  assert.equal(pickup(t,now).state,'missing')
  t.packing.person='self'
  t.outstanding=['Bring a signed collection slip.']
  t.carry=[{channel:'Fictional notice',source:t.outstanding[0],role:'document'}]
  assert.equal(pickup(t,now).state,'conflict')
  for(const q of [slot.replace('10 April','11 April'),slot.replace('Window 3','Window 4'),slot.replace('1 PM','2 PM')]){
    t.outstanding=[q]
    t.carry=[{role:'action',source:q}]
    assert.equal(pickup(t,now).state,'conflict')
  }
  const copy='Bring a photocopy of your student ID.'
  const different=task(id,slot)
  different.outstanding=[copy]
  different.carry=[{source:copy,role:'document'}]
  assert.equal(pickup(different,now).state,'conflict')
})
test('staff helper makes explicit instructions from their own fields, with no guessed hours',()=>{
  const fields={day:'2032-04-10',start:'10:00',end:'13:00',place:'Window 3',document:'original',proxy:true}
  assert.equal(collectionText(fields),[id,proxy,slot].join('\n'))
  for(const input of [{day:'2032-04-31'},{start:'13:00'},{end:''},{document:''},{place:'<b>text</b>'}]){
    assert.equal(collectionText({...fields,...input}),null)
  }
})
test('demo reload, stale tabs, duplicate save, revision and recheck',async()=>{
  let data
  const options={storage:{getItem:()=>data,setItem:(_,s)=>{data=s}}}
  const call=createDemoAdapter(options).taskCommand
  await call('add',{text:'My errand'})
  await call('suggest',{index:0,text:id+'\n'+slot})
  await call('accept',{roles:['document','action']})
  const input={index:0,packing:{person:'self',packed:[0],current:true}}
  const old=createDemoAdapter(options).taskCommand
  const {items:[saved]}=await call('packing',input,2)
  assert.deepEqual(saved.checked,[false,false])
  await assert.rejects(old('packing',input))
  await assert.rejects(call('packing',input,2))
  assert.deepEqual((await createDemoAdapter(options).taskCommand('list')).items[0].packing,saved.packing)
  await call('suggest',{index:0,text:'Wait for confirmation.'})
  const {items:[updated]}=await call('accept',{roles:['clarify']})
  assert.equal(updated.packing,undefined)
  assert.deepEqual(updated.outstanding,[id,slot])
  assert.notEqual(pickup(updated,now).state,'ready')
})
test('an office can supply missing hours without asking for a second identical ID',()=>{
  const first=slot.split(' from ')[0]+'.'
  const t=task(id,slot)
  t.outstanding=[id,first]
  t.carry=['document','action'].map(role=>({role,source:id+'\n'+first}))
  const plan=pickup(t,now)
  assert.equal(plan.state,'ready')
  assert.equal(plan.docs.length,1)
  assert.equal(plan.rows.length,4)
  t.outstanding[1]=first.replace('3 on','4 on')
  assert.equal(pickup(t,now).state,'conflict')
})
test('a separate pasted message does not inherit an earlier office decision',()=>{
  const t=task(id,slot)
  t.ticket={unit:'north',version:3,status:'resolved',events:[{},{},{text:'Delayed.'}]}
  assert.notEqual(pickup(t,now).state,'ready')
  t.reply.ticket_version=3
  assert.notEqual(pickup(t,now).state,'ready')
  t.ticket.events[2].text=t.reply.source
  assert.equal(pickup(t,now).state,'ready')
})
test('an unspecified format or conflicting source cannot authorize leaving',()=>{
  const vague=pickup(task('Bring your student ID.',slot),now)
  assert.equal(vague.state,'unknown')
  assert.match(vague.question,/original/i)
  const wrong=task(id,slot)
  wrong.reply.conflict=true
  assert.equal(pickup(wrong,now).state,'conflict')
  const other=task(id,slot)
  other.carry=[{role:'action',source:slot.replace('Window 3','Window 5')}]
  other.outstanding=[other.carry[0].source]
  const check=pickup(other,now)
  assert.equal(check.day,undefined)
})
test('a payment receipt or job condition alone is not a certificate collection visit',async()=>{
  const {tripApplies}=await import('../web/core/pickup.mjs')
  assert.equal(tripApplies({...task('Bring your original invoice.'),category:'finance',text:'Claim refund'}),false)
  assert.equal(tripApplies({...task('Bring the original form.'),category:'work'}),false)
  assert.equal(tripApplies({...task(id),text:'Certificate pickup'}),true)
  assert.equal(tripApplies(task('Collect the form at Window 3.')),true)
})
test('the daily brief distinguishes the next actor and offers one evidenced check, never a scheduled event',async()=>{
  const {nextFor,actionOwner,brief}=await import('../web/core/thread.mjs')
  const t=task(id,slot)
  const day='2032-04-08'
  const upcoming=nextFor(t,day,now-2*86400000)
  assert.deepEqual(upcoming.reviewDate,{date:'2032-04-10',suggested:'2032-04-09',source:slot})
  assert.equal(t.due,undefined)
  for(const changed of [{due:day},{deadline:'2032-04-09'},
    {ticket:{status:'received'}},{ticket:{pending:'Please wait'}},
    {outstanding:['Another step.'],carry:[{role:'action',source:'Another step.'}]}]){
    assert.equal(nextFor({...t,...changed},day,now-2*86400000).reviewDate,undefined)
  }
  assert.equal(actionOwner(upcoming),'You')
  const waiting={...t,stage:'Waiting',ticket:{status:'received'},reply:null,checked:[]}
  assert.equal(actionOwner(nextFor(waiting,day)),'Office')
  const need=task(id,slot.replace(' from 10 AM to 1 PM',''))
  assert.equal(actionOwner(nextFor(need,day)),'Clarification needed')
  const rows=brief([waiting,t],day,now-2*86400000)
  assert.equal(rows[0].t,t)
  assert.match(rows[0].hint.text,/pack|original/i)
})
test('a visitor can ask for missing information in Tamil or Hindi with the exact counter and date',async()=>{
  const {pickupQuestion}=await import('../web/core/pickup.mjs')
  const {answerStatus}=await import('../web/core/thread.mjs')
  const t=task(id,slot.replace(' from 10 AM to 1 PM',''))
  const view=pickup(t,now)
  const original=structuredClone(t)
  for(const [lang,question,pattern] of [
    ['ta','இப்போது அலுவலகம் போகலாமா?',/எந்த நேரத்தில்/],
    ['hi','लेने कब आऊँ?',/किस समय/],
    ['en','office ku ippo polama?',/pickup hours/],
  ]){
    const words=pickupQuestion(view,lang)
    assert.match(words,pattern)
    assert.match(words,/Window 3/)
    assert.match(words,/10 April 2032/)
    assert.match(answerStatus(question,t,'2032-04-10'),pattern)
  }
  const wrong=task(slot,slot.replace('Window 3','Counter 4'))
  assert.doesNotMatch(answerStatus('When can I pick it up?',wrong,'2032-04-10'),/Counter 4|Window 3|2032/)
  assert.deepEqual(t,original)
  assert.equal(pickupQuestion(pickup(task(id,slot),now),'ta'),'')
})
test('previewing or abandoning an example creates no empty task, and a stale review cannot be applied to another task',async()=>{
  const {samplePickup}=await import('../web/core/pickup.mjs')
  let data
  const options={storage:{getItem:()=>data,setItem:(_,s)=>{data=s}}}
  const call=createDemoAdapter(options).taskCommand
  const input={text:samplePickup()}
  const draft=await call('pickup_example',input)
  assert.equal(draft.items.length,0)
  assert.equal(data,undefined)
  await call('discard')
  const restored=createDemoAdapter(options)
  const review=await restored.taskCommand('pickup_example',input)
  await assert.rejects(restored.taskCommand('accept',{preview:draft.proposal.preview}))
  const roles=['document','condition','action']
  const commit=()=>restored.taskCommand('accept',{preview:review.proposal.preview,roles})
  const saved=await commit()
  assert.equal(saved.items.length,1)
  assert.equal(saved.items[0].reply.source,input.text)
  assert.equal(saved.version,1)
  await assert.rejects(commit())
  await assert.rejects(restored.taskCommand('pickup_example',input))
})
test('a conflicting server clock holds the visit, including an unsaved packing preview',()=>{
  const t={...task(id,slot),clockSkew:true}
  for(const check of [pickup(t,now),pickup(t,now,t.packing)]){
    assert.equal(check.state,'verify')
    assert.match(check.title,/clock/)
    assert.ok(!check.place&&!check.hours)
  }
})
