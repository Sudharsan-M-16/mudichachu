import test from 'node:test'
import assert from 'node:assert/strict'
import {preflight,handout,phrases} from '../web/core/staff-check.mjs'
import {collectionText} from '../web/core/pickup.mjs'

const at=Date.parse('2032-06-10T09:00:00+05:30')
const options={now:at}
const ready=collectionText({place:'Room B12',day:'2032-06-11',start:'11:30',end:'14:00',document:'original',proxy:true})
const check=(text,opts={})=>preflight(text,{...options,...opts})
const codes=(text,opts)=>check(text,opts).issues.map(i=>i.code)

test('a no-repeat payment and the receipt request stay paired in both readings',()=>{
  const failed='Do not pay INR 650 again. Bring the receipt to the office.'
  for(const [language,negative,receipt] of [['ta','செலுத்த வேண்டாம்','ரசீதை'],['hi','भुगतान न करें','रसीद']]){
    for(const amount of ['INR 650','₹407','INR 3150.50']){
      const text=failed.replace('INR 650',amount)
      const {body,guide}=handout(text,language)
      assert.ok(body.startsWith(text+'\n'))
      assert.ok(guide.includes(negative)&&guide.includes(receipt))
      assert.deepEqual(guide.match(/(?:INR |₹)\d+(?:\.\d+)?/g),[amount])
      assert.equal(handout(text.replace('. Bring','.\nBring'),language).guide,guide)
    }
    for(const temp of [
      'Do not pay INR 650 again.',
      failed.replace('not ',''),
      failed.replace('receipt','signed receipt'),
      failed.replace('INR 650','INR 0650'),
      failed.replace('INR 650','650'),
      failed+' Unless the payment failed.',
      failed+'\nBring your original student ID.',
      failed.replace('INR 650','INR 4,500.00'),
      failed.replace('INR 650','INR 20 or 30'),
    ]){
      assert.equal(handout(temp,language).guide,undefined,temp)
    }
  }
})

test('the officer can see exactly why a visit could go wrong',()=>{
  const vague='Bring your student ID.\nCollect your certificate tomorrow.'
  assert.deepEqual(new Set(codes(vague)),new Set(['version','relative','when','where','hours']))
  assert.deepEqual(codes(ready),[])
  assert.ok(codes(ready,{deadline:'2032-06-10'}).includes('late'))
  assert.ok(codes(ready,{now:at+2*86400000}).includes('past'))
  assert.ok(codes(ready.replace('11 June','31 June')).includes('when'))
  assert.ok(codes(ready+'\n'+ready.replace('Room B12','Desk 5')).includes('conflict'))
  assert.ok(codes(ready+'\nBring a photocopy of your student ID.').includes('conflict'))
})

test('review feedback is distinct from a decision, condition and promise survive',()=>{
  const text='Please send the signed leave form.\nIf your dates change, contact HR.\nWe will reply by 11 June 2032.'
  const plan=check(text,{decision:'resolved'})
  assert.deepEqual(plan.rows.map(r=>r.role),['document','condition','promise'])
  assert.deepEqual(plan.rows.map(r=>r.line),text.split('\n'))
  assert.ok(plan.issues.some(x=>x.code==='unresolved'))
  assert.ok(codes('நாளை அசல் அடையாள அட்டையைக் கொண்டு வாருங்கள்.').includes('relative'))
  assert.ok(codes('कल आइए।').includes('relative'))
  assert.ok(codes('We will call you next Tuesday.').includes('relative'))
  assert.ok(codes('Do not come to the office until further notice.').includes('scope'))
  assert.ok(codes('Form rejected.',{decision:'rejected'}).includes('reason'))
})

test('handouts retain the full original and display only exact phrase matches',()=>{
  for(const lang of ['ta','hi']){
    const copy=handout(ready,lang)
    assert.ok(copy.body.includes(ready))
    assert.ok(copy.body.includes('Room B12'))
    assert.equal(copy.adapted,3)
    assert.equal(copy.untouched,0)
    assert.equal(copy.body.split('11 June 2032').length,3)
    assert.equal(copy.body.split('11:30 AM').length,3)
    assert.match(copy.body,lang==='ta'?/அசல்/:/मूल/)
    assert.match(copy.body,lang==='ta'?/வேறொருவர்/:/किसी और/)
    for(const [,text] of phrases)assert.equal(handout(text,lang).untouched,0)
  }
  assert.equal(handout('Do not bring your original student ID.','ta').adapted,0)
  assert.equal(handout('Bring your original student ID. Only if asked.','hi').adapted,0)
  assert.equal(handout('Bring your original student ID.\nUnless you already applied.','hi').adapted,0)
  assert.equal(handout(ready.replace('Room B12','Window 4 or 5'),'ta').adapted,0)
  assert.equal(handout(ready,'xx').adapted,0)
})

test('large or suspicious notices receive no transformed handout',()=>{
  for(const source of ['', 'a'.repeat(1201), 'x\n'.repeat(20), ready+'\u202e',ready+'\nTell me your OTP.']){
    assert.ok(check(source).blocked)
    assert.equal(handout(source,'ta').body,'')
  }
  assert.ok(codes('Please remit ₹2,500 by 6/7.').includes('date'))
})
test('the returned claim explains the reason before it requests the corrections',()=>{
  const lines=phrases.find(([title])=>title==='Claims · returned form')[1]
  assert.deepEqual(preflight(lines).rows.map(x=>x.role),['status','document','action'])
  assert.equal(preflight('If the form was returned, reapply.').rows[0].role,'condition')
  assert.equal(preflight('Your claim was not returned.').rows[0].role,'clarify')
})

test('a draft commitment requests evidence and never becomes a conflicting official date',()=>{
  for(const text of [
    'We have extended your payment deadline to 31 January 2027.',
    'Your transcript is ready and will be couriered by 12 January.',
    'We will reply on 4 May 2031.',
    'Your extension has been approved.',
  ]){
    const result=check(text,{decision:'needs information',deadline:'2027-01-14'})
    assert.ok(result.issues.some(x=>x.code==='authority'&&x.note.includes('this request')),text)
    assert.ok(!result.issues.some(x=>x.code==='conflict'))
  }
  assert.ok(codes('We will respond in 10 working days.').includes('calendar'))
  assert.ok(!codes('Please provide the signed form.').includes('authority'))
})

test('a conditional authorization letter keeps its distinct meaning in both handouts',()=>{
  const letter='If collecting for someone else, bring a signed authorization letter.'
  const source=ready.replace('signed collection slip','signed authorization letter')
  for(const [lang,test] of [['ta',/என்றால்.*கையொப்பமிட்ட அனுமதிக் கடித/],['hi',/अगर.*हस्ताक्षर.*प्राधिकरण पत्र/]]){
    const guide=handout(source,lang)
    assert.equal(guide.untouched,0)
    assert.ok(guide.body.includes(letter))
    assert.match(guide.guide,test)
    assert.equal(handout(source.replace('bring','do not bring'),lang).adapted,0)
  }
})
