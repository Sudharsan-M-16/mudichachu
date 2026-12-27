import test from 'node:test'
import assert from 'node:assert/strict'
import {counterTurns} from '../web/core/counter-turns.mjs'
const facts=[{role:'request_date',value:'2027-02-06'},{role:'application_deadline',value:'2027-02-20'}]
const t={stage:'Action required',text:'private',body:'personal',facts,reply:{source:'secret',quotes:['private']}}
test('each practice exchange keeps speakers separate, never reads unrelated task material',()=>{
  for(const language of ['ta','hi']){
    const turns=counterTurns(t,language)
    assert.deepEqual(turns.map(x=>x.key),['request_date','documents','written'])
    assert.equal(turns[0].value,'2027-02-06')
    for(const turn of turns){
      assert.match(turn.office.translation,language==='ta'?/\p{Script=Tamil}/u:/\p{Script=Devanagari}/u)
      assert.match(turn.requester.translation,language==='ta'?/\p{Script=Tamil}/u:/\p{Script=Devanagari}/u)
      assert.match(turn.office.en,/\?$/)
      assert.equal(turn.requester.en.includes('approved'),false)
    }
    assert.doesNotMatch(JSON.stringify(turns),/personal|private|secret|2027-02-20/)
  }
  assert.deepEqual(counterTurns(t,'xx'),[])
})
test('no substitutions for duplicate dates, conflicting notices, wrong amount roles or unapproved amounts',()=>{
  const money={role:'amount',value:245050}
  const date=facts[0]
  for(const input of [{facts:[date,date]},{facts:[date],body:''},{facts:[date],carry:[{conflict:true}]},
    {facts:[money],category:'hr'},{facts:[{...date,value:'2027-02-30'}]},
    {ticket:{pending:'Changed'},facts:[date]},{external:{pending:true}},{facts:[facts[1]]}]){
    assert.deepEqual(counterTurns({...t,...input},'hi').map(x=>x.key),['documents','written'])
  }
  const story={...t,facts:[money],category:'finance'}
  const [first]=counterTurns(story,'ta')
  assert.equal(first.key,'amount')
  assert.equal(first.value,'₹2,450.50')
  assert.ok(first.office.en.includes('claim'))
  assert.ok(!first.requester.translation.includes('₹'))
})
