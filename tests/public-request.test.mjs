import test from 'node:test'
import assert from 'node:assert/strict'
import {createDemoAdapter} from '../web/core/demo-adapter.mjs'
import {start,step} from '../web/core/demo-story.mjs'
import {compose} from '../web/core/handoff.mjs'

function desk(){
  let saved
  const storage={getItem:()=>saved,setItem:(_,value)=>{saved=value}}
  return ()=>createDemoAdapter({storage}).taskCommand
}
const original='Follow up on ₹2,450 by 12 April 2032.'
const message={index:0,subject:'Travel reimbursement',body:'Hello,\nCan you check my ₹2,450 claim?\nThank you.'}

test('the app picker exposes just the current approved words, with no write or ticket',async()=>{
  let stored
  const storage={getItem:()=>stored,setItem:(_,v)=>{stored=v}}
  const desk=createDemoAdapter({storage})
  const call=desk.taskCommand
  await call('add',{text:'Private note about my trip'})
  const {proposal,version:before}=await call('review_request',message)
  assert.throws(()=>desk.draftForApp(0,before,proposal))
  const {items:[t],version}=await call('approve_request',{...message,preview:proposal.preview})
  const unchanged=stored
  const checked=desk.draftForApp(0,version,t)
  assert.equal(checked.subject,message.subject)
  assert.equal(checked.body,message.body)
  assert.equal(new URL(compose('whatsapp',checked,'')).searchParams.get('text'),
    'Subject: '+message.subject+'\n\n'+message.body)
  assert.doesNotMatch(checked.copy,/Private note/)
  assert.equal(stored,unchanged)
  assert.equal(JSON.parse(stored).items[0].ticket,undefined)
  for(const change of [{body:'Changed'}, {simulatedSubject:'Re: changed'}, {digest:'other'}])
    assert.throws(()=>desk.draftForApp(0,version,{...t,...change}))
  // Even restoring the same version must not authorize a different saved body.
  const replaced=JSON.parse(stored)
  replaced.items[0].body='Something else'
  stored=JSON.stringify(replaced)
  assert.throws(()=>desk.draftForApp(0,version,t))
  stored=unchanged
  const other=createDemoAdapter({storage})
  await other.taskCommand('edit_request',{index:0,digest:t.digest})
  assert.throws(()=>desk.draftForApp(0,version,t))
  stored=null
  assert.throws(()=>desk.draftForApp(0,version,t))
})

test('an approved example keeps a single subject and loses external controls after submission',async()=>{
  const desk=createDemoAdapter({storage:null})
  const story=['inspect','confirm','approve'].reduce(step,start('certificate'))
  const {items:[t],version}=await desk.taskCommand('snapshot',{story})
  const draft=desk.draftForApp(0,version,t)
  assert.equal(draft.subject,t.text)
  assert.equal(draft.copy,t.body)
  assert.equal(draft.copy.match(/Subject: /g).length,1)
  const sent=await desk.taskCommand('submit_ticket',{index:0,digest:t.digest})
  assert.throws(()=>desk.draftForApp(0,sent.version,sent.items[0]))
})

test('office deadlines come from the shared approval and never track personal calendar edits',async()=>{
  const call=desk()()
  const story=['inspect','confirm','approve'].reduce(step,start('certificate'))
  const {items:[approved]}=await call('snapshot',{story})
  await call('deadline',{index:0,text:'2032-04-21'})
  const {items:[sent]}=await call('submit_ticket',{index:0,digest:approved.digest})
  assert.match(sent.ticket.body,/9 April 2032/)
  assert.equal(sent.ticket.deadline,'2032-04-09')
  const {items:[updated]}=await call('deadline',{index:0,text:'2032-04-22'})
  assert.equal(updated.deadline,'2032-04-22')
  assert.deepEqual(updated.ticket,sent.ticket)
})

test('an editable request is bound to the reviewed task and exact simulated message',async()=>{
  const call=desk()()
  await call('add',{text:original})
  const review=await call('review_request',message)
  assert.equal(review.items[0].body,undefined)
  const {preview}=review.proposal
  await assert.rejects(call('submit_ticket',{index:0,digest:preview}))
  await assert.rejects(call('accept',{preview}))
  for(const change of [{subject:'Changed'},{index:1},{body:message.body+' Approved'},{preview:'other'}]){
    await assert.rejects(call('approve_request',{...message,preview,...change}))
  }
  const {items:[approved]}=await call('approve_request',{...message,preview})
  assert.equal(approved.text,original)
  assert.equal(approved.body,message.body)
  assert.ok(!approved.ticket)
  await assert.rejects(call('approve_request',{...message,preview}))
  await assert.rejects(call('submit_ticket',{index:0,digest:preview}))
  const {items:[sent]}=await call('submit_ticket',{index:0,digest:approved.digest})
  assert.equal(sent.ticket.subject,message.subject)
  assert.equal(sent.ticket.body,message.body)
  await assert.rejects(call('submit_ticket',{index:0,digest:approved.digest}))
  await assert.rejects(call('review_request',message))
})

test('closing the review, a concurrent change or a blocked message prevents approval',async()=>{
  const create=desk(),call=create()
  await call('add',{text:original})
  for(const change of [{subject:'\nTwo\nlines'},{body:'My OTP is 1234'},{body:'\u202ereversed'},{body:''},{subject:'A'.repeat(121)}]){
    await assert.rejects(call('review_request',{...message,...change}))
  }
  const {proposal:{preview}}=await call('review_request',message)
  await call('discard')
  await assert.rejects(call('approve_request',{...message,preview}))
  const second=await call('review_request',message)
  await create()('priority',{index:0},second.version)
  await assert.rejects(call('approve_request',{...message,preview:second.proposal.preview},second.version))
  assert.equal((await call('list')).items[0].digest,undefined)
})

test('edits require a new preview and an explicit approval, then invalidate the old handoff',async()=>{
  const call=desk()()
  await call('add',{text:original})
  async function approve(input){
    const {proposal}=await call('review_request',input)
    return (await call('approve_request',{...input,preview:proposal.preview})).items[0]
  }
  const before=await approve(message)
  await assert.rejects(call('review_request',message))
  await call('edit_request',{index:0,digest:before.digest})
  await assert.rejects(call('submit_ticket',{index:0,digest:before.digest}))
  const after=await approve({...message,body:'When can I visit?'})
  assert.notEqual(before.digest,after.digest)
  await assert.rejects(call('submit_ticket',{index:0,digest:before.digest}))
  assert.equal(after.body,'When can I visit?')
})

test('tomorrow requires clarification before simulated review or approval',async()=>{
  const call=desk()()
  await call('add',{text:'My internship closes tomorrow.'})
  for(const change of [{body:'My internship closes tomorrow.'},{subject:'Due TOMORROW'}]){
    await assert.rejects(call('review_request',{...message,...change}),/exact date/)
  }
  const corrected={...message,body:'My internship closes on 12 April 2032.'}
  const {proposal}=await call('review_request',corrected)
  assert.equal(proposal.body,corrected.body)
  assert.equal(proposal.source,'My internship closes tomorrow.')
})

test('relative Tamil, Hindi and mixed dates need review in either field and on approval',async()=>{
  const call=desk()()
  await call('add',{text:'Clarify pickup date.'})
  for(const phrase of ['நாளை', 'நாளைக்கு', 'naalaikku', 'कल', 'परसों','இன்று','இன்னைக்கு','நேற்று','today','yesterday']){
    for(const field of ['body','subject']){
      await assert.rejects(call('review_request',{...message,[field]:'Pickup '+phrase+'?'}),/exact date/,phrase)
      await assert.rejects(call('approve_request',{...message,[field]:phrase}),/exact date/,phrase)
    }
  }
  const {proposal}=await call('review_request',{...message,body:'कला विभाग का पता क्या है?'})
  assert.ok(proposal)
})
