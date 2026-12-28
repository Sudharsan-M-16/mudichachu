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
