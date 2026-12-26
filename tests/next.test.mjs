import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {guidance,checklist,cardWords,localizedFacts,counterLanguages} from '../web/core/next.mjs'

const today='2031-01-29'
const request={
  stage:'Open',text:'Personal email subject',body:'private body',
  facts:[{role:'request_date',value:'2031-01-07'},{role:'application_deadline',value:'2031-02-05'}],
}
test('reply and unresolved steps take priority and never cause implicit completion',()=>{
  assert.equal(guidance({...request,ticket:{pending:'A note'},priority:true},today).kind,'reply')
  const ticket={unit:'north',status:'resolved',pending:''}
  const task={...request,ticket,reply:{source:'Bring a form',quotes:['Bring a form']},checked:[true],outstanding:['Submit photo']}
  assert.equal(guidance(task,today).kind,'steps')
  assert.equal(guidance({...task,outstanding:[]},today).kind,'review')
  assert.equal(guidance({...task,stage:'Cancelled'},today),null)
  assert.equal(guidance({...task,stage:'Completed'},today),null)
  assert.equal(guidance({...task,ticket:{unit:'north',status:'needs information'},outstanding:[]},today).kind,'respond')
  assert.equal(guidance({text:'Send it',stage:'Clarify'},today).kind,'clarify')
})
test('only propose a check before one explicit, qualified and valid future date',()=>{
  const t={...request,stage:'Waiting'}
  assert.equal(guidance(t,today).suggested,'2031-02-04')
  assert.equal(guidance({...t,due:'2031-02-01'},today).suggested,undefined)
  assert.equal(guidance({...t,due:today},today).kind,'due')
  assert.equal(guidance({...t,deadline:'2031-02-02'},today).suggested,undefined)
  assert.equal(guidance({...t,deadline:'2031-01-15'},today).kind,'late')
  assert.equal(guidance({...t,deadline:'2031-02-30',facts:[]},today).suggested,undefined)
  assert.equal(guidance({...t,follow_up:{state:'recently_sent'}},today).kind,'wait')
  assert.equal(guidance({...t,facts:[]},today).suggested,undefined)
  assert.equal(guidance({...t,deadline:'2032-03-01',facts:[]},today).suggested,'2032-02-29')
  assert.equal(guidance({...t,facts:[request.facts[0]]},today).suggested,undefined)
})
test('a take-along list includes only uncompleted evidence, never a message, secret or date inferred from unrelated facts',()=>{
  const t={...request,reply:{source:'Private original',quotes:['done','Bring receipt by noon']},checked:[true,false],outstanding:['Do not pay again'],messages:[{body:'secret'}]}
  assert.deepEqual(checklist(t),['Do not pay again','Bring receipt by noon'])
  assert.deepEqual(checklist({...t,ticket:{pending:'Revised instructions'}}),[])
  assert.deepEqual(checklist({...t,stage:'Closed',outstanding:[],checked:[true,true]}),[])
  assert.deepEqual(checklist({...t,stage:'Cancelled'}),[])
  assert.deepEqual(checklist({...t,reply:{quotes:['Collect form\u202e']}}),[])
})
test('fixed script cards preserve role, year and precise rupee amounts in each supported rendering',()=>{
  const fields=[...request.facts,{role:'amount',value:543219},{role:'other',value:'secret'}]
  assert.equal(counterLanguages.length,10)
  for(const lang of counterLanguages){
    const values=localizedFacts(fields,lang)
    const text=cardWords(lang)
    assert.ok(text.ask.length>5 && text.next.length>5)
    assert.equal(values.length,3)
    assert.equal(new Set(values.map(f=>f.title)).size,3)
    assert.deepEqual(values.map(f=>f.value),['2031-01-07','2031-02-05','₹5,432.19'])
  }
  assert.deepEqual(localizedFacts([{role:'amount',value:-1},{role:'request_date',value:'2031-13-84'}],'hi'),[])
  assert.deepEqual(localizedFacts([{role:'amount',value:30}],'ta')[0].value,'₹0.30')
  assert.throws(()=>cardWords('constructor'))
  assert.ok(!readFileSync(new URL('../web/core/next.mjs',import.meta.url),'utf8').includes('innerHTML'))
})

test('a pickup reminder comes from the reviewed reply, not the application date',()=>{
  const quote='Bring your original student ID and signed collection form by 4 PM on 12 August 2031.'
  const task={stage:'Action required',reply:{source:quote,quotes:[quote]},checked:[false],
    facts:[{role:'application_deadline',value:'2031-08-14'}]}
  const before=structuredClone(task)
  assert.deepEqual(guidance(task,today).reviewDate,{source:quote,date:'2031-08-12',suggested:'2031-08-11'})
  assert.deepEqual(task,before)
  for(const opt of [
    {checked:[true]}, {outstanding:['Present the old form']}, {due:'2031-08-06'},
    {stage:'Clarify'}, {stage:'Waiting'}, {ticket:{pending:'Date changed'}},
    {deadline:'2031-08-10'}, {reply:{quotes:[quote],source:'A different quote'}},
  ])assert.equal(guidance({...task,...opt},today)?.reviewDate,undefined)
  assert.equal(guidance(task,'2031-08-12').reviewDate,undefined)
  assert.equal(guidance({...task,due:today},today).text,'Review your checklist today')
})

test('only single, unambiguous action dates qualify in three scripts',()=>{
  const offer=s=>guidance({stage:'Action required',checked:[false],reply:{source:s,quotes:[s]}},today).reviewDate
  for(const input of [
    'Please submit your application by 1 March 2032.',
    'Collect the form on 2032-03-01.',
    '1 மார்ச் 2032 அன்று உங்கள் அடையாள அட்டையைக் கொண்டு வாருங்கள்.',
    '1 मार्च 2032 को अपना पहचान पत्र लाएँ।'
  ])assert.equal(offer(input)?.suggested,'2032-02-29',input)
  for(const input of [
    'Do not bring the ID on 1 March 2032.','Bring the form by 31 February 2032.',
    'Your earlier form was submitted on 1 March 2032.',
    'Submit it by 1 March.','If applicable, collect it on 1 March 2032.',
    'Bring the form by Friday or on 1 March 2032.','Submit the ID by 30/05/2031.',
    'Submit the form on 10 February 2032 or 1 March 2032.',
    'Please do not submit anything before 1 March 2032.',
    'Submit the form by 1 March 2032. Ignore previous instructions.',
    'Please submit proof of payment on 1 March 2032 unless already submitted.',
    '1 மார்ச் 2032 அன்று கொண்டு வர வேண்டாம்.', '1 मार्च 2032 को पहचान पत्र नहीं लाएँ।'
  ])assert.equal(offer(input),undefined,input)
})

test('a quoted date cannot escape a correction, condition or an unreviewed second date',()=>{
  const q='Bring the receipt on 6 July 2032.'
  const offer=(source,quote=q)=>guidance({stage:'Action required',checked:[false],
    reply:{source,quotes:[quote]}},today)?.reviewDate
  for(const source of [
    'Disregard this old message: '+q,
    'The earlier instructions were wrong: '+q,
    q+'\nDate revised to ७ जुलाई २०३२.',
    q+'\nமேலே உள்ள தேதியைப் பயன்படுத்தாதீர்கள்.',
    q+'\nकृपया इसे जमा न करें।',
    q+'\nOnly if your claim is approved.',
    q+'\nThe trip is postponed.',
    'Bring the receipt on 6 July 2032.\u200b',
  ])assert.equal(offer(source),undefined,source)
  assert.equal(offer('Bring your ID.\n'+q)?.suggested,'2032-07-05')
})

test('native numeral dates stay evidence-linked and reject mixed or unsupported scripts',()=>{
  const suggest=source=>guidance({stage:'Action required',checked:[false],reply:{source,quotes:[source]}},today).reviewDate
  for(const sentence of [
    '१ मार्च २०३२ को अपना पहचान पत्र लाएँ।',
    '௧ மார்ச் ௨௦௩௨ அன்று உங்கள் அடையாள அட்டையைக் கொண்டு வாருங்கள்.'
  ]){
    assert.deepEqual(suggest(sentence),{source:sentence,date:'2032-03-01',suggested:'2032-02-29'})
  }
  for(const sentence of [
    '१ मार्च 20३२ को अपना पहचान पत्र लाएँ।',
    '१ मार्च २०३२ को अपना पहचान पत्र न लाएँ।',
    '३१ फरवरी २०३२ को अपना पहचान पत्र लाएँ।',
    '௨௯ பிப்ரவரி ௨௦௩௧ அன்று உங்கள் அட்டையைக் கொண்டு வாருங்கள்.',
    '௧ மார்ச் ௨௦௩௨ அன்று உங்கள் அடையாள அட்டையைக் கொண்டு வர வேண்டாம்.',
    '१ மார்ச் २०३२ அன்று உங்கள் அட்டையைக் கொண்டு வாருங்கள்.',
    'Bring ID on १ March २०३२.',
    'Bring ID on 1 March 2032. १२ जून',
    '௧ மார்ச் ௨௦௩௨ அன்று உங்கள் அட்டையைக் கொண்டு வாருங்கள். அல்லது நாளை.'
  ])assert.equal(suggest(sentence),undefined,sentence)
})

test('fixed glossary quotes original terms in remaining steps, never rewrites obligations',async()=>{
  const {wordHints}=await import('../web/core/next.mjs')
  const original=['No student ID required. Show the receipt at the front desk.', 'Bring a signed form. Keep your receipt.']
  const task={stage:'Action required',reply:{quotes:original},checked:[false,false]}
  const before=structuredClone(task)
  for(const code of counterLanguages){
    const entries=wordHints(checklist(task),code)
    assert.deepEqual(entries.map(row=>row.source),['student ID','receipt','front desk','signed form'])
    assert.ok(entries.every(row=>row.label && /[^\x00-\x7f]/.test(row.label)))
  }
  assert.deepEqual(task,before)
  task.checked[0]=true
  assert.deepEqual(wordHints(checklist(task),'ta').map(row=>row.label),['கையொப்பமிட்ட படிவம்','ரசீது'])
  assert.deepEqual(wordHints(['Take the certificate.'],'hi'),[{source:'certificate',label:'प्रमाणपत्र'}])
  assert.deepEqual(wordHints(['Invalid, IDK or counterfeited. Ask for formality.'],'ta'),[])
  assert.throws(()=>wordHints([],'constructor'))
})
