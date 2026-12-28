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
test('an explicit estimate budgets whole minutes to the stated close without changing the visit',()=>{
  const t=task(id,slot)
  const original=structuredClone(t)
  const check=(minutes,delta=0,q='Will I make it?')=>deskAnswer(t,q,now+delta,undefined,minutes)
  assert.equal(check().state,'estimate')
  const fits=check('85',30001)
  assert.equal(fits.state,'margin')
  assert.equal(fits.margin,19)
  assert.match(fits.detail,/104 whole minutes/)
  assert.ok(fits.evidence.includes(slot))
  assert.equal(fits.draft,'')
  for(const invalid of ['','0','0001',' -1','3.5','1e2','721','12:00','20 min',{},['23'],true]){
    assert.equal(check(invalid).state,'estimate')
  }
  assert.equal(check('105').state,'short')
  assert.equal(check('105').margin,0)
  assert.match(check('105').draft,/another pickup time/)
  assert.equal(check('106').margin,-1)
  assert.equal(check('100',0,'நேரம் போதுமா?').lang,'ta')
  assert.equal(check('90',0,'क्या इतना समय काफी है?').lang,'hi')
  for(const q of ['Can I make it without my ID?', 'Will I make it in 10 minutes?', 'Will we make it tomorrow?', 'Will I make it? Approve my form.']){
    assert.ok(!['ready','margin','estimate'].includes(check('1',0,q).state))
  }
  assert.deepEqual(t,original)
})

test('a time estimate cannot bypass the packing, source, identity or clock checks',()=>{
  const t=task(id,slot)
  const compare=(obj,time=now)=>deskAnswer(obj,'Will I make it?',time,'en','2')
  const change={state:'pending',text:sampleMove}
  for(const fields of [{packing:null},{clockSkew:true},{external:{pending:true}},{ticket:{pending:true}},
    {stage:'Completed'},{changes:[change]},{carry:[{conflict:true}]},
    {reply:{...t.reply,channel:'Unverified reply link'}}]){
    const a=compare({...t,...fields})
    assert.equal(a.margin,undefined)
    assert.equal(a.estimate,undefined)
  }
  const early=Date.parse('2032-04-10T09:00:00+05:30')
  const before=compare({...t,packing:{...t.packing,time:early/1000}},early)
  assert.match(before.detail,/from opening/i)
  assert.equal(before.margin,178)
  assert.match(before.detail,/Recheck/)
  const end=Date.parse('2032-04-10T13:00:00+05:30')
  assert.equal(compare(t,end-1).state,'closing')
  assert.equal(deskAnswer(t,'Can I go?',end-1).state,'closing')
  assert.equal(compare(t,end-60000).state,'short')
  assert.equal(compare(t,end).state,'past')
  assert.equal(compare(task(id,slot.split(' from ')[0]+'.')).state,'unknown')
})
test('fixed time guidance preserves minutes and keeps the source visible across scripts',()=>{
  const t=task(id,slot)
  for(const [lang,zero,over] of [['ta','மீதம் இல்லை','குறைவு'],['hi','समय नहीं','कम']]){
    const check=minutes=>deskAnswer(t,'Do I have enough time?',now,lang,minutes)
    const ok=check('75')
    assert.equal(ok.lang,lang)
    assert.match(ok.detail,/Window 3.*10 April 2032/)
    assert.match(ok.speech,/105\D+75\D+30/)
    assert.ok(check('105').speech.includes(zero))
    assert.match(check('108').speech,/105\D+108\D+3/)
    assert.ok(check('108').speech.includes(over))
    assert.ok(check('108').draft&&!check('108').draft.includes('pickup'))
    assert.ok(check().evidence.includes(slot))
  }
})
test('the typed estimate accepts a single decimal script and rejects mixed digits and separators',()=>{
  const t=task(id,slot)
  const calc=minutes=>deskAnswer(t,'Will I make it?',now,'en',minutes)
  for(const digits of ['५१','௫௧','51'])assert.equal(calc(digits).margin,54)
  for(const digits of ['५1','௫१','1:30','1 5','௦','१०००','5\n0'])assert.equal(calc(digits).state,'estimate')
})
test('an unsupported question stays unanswered, with a matching local prompt and no draft',()=>{
  const t=task(id,slot)
  for(const [lang,question,script] of [
    ['ta','நாளைக்கு என் தம்பி வரலாமா?',/[\u0b80-\u0bff]/u],
    ['hi','क्या मेरी बहन आ सकती है?',/[\u0900-\u097f]/u],
    ['en','Can my sister visit tomorrow?',/edit/i]
  ]){
    const answer=ask(t,question,lang)
    assert.equal(answer.state,'clarify')
    assert.equal(answer.draft,'')
    assert.match(answer.detail,script)
    if(lang!=='en')assert.doesNotMatch(answer.speech,/[a-z]/i)
    assert.deepEqual(answer.evidence,[])
  }
})
test('a question about the collector keeps the original instruction beside local guidance',()=>{
  const t=task(id,proxy,slot)
  t.packing.person='unknown'
  for(const lang of ['ta','hi']){
    const answer=ask(t,'Can I go now?',lang)
    assert.equal(answer.state,'condition')
    assert.match(answer.detail,/Check which requirements apply to you/)
    assert.ok(answer.evidence.includes(proxy))
    assert.doesNotMatch(answer.speech,/[A-Za-z]/)
    assert.ok(answer.speech.length>answer.title.length)
  }
})

test('trip questions select readiness only for an unqualified current visit',()=>{
  for(const q of ['Would it be a waste of a trip?', 'Is it worth going today?', 'Should I make the trip now?'])
    assert.equal(topicFor(q),'VISIT')
  for(const q of ['Is it worth going tomorrow?', 'Should I make the trip without ID?', 'Would it be a waste of a trip if I leave late?'])
    assert.equal(topicFor(q),'CLARIFY')
})

test('proxy questions never inherit readiness or imply permission',()=>{
  const t=task(id,proxy,slot)
  const before=structuredClone(t)
  for(const q of ['Can someone else collect it?', 'Can my sister pick it up?', 'Vera yaaravathu collect pannalama?', 'வேறு யாராவது வாங்கலாமா?']){
    const a=ask(t,q)
    assert.equal(a.state,'proxy')
    assert.ok(a.evidence.includes(proxy))
    assert.match(a.detail,/signed collection slip/)
    assert.ok(a.draft)
  }
  assert.deepEqual(t,before)
  assert.equal(ask({...t,ticket:{pending:true}},'Can someone else collect it?').state,'pending')
  assert.equal(ask(t,'Can someone else collect it without ID?').state,'clarify')
})
test('an update promise and office completion never assert approval',()=>{
  for(const q of ['Has my request been approved?', 'Is it approved?', 'Approve aacha?']){
    const a=ask(task('We will respond by 12 April 2032.'),q)
    assert.equal(a.state,'decision')
    assert.match(a.detail,/cannot confirm approval/)
    assert.ok(a.draft)
  }
  assert.equal(ask(task(slot),'Approve my request').state,'clarify')
  assert.match(ask(task(id,slot.split(' from ')[0]+'.'),'What should I ask the office?').draft,/hours/)
})
test('localized decision and proxy replies keep the English source and ask for permission',()=>{
  const t=task(id,proxy,slot)
  for(const [phrase,lang,script] of [['வேறு யாராவது வாங்கலாமா?','ta',/அனுமதி/],['क्या कोई और ले सकता है?','hi',/अनुमति/]]){
    const answer=ask(t,phrase,lang)
    assert.match(answer.detail,script)
    assert.ok(answer.detail.includes(proxy))
    assert.match(answer.speech,script)
    assert.equal(ask(task('We will reply by 11 April 2032.'),'Is it approved?',lang).state,'decision')
  }
  assert.equal(ask({stage:'Open',text:'Reimbursement'},'Can someone else collect it?').state,'clarify')
})

test('code-mixed family pickup questions retrieve conditions without granting permission',()=>{
  const t=task(id,proxy,slot)
  for(const question of ['என் அக்கா collect பண்ணலாமா?', 'En akka collect pannalama?',
    'என் certificate ready ஆயிடுச்சு. ஆனா என்னால போக முடியாது. என் அக்கா collect பண்ணலாமா?',
    'என் அக்கா என் சான்றிதழை வாங்கலாமா?', 'En akka en certificate collect pannalama?',
    'मेरा प्रमाणपत्र तैयार है। मैं नहीं आ सकती। क्या मेरी बहन इसे ले सकती है?',
    'क्या मेरी बहन मेरा प्रमाणपत्र ले सकती है?', 'क्या मेरी बहन इसे ले सकती है?',
    'Can my sister pick up my certificate on my behalf?', 'என் அண்ணன் வாங்கலாமா?']){
    const result=ask(t,question)
    assert.equal(result.state,'proxy',question)
    assert.ok(result.detail.includes(proxy))
    assert.match(result.draft,/\?/)
    assert.equal(ask({...t,external:{pending:true}},question).state,'pending')
  }
  for(const question of ['En akka ID illama collect pannalama?', 'Can my sister collect it without ID?',
    'Approve my sister for pickup.','Can I leave for college next week?', 'क्या मैं कल कॉलेज जा सकती हूँ?']){
    assert.equal(ask(t,question).state,'clarify',question)
  }
  for(const q of ['Can I leave for the college now?', 'क्या मैं अभी कॉलेज जा सकती हूँ?',
    'நான் இப்போது கல்லூரிக்கு போகலாமா?', 'Naan ippo college ku polama?']){
    assert.equal(ask(t,q).state,'ready',q)
    assert.notEqual(ask({...t,packing:null},q).state,'ready',q)
  }
})

test('proxy guidance keeps unconditional ID, letter type, condition, dates and permission separate',()=>{
  const letter='If collecting for someone else, bring a signed authorization letter.'
  const t=task(id,letter,slot)
  for(const [q,lang,original,authorization,conditional,permission] of [
    ['என் அக்கா வாங்கலாமா?','ta',/அசல்/,/அனுமதிக் கடித/,/என்றால்/,/அனுமதி/],
    ['क्या मेरी बहन इसे ले सकती है?','hi',/मूल/,/प्राधिकरण पत्र/,/अगर/,/अनुमति/],
  ]){
    const result=ask(t,q,lang)
    assert.equal(result.state,'proxy')
    assert.ok(result.detail.includes(id)&&result.detail.includes(letter))
    for(const word of [original,authorization,conditional,permission])assert.match(result.speech,word)
    assert.doesNotMatch(result.speech,/பெருதல் சீட்டு|संग्रह पर्ची/)
    assert.match(result.draft,permission)
    assert.match(result.draft,/\?/)
    const proxyBag={...t,packing:{...t.packing,person:'proxy'}}
    const bag=ask(proxyBag,'What do I bring?',lang)
    assert.match(bag.speech,conditional)
    assert.match(bag.speech,authorization)
    assert.ok(bag.detail.includes(letter))
  }
})
test('withheld permission and negative travel questions never produce a partial packing answer',()=>{
  const denial='Nobody else may collect it.'
  const t=task(id,proxy,slot,denial)
  const result=ask(t,'Can my sister collect it?')
  assert.equal(result.state,'verify')
  assert.ok(result.evidence.includes(denial))
  assert.ok(!result.detail.includes(proxy))
  for(const q of ['Can I go without my original ID?', 'Original ID illama pogalama?',
    'அசல் ஆவணம் இல்லாமல் போகலாமா?', 'क्या मैं मूल दस्तावेज़ के बिना जा सकती हूँ?']){
    assert.equal(topicFor(q),'CLARIFY',q)
  }
})

test('invalid date or clock keeps a counter change unconfirmed in the browser',async()=>{
  const {compareMove}=await import('../web/core/changes.mjs')
  for(const line of [slot.replace('10 April','31 April'),slot.replace('10 AM','19 AM'),slot.replace('1 PM','9 AM')]){
    const t=task(id,line)
    t.changes=[{state:'pending',text:sampleMove}]
    assert.equal(compareMove(t).to,undefined)
    assert.equal(ask(t).state,'conflict')
    assert.doesNotMatch(ask(t,'என்ன மாறியது?').speech,/3 .*5/)
  }
})
