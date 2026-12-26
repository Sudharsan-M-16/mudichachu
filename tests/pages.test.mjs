import test from 'node:test'
import assert from 'node:assert/strict'
import {start,step,message,conflicts,restore,reminder} from '../site/story.mjs'
test('approval is revision specific',()=>{
 const a=start('certificate')
 assert.throws(()=>message(a))
 let b=step(step(a,'inspect'),'confirm')
 assert.throws(()=>message(b))
 b=step(b,'approve')
 assert.match(message(b),/9 April 2032/)
 b=step(b,'correct')
 assert.equal(b.day,9)
 assert.throws(()=>message(b))
 b=step(b,'apply')
 assert.equal(b.day,12)
 assert.throws(()=>message(b))
 const c=step(b,'approve')
 assert.match(message(c),/18 March 2032[^]*12 April 2032/)
 assert.doesNotMatch(message(c),/9 April/)
 assert.throws(()=>message(step(c,'nudge')))
})
test('source choice is mandatory',()=>{
 const a=step(start('notice'),'inspect')
 assert.throws(()=>step(a,'confirm'))
 for(const [choice,day] of [['mine',15],['notice',12]])assert.equal(step(step(a,choice),'confirm').day,day)
})
test('role comparison beats date set equality',()=>{
 const dates=['18 March 2032','9 April 2032']
 assert.equal(conflicts(dates).length,0)
 assert.equal(conflicts(dates.reverse()).length,2)
})
test('storage only accepts replayable transitions',()=>{
 let a=start('expense')
 for(const op of ['inspect','confirm','approve','wait','reply'])a=step(a,op)
 assert.throws(()=>step(a,'nudge'))
 assert.throws(()=>step(a,'complete'))
 a=step(step(a,'check'),'complete')
 assert.deepEqual(restore(JSON.stringify([a])),[a])
 for(const o of [{...a,html:'<script>'},{...a,day:3},{...a,history:['approve']}])assert.throws(()=>restore(JSON.stringify([o])))
})
test('calendar rejects malformed dates',()=>{
 assert.match(reminder('2032-04-12'),/DTSTART;VALUE=DATE:20320412/)
 for(const d of ['2032-02-31','2032-04-01\nURL:bad'])assert.throws(()=>reminder(d))
})
test('recovery requires a scalar task id and valid durable dates',()=>{
 assert.throws(()=>start(['certificate']))
 assert.throws(()=>reminder('0000-02-01'))
})

test('leave clarification never inherits academic facts and all earlier stories restore',async()=>{
  const {cases,facts,tamil}=await import('../web/core/demo-story.mjs')
  const old=['certificate','notice','expense','letter'].map(start)
  assert.deepEqual(restore(JSON.stringify(old)),old)
  const t=['inspect','confirm','approve'].reduce(step,start('leave'))
  assert.deepEqual(facts(t),[])
  assert.match(message(t),/HR Team/)
  assert.match(message(t),/planned leave/)
  assert.doesNotMatch(message(t),/internship|203[0-9]|bonafide/i)
  assert.match(tamil(t),/விடுப்பு/)
  const all=[...old,t]
  assert.equal(Object.keys(cases).length,all.length)
  assert.deepEqual(restore(JSON.stringify(all)),all)
  const response=['wait','reply','respond','approve'].reduce(step,t)
  assert.match(message(response),/signed leave form/i)
})
