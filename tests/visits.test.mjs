import test from 'node:test'
import assert from 'node:assert/strict'
import {sharedWindow,eligibleVisit} from '../web/core/visits.mjs'
import {roleOf} from '../web/core/thread.mjs'
const instant=Date.parse('2027-01-07T10:50:30+05:30')
const one=(where='Window 3',start='10 AM',end='12 PM',day='7 January 2027')=>{
  const quotes=['Bring your original student ID.','If collecting for someone else, bring a signed collection slip.',
    'Collect your certificate at '+where+' on '+day+' from '+start+' to '+end+'.']
  return {text:'Certificate at '+where,stage:'Action required',reply:{quotes,source:quotes.join('\n'),roles:quotes.map(roleOf)},
    checked:quotes.map(()=>false),packing:{time:Math.floor(instant/1000),person:'self',current:true,packed:[0]}}
}
const compare=(tasks,n=35,same=true,when=instant)=>sharedWindow(tasks,n,same,when)
test('two packed tasks keep their own evidence and separate collection requirements',()=>{
  const a=one(), b=one('Desk B3','11 AM','1 PM')
  b.packing={...b.packing,person:'proxy',packed:[0,1]}
  const original=structuredClone([a,b])
  const result=compare([a,b])
  assert.equal(result.state,'overlap')
  assert.equal(result.minutes,60)
  assert.equal(result.hours,'11 AM – 12 PM IST')
  assert.equal(result.day,'2027-01-07')
  assert.deepEqual(result.stops.map(i=>i.documents.length),[1,2])
  assert.equal(result.stops[1].documents[1],b.reply.quotes[1])
  assert.equal(result.stops[0].source,a.reply.quotes[2])
  assert.deepEqual([a,b],original)
})
test('the minimum includes the user’s own time between desks and any waiting',()=>{
  const a=one(), b=one('Counter 1','10:30 AM','11:20 AM')
  assert.equal(compare([a,b],30).state,'short')
  assert.equal(compare([a,b],29).minutes,29)
  assert.equal(compare([a,b],29).hours,'10:51 AM – 11:20 AM IST')
  assert.equal(compare([a,b],1,false).state,'location')
  for(const bad of [null,-1,0,0.5,721,NaN,'35'])assert.equal(compare([a,b],bad).state,'duration')
  assert.equal(compare([a,a]).state,'choose')
  assert.equal(compare([a]).state,'choose')
  assert.equal(compare([a,b],5,true,Date.parse('2027-01-07T11:20:00+05:30')).state,'check')
})
test('never group conflicting, unavailable or completed pickups, even with matching locations',()=>{
  const a=one()
  const changed=[{stage:'Completed'},{archived:true},{checked:[true,true,true]},
    {ticket:{pending:'Please wait'}},{reply:{...a.reply,channel:'Unverified reply link'}},
    {ticket:{status:'received'}},{external:{pending:true}},{packing:null},
    {packing:{...a.packing,person:'proxy'}},{packing:{...a.packing,current:false}},
    {packing:{...a.packing,time:a.packing.time-86400}},{follow_up:{offer:'status'}},
    {reply:{...a.reply,source:a.reply.source+'\nWait until we call.'}}]
  for(const change of changed)assert.equal(compare([one(),{...a,...change}]).state,'check',JSON.stringify(change))
  assert.equal(eligibleVisit({...a,stage:'Cancelled'}),false)
  assert.equal(eligibleVisit({...a,checked:[false,false,true]}),false)
  assert.equal(eligibleVisit(a),true)
  assert.equal(compare([a,one('Room 3','12 PM','2 PM')]).state,'separate')
  assert.equal(compare([a,one('Room 3','11 AM','2 PM','8 January 2027')]).state,'days')
  assert.equal(compare([a,one('Desk 3','11 AM','12 PM'),one('Room 3','11:30 AM','3 PM')]).state,'short')
})
