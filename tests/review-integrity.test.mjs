import test from 'node:test'
import assert from 'node:assert/strict'
import {interpret,roleOf} from '../web/core/thread.mjs'
import {handout,preflight} from '../web/core/staff-check.mjs'
import {parseNoticeLocal,noticeLines} from '../web/core/model.mjs'

test('office review is a reported status, even when the reviewer tries to close the ticket',()=>{
  for(const line of [
    'Your application is under review.', 'The request is being reviewed.',
    'விண்ணப்பம் பரிசீலனையில் உள்ளது.', 'आपका आवेदन विचाराधीन है।',
  ]){
    assert.equal(roleOf(line),'status',line)
    assert.ok(preflight(line,{decision:'resolved'}).issues.some(i=>i.code==='unresolved'),line)
  }
  assert.equal(roleOf('Your application is not under review.'),'clarify')
  assert.equal(roleOf('If the form is under review, wait.'),'condition')
  assert.equal(roleOf('Your application is under review. Please send the missing invoice.'),'document')
  assert.equal(roleOf('No response yet.'),'clarify')
})

test('relative instructions ask for a date, even if a different line has a year',()=>{
  for(const text of ['Return tomorrow.','நாளை வாருங்கள்.','कल आइए।']){
    assert.equal(roleOf(text),'clarify')
    const plan=preflight('Requested on 4 August 2035.\n'+text)
    assert.ok(plan.issues.some(i=>i.code==='relative'))
  }
  assert.equal(roleOf('Collect it tomorrow, unless the office is closed.'),'condition')
  assert.equal(roleOf('We will respond by 9 June 2035.'),'promise')
})

test('keep quantities, conditions and complete signed requirements side by side',()=>{
  const text='Bring one original and two photocopies.'
  assert.deepEqual(interpret(text),{quote:text,role:'document',values:['one','two']})
  const condition='Your sister can collect it only if she brings a signed letter.'
  const body=[text,condition,'Your application is under review.'].join('\n')
  assert.equal(roleOf(condition),'condition')
  for(const lang of ['ta','hi']){
    const local=handout(body,lang)
    assert.equal(local.adapted,3)
    assert.ok(local.body.startsWith(body))
    assert.match(local.guide,lang==='ta'?/ஒரு அசல்.*இரண்டு.*நகல்/:/एक मूल.*दो.*फोटोकॉपी/)
    assert.match(local.guide,lang==='ta'?/சகோதரி.*கையொப்ப.*மட்டுமே/:/बहन.*तभी.*हस्ताक्षर/)
    assert.equal(handout(body+'\nUnless you have an exemption.',lang).adapted,0)
    assert.equal(handout(body.replace('two','four'),lang).adapted,0)
  }
})

test('a date near the word internship is not necessarily a deadline',()=>{
  const notice=parseNoticeLocal([
    'Internship interview on 20 May 2032.',
    'Certificate request date: 3 May 2032',
    'Internship application deadline: 22 May 2032',
    'Internship deadline moved from 10 June 2032 to 17 June 2032.',
  ].join('\n'))
  assert.deepEqual(notice.deadlines.map(d=>d.label),['Notice date','Certificate request date',
    'Internship application deadline','Notice date','Notice date'])
  assert.deepEqual(noticeLines(parseNoticeLocal('Bring your student ID only after the office confirms.')),[])
  assert.deepEqual(noticeLines(parseNoticeLocal('You need not bring your student ID.')),[])
})

test('the dated office reading keeps status, both documents, destination and cutoff together',()=>{
  const reply='Your certificate is ready. Bring your original student ID and signed collection form to the office by 4 PM on 12 August 2031.'
  for(const lang of ['ta','hi']){
    const reading=handout(reply,lang)
    assert.equal(reading.adapted,1)
    assert.ok(reading.body.startsWith(reply+'\n'))
    assert.match(reading.guide,lang==='ta'?/சான்றிதழ்.*அசல்.*அடையாள.*கையொப்ப.*படிவ.*அலுவலக/su:
      /प्रमाणपत्र.*मूल.*पहचान.*हस्ताक्षर.*फ़ॉर्म.*कार्यालय/su)
    assert.match(reading.guide,/by 4 PM on 12 August 2031/)
    const variant=reply.replace('4 PM on 12 August 2031','9:15 AM on 29 February 2036')
    assert.match(handout(variant,lang).guide,/by 9:15 AM on 29 February 2036/)
    for(const change of ['4 PM on 29 February 2031','17 PM on 12 August 2031','4:67 PM on 12 August 2031','tomorrow']){
      assert.equal(handout(reply.replace('4 PM on 12 August 2031',change),lang).adapted,0)
    }
    for(const altered of [reply.replace('by ','after '),reply.replace('signed','unsigned'),reply+' Only after payment.',reply.replace('ready','not ready')]){
      assert.equal(handout(altered,lang).adapted,0)
    }
  }
})
