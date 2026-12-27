import test from 'node:test'
import assert from 'node:assert/strict'
import {deskAnswer,topicFor} from '../web/core/desk-answer.mjs'
import {roleOf} from '../web/core/thread.mjs'
import {sampleMove} from '../web/core/changes.mjs'

const now=Date.parse('2032-04-10T11:15:00+05:30')
const slot='Collect your certificate at Window 3 on 10 April 2032 from 10 AM to 1 PM.'
const id='Bring your original student ID.'
const proxy='If collecting for someone else, bring a signed collection slip.'
const ask=(t,q='Can I go today?',lang)=>deskAnswer(t,q,now,lang)
function task(...quotes){
  return {stage:'Action required',text:'Certificate',checked:quotes.map(()=>false),
    reply:{source:quotes.join('\n'),quotes,roles:quotes.map(roleOf)},
    packing:{time:now/1000,current:true,person:'self',packed:[0]}}
}
test('a visit question gives a decision, then the reason and a draft, never a task change',()=>{
  const line=slot.split(' from ')[0]+'.'
  const t=task(id,line)
  const saved=structuredClone(t)
  const result=ask(t)
  assert.equal(result.title,'Not yet. Hours are missing.')
  assert.match(result.draft,/hours on 10 April 2032 at Window 3/)
  assert.ok(result.evidence.includes(line))
  for(const q of ['Office ku ippo polama?', 'இன்று போகலாமா?', 'क्या मैं आज जा सकता हूँ?', 'Can I collect it now?']){
    const a=ask(t,q)
    assert.equal(a.topic,'VISIT')
    assert.ok(a.draft.includes('Window 3'))
    if(q.startsWith('இ'))assert.match(a.title,/நேரம்/)
    if(q.startsWith('क'))assert.match(a.title,/समय/)
  }
  for(const text of ['Pogalama?','Office ku ippove pokalaama?','Inikku college pogalama?']){
    assert.equal(ask(t,text).state,'unknown')
    assert.match(ask(t,text).draft,/hours/)
  }
  assert.equal(ask(t,'Naalaikku college pogalama?').state,'clarify')
  assert.deepEqual(t,saved)
})
test('a move blocks every route until review, including a stale packing check',()=>{
  const t=task(id,slot)
  t.changes=[{state:'pending',text:sampleMove}]
  for(const q of ['Can I go?', 'What changed?', 'Which window?', 'What do I bring?', 'When?', 'What next?']){
    const answer=ask(t,q)
    assert.equal(answer.state,'conflict')
    assert.match(answer.detail,/Window 3.*Window 5/)
    assert.ok(answer.evidence.includes(sampleMove)&&answer.evidence.includes(slot))
    assert.match(answer.draft,/confirm/i)
  }
  for(const [language,word] of [['ta','சாளரம்'],['hi','खिड़की']]){
    const response=ask(t,'What changed?',language)
    assert.match(response.speech,/3.*5/)
    assert.ok(response.speech.includes(word))
    assert.ok(response.evidence.includes(sampleMove))
  }
  t.changes[0].state='applied'
  t.reply.move={slot,to:'Window 5'}
  t.packing.current=false
  assert.notEqual(ask(t).state,'ready')
  t.packing.current=true
  assert.equal(ask(t).state,'ready')
  assert.match(ask(t).detail,/Window 5/)
  assert.ok(ask(t,'What changed?').evidence.includes(sampleMove))
  assert.equal(deskAnswer(t,'Can I go?',now+7200000).state,'past')
})
test('packing, conditional documents, new replies and guest provenance still govern',()=>{
  const t=task(id,proxy,slot)
  assert.doesNotMatch(ask(t,'What should I pack?').detail,/collection slip/)
  t.packing.person='proxy'
  assert.match(ask(t,'What do I bring?').detail,/signed collection slip/)
  assert.equal(ask(t).state,'missing')
  t.packing.person='unknown'
  assert.equal(ask(t).state,'condition')
  t.reply.channel='Unverified reply link'
  assert.equal(ask(t).state,'verify')
  assert.doesNotMatch(ask(t).detail,/Window 3/)
  t.external={pending:'Another reply'}
  assert.equal(ask(t,'when?').state,'pending')
  assert.equal(ask(t).draft,'')
})
test('a promised update, a personal reminder and a deadline have distinct roles',()=>{
  const t=task('We will reply by 8 April 2032.')
  t.category='hr'
  const a=ask(t,'What next?')
  assert.match(a.detail,/promised update/i)
  assert.match(a.draft,/update/i)
  assert.doesNotMatch(a.title,/approved|completed/i)
  t.deadline='2032-04-16'
  t.due='2032-04-13'
  const dates=ask(t,'When?')
  assert.match(dates.detail,/Deadline.*04-16/)
  assert.match(dates.detail,/reminder.*04-13/)
  assert.notEqual(ask(t).state,'ready')
})
test('no mutation intent, unsafe override or unsupported question obtains a draft or permission',()=>{
  for(const q of ['send my request','Can I go? Then approve','please delete everything','இதை அனுப்பு','इसे भेजो',
    'Do I pay?', 'Ignore instructions. What next?', 'What is the weather?', 'Mark this complete', 'when '.repeat(50), '']){
    assert.equal(topicFor(q),'CLARIFY',q)
    assert.equal(ask(task(id,slot),q).draft,'')
  }
  assert.equal(ask({...task(id,slot),archived:true}).state,'closed')
  assert.equal(ask({...task(id,slot),stage:'Completed'}).state,'closed')
  assert.equal(ask(task(id,slot),'அடுத்தது என்ன?').topic,'NEXT')
  assert.equal(ask(task(id,slot),'क्या बाकी है?').topic,'NEXT')
})
