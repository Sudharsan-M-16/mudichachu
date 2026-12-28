import test from 'node:test'
import assert from 'node:assert/strict'
import {requirements,inspect,reviewState,handover} from '../web/core/recheck.mjs'
const task=(source,extra={})=>({
  stage:'Action required',reply:{source,quotes:source.split('\n')},
  checked:source.split('\n').map(()=>false),...extra,
})
const reply='Your claim was returned because the receipt is missing.\nPlease attach the original receipt.\nPlease sign and resubmit the claim form.'
test('a returned claim points to the exact reason and two corrections without assuming eligibility',()=>{
  const t=task(reply)
  const view=requirements(t)
  assert.equal(view.reason,reply.split('\n')[0])
  assert.equal(view.returned,true)
  assert.deepEqual(view.items.map(r=>r.key),['receipt','signature'])
  assert.equal(view.items[0].line,reply.split('\n')[1])
  assert.match(view.items[0].label,/original/i)
  assert.equal(reviewState(view,{}).pending.length,2)
  assert.equal(reviewState(view,{0:'checked',1:'checked'}).title,'Personal checks recorded')
  assert.ok(t.checked.every(b=>!b))
  assert.equal(t.stage,'Action required')
})
test('keep the condition visible until a person decides whether it applies',()=>{
  const t=task('Please send the signed leave form.\nIf your dates have changed, please attach the updated schedule.')
  const v=requirements(t)
  assert.equal(v.items.length,2)
  assert.equal(v.items[1].conditional,true)
  assert.equal(reviewState(v,{0:'checked'}).pending.length,1)
  assert.equal(reviewState(v,{0:'checked',1:'outside'}).pending.length,0)
  assert.equal(reviewState(v,{0:'outside',1:'outside'}).pending.length,1)
  assert.ok(!Object.hasOwn(t,'draft'))
})
test('a return can be final or qualified, the office decides what is allowed',()=>{
  for(const source of ['Claim rejected.','You may resubmit the form.','Do not sign the form.',
    'Please attach an original receipt only if the office approves.',
    'If it is late, do not provide a signed copy.','உங்கள் விண்ணப்பம் நிராகரிக்கப்பட்டது.']){
    const v=requirements(task(source,{ticket:{status:'rejected'}}))
    assert.equal(v.returned,true)
    assert.ok(v.hold)
    assert.match(v.question,/whether|reason/i)
    assert.equal(v.items.length,0)
  }
})
test('current plus older active requirements keep provenance, conflicts, omissions and guest boundaries',()=>{
  const t=task('Please sign and resubmit the claim form.',{
    outstanding:['Please attach the original receipt.'],
    carry:[{source:'Please attach the original receipt.',channel:'Pasted notice',role:'document'}],
  })
  let v=requirements(t)
  assert.equal(v.items[1].channel,'Pasted notice')
  assert.equal(v.hold,'')
  for(const change of [{conflict:true},{channel:'Unverified reply link'},{source:'If approved.\nPlease attach the original receipt.'}]){
    v=requirements({...t,carry:[{...t.carry[0],...change}]})
    assert.ok(v.hold)
    assert.notEqual(reviewState(v,{0:'checked',1:'checked'}).title,'Personal checks recorded')
  }
  assert.equal(requirements({...t,ticket:{pending:'Updated reply'}}),null)
  assert.equal(requirements({...t,stage:'Completed'}),null)
  assert.notEqual(requirements({...t,reply:{...t.reply,source:'Do not come.\n'+t.reply.source}}).hold,'')
  assert.ok(requirements(task('Please attach the original receipt.\nPlease attach a copy of the receipt.')).hold)
})
test('a labelled value can suggest a field to inspect, never prove a signature, original or delivery',()=>{
  const s='Claim amount: ₹2,450.00\nReceipt number: ____\nSignature: unsigned'
  assert.equal(inspect('receipt',s).state,'blank')
  assert.equal(inspect('signature',s).state,'blank')
  assert.equal(inspect('signature','Signature: No').state,'blank')
  assert.equal(inspect('signature','Manager signature: J').state,'absent')
  assert.equal(inspect('signature','Signature: J').state,'possible')
  assert.equal(inspect('receipt','No receipt: attached').state,'absent')
  assert.equal(inspect('receipt','Receipt: attached\nReceipt: pending').state,'multiple')
  assert.equal(inspect('receipt','Receipt: not attached').state,'blank')
  assert.equal(inspect('amount',s,245000).state,'same')
  assert.equal(inspect('amount',s,2450).state,'different')
  assert.equal(inspect('amount','Processing fee: ₹2,450',245000).state,'absent')
  for(const odd of ['₹2,45.00','2450 USD','₹02450','₹2,450.000','-2450','2450 / 5000']){
    assert.equal(inspect('amount','Claim amount: '+odd,245000).state,'unclear')
  }
  assert.equal(inspect('amount','Claim amount: 2450',245000).state,'unclear')
  assert.equal(inspect('amount','Claim amount: INR 2450',null).state,'possible')
  assert.equal(inspect('amount','Claim amount: २,४५० रुपये',245000).state,'unclear')
})
test('handover separates urgent questions from pending reviews, omits drafts and private fields',()=>{
  const e=(status,text='')=>({status,text,time:1800000000})
  const one={id:'q',status:'seen',events:[e('question','Can I use a copy?'),e('seen')],deadline:'2032-04-05',
     text:'PRIVATE',body:'DO NOT REPEAT THE BODY',draft:'PRIVATE',facts:[{line:'PRIVATE'}]}
  const rows=handover([one,{...one,id:'p',awaiting_review:true,status:'resolved'},
    {...one,id:'r',status:'rejected',events:[e('rejected','Declined')]},
    {...one,id:'l',status:'received',deadline:'2032-04-03',events:[e('received')]},
    {...one,id:'m',status:'needs information',events:[e('needs information','Please attach the receipt.')]}],
    '2032-04-05')
  assert.deepEqual(rows.map(r=>r.id),['l','q','m','p','r'])
  assert.match(rows[0].when,/past/)
  assert.match(rows[1].when,/today/)
  assert.equal(rows[1].evidence,'Can I use a copy?')
  assert.deepEqual(rows.map(r=>r.who),['Office','Office','Requester','Requester','Decided'])
  assert.ok(!/PRIVATE|DO NOT/.test(JSON.stringify(rows)))
})
test('warnings, excerpts, omissions and negation cannot become a return or a green check',()=>{
  for (const text of ['Please sign and resubmit the claim form.','Your claim was not returned.',
    'If you miss this date, the form will be returned.','Your receipt was returned.']){
    const v=requirements(task(text+'\nPlease attach the original receipt.'))
    assert.equal(v.returned,false)
    assert.equal(v.reason,'')
  }
  const v=requirements(task(reply,{reply:{source:reply,quotes:['Please attach the original receipt.']}}))
  assert.match(v.hold,/complete/i)
  const partial=requirements(task(reply,{reply:{source:'Do not attach the original receipt.',quotes:['attach the original receipt.']}}))
  assert.equal(partial.items.length,0)
  assert.ok(partial.hold)
  const uncertain=requirements(task(reply,{reply:{source:reply,quotes:reply.split('\n'),kind:'unclear'}}))
  assert.ok(uncertain.hold)
  assert.equal(requirements(task(reply,{ticket:{status:'seen'}})),null)
})
test('form discrepancies outrank personal selections, and a fee is a different role',()=>{
  const view=requirements(task(reply))
  const ready={0:'checked',1:'checked'}
  for(const input of ['Receipt: ____','Signature: unsigned','Claim amount: ₹450',
    'Amount claimed: ₹2,450\nClaim amount: ₹3,450','Claim amount: 2450']){
    const result=reviewState(view,ready,input,245000)
    assert.notEqual(result.title,'Personal checks recorded')
    assert.ok(result.question)
  }
  assert.equal(reviewState(view,ready,'Fee: ₹40\nSignature: <tag>\nClaim amount: ₹2,450',245000).title,'Personal checks recorded')
  assert.match(reviewState(view,ready,'Claim amount: ₹5',245000).question,/amount/)
  assert.equal(reviewState(view,ready,'Processing fee: ₹40',245000).amount,'absent')
})

test('handover distinguishes an overdue promise, a changed counter and a requester decision',()=>{
  const item=(id,text,status='resolved')=>({id,status:'resolved',events:[{text,status}],version:4})
  const promise='We will respond by 3 April 2032.'
  const changed='Certificate pickup has moved from Window 3 to Window 5.'
  const items=[item('past',promise),item('conditional','If eligible, '+promise),
    item('changed',changed,'pickup update'),item('invalid','We will reply by 31 April 2032.'),
    item('today','We will reply by 5 April 2032.')]
  const before=structuredClone(items)
  const rows=handover(items,'2032-04-05')
  const find=id=>rows.find(r=>r.id===id)
  assert.equal(rows[0].who,'Office')
  assert.equal(find('past').evidence,promise)
  assert.match(find('past').next,/past/)
  assert.equal(find('today').who,'Office')
  assert.equal(find('today').promise,'2032-04-05')
  assert.equal(find('invalid').who,'Decided')
  assert.equal(find('conditional').who,'Decided')
  assert.equal(find('changed').evidence,changed)
  assert.equal(find('changed').who,'Requester')
  assert.deepEqual(items,before)
})
