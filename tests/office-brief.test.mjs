import test from 'node:test'
import assert from 'node:assert/strict'
import { registerCSV } from '../web/office-brief.js'

function data(){
  return {as_of:'2027-01-12',requests:[{ref:'R1',revision:3,office_status:'needs information',
    owner:'requester',next_action:'review_reply',application_deadline:'2027-01-12',
    promise_dates:['2027-01-13'],conflicts:[],student_completion:'not_shared',source:'R1/E2',
    requirements:[{action:'bring_signed_slip',condition:'if_collecting_for_another',source:'R1/E2/L1'}],
    pickup:{changes:[{from:3,to:5,source:'R1/E3'}]},body:'never include this'}]}
}

test('one register row per request with source and condition, no free text',()=>{
  const csv=registerCSV(data())
  assert.equal(csv.trim().split('\r\n').length,2)
  assert.match(csv,/bring_signed_slip if_collecting_for_another R1\/E2\/L1/)
  assert.match(csv,/3 to 5 R1\/E3/)
  assert.doesNotMatch(csv,/never include/)
})

test('fail closed on formula, separators, extra lines and non-ASCII cells',()=>{
  for(const value of ['=1+2','-22+5','@address',' A','1\n=foo','x"','x,','\t12','\u202efoo']){
    const sample=data()
    sample.requests[0].ref=value
    assert.throws(()=>registerCSV(sample))
  }
})

test('register keeps pickup timing, conditional evidence and separate revisions',()=>{
  const sample=data()
  const row=sample.requests[0]
  row.requirements[0].also_at=['R1/E2/L3']
  row.pickup.instructions=[{window:3,day:'2027-01-14',opens_ist:'10:30',closes_ist:'13:00',source:'R1/E2/L2'}]
  row.promise_sources=[{date:'2027-01-13',source:'R1/E2/L4'}]
  const csv=registerCSV(sample)
  assert.match(csv,/Window 3 on 2027-01-14 10:30 to 13:00 IST R1\/E2\/L2/)
  assert.match(csv,/R1\/E2\/L1 R1\/E2\/L3/)
  assert.match(csv,/2027-01-13 R1\/E2\/L4/)
  row.pickup.instructions[0].opens_ist='=2+3'
  assert.throws(()=>registerCSV(sample))
})
