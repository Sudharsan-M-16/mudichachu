import test from 'node:test'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {books,matches} from '../web/core/source-find.mjs'

test('match the requested person, service and date role or abstain',()=>{
  const {development}=JSON.parse(readFileSync(new URL('../eval/office-precision.json',import.meta.url)))
  for(const [q,expected] of development.lookup)
    assert.equal((matches(development.lines,q)[0]??-1)+1,expected,q)
})

test('an unfamiliar fee subject cannot inherit a different price',()=>{
  const source=['The sports fee is ₹400.','The library opens at noon.']
  for(const q of ['இசைப் பயிற்சி கட்டணம்?', 'नाटक का शुल्क?', 'Astronomy fee?', 'Library fee?'])
    assert.deepEqual(matches(source,q),[],q)
})

test('deadline lookup considers the form due date and ignores its receipt date',()=>{
  const lines=['We received your application on 7 May.', 'Submit the revised application by 3 June.']
  assert.deepEqual(matches(lines,'Application deadline?'),[1])
})

test('an amount due and a payment due date have different supporting lines',()=>{
  const lines=['The lab fee is due by 6 July.', 'The lab deposit is INR 875.', 'The hostel fee is ₹90.']
  for(const question of ['What lab amount is due?', 'How much is due for the lab?'])
    assert.deepEqual(matches(lines,question),[1],question)
  for(const question of ['When is the lab fee due?', 'Lab fee due date?'])
    assert.deepEqual(matches(lines,question),[0],question)
  assert.deepEqual(matches(lines,'How much is due for sports?'),[])
})

test('a general proxy rule is relevant but another named relative is not',()=>{
  const rules=['Your mother can collect the form.','If someone else collects it, bring a letter.','Collect the certificate at 5 PM.']
  for(const question of ['Can my father collect it?','தம்பி வாங்கலாமா?', 'मेरी बहन ले सकती है?'])
    assert.deepEqual(matches(rules,question),[1])
  assert.deepEqual(matches(rules,'Can my mother collect it?'),[0,1])
  assert.deepEqual(matches(['Your mother acts on behalf of the student.'],'Can my father collect it?'),[])
  assert.deepEqual(matches(rules,'Can my sister collect an exam form?'),[])
  assert.deepEqual(matches(rules,'How much should my mother pay?'),[])
})

test('the whole source stays intact, including negatives and unselected lines',()=>{
  const source='  Bring a scan.\r\nDo not pay ₹400.\n\nOnly after written confirmation.'
  const t={reply:{source,quotes:['Bring a scan.']},notices:[{source:'Receipt\nReceipt'}]}
  const [a,b]=books(t)
  assert.equal(a.text,source)
  assert.deepEqual(a.lines,['  Bring a scan.','Do not pay ₹400.','Only after written confirmation.'])
  assert.deepEqual(matches(a.lines,'fee'),[1])
  assert.deepEqual(matches(b.lines,'receipt'),[0,1])
  assert.deepEqual([a.part,b.part],[-1,0])
  assert.deepEqual(books({title:'ID',messages:['pending'],ticket:{pending:'ID'}}),[])
})

test('only reviewed current sources are candidates for optional search',()=>{
  const reply={source:'Bring your photo.\nOnly on Friday.',original:'Bring your photo.',transcribed:true,channel:'Unverified reply link'}
  const t={reply,prior:[{source:'Fees changed.'}],notices:[{source:'New deadline',conflicts:[{}]}]}
  const list=books(t)
  assert.deepEqual(list.map(x=>x.text),['Bring your photo.','Only on Friday.','New deadline','Fees changed.'])
  assert.match(list[0].label,/Unverified/)
  assert.match(list[1].label,/transcript/)
  assert.match(list[2].label,/conflict/i)
  assert.match(list[3].label,/Earlier/)
  assert.ok(list.every(s=>s.part===null))
})

test('show relevant source lines in order of interest, preserve alternatives and numbers',()=>{
  const rows=['Apply by 20 April.','Bring your original receipt.','An updated deadline is 25 April.']
  assert.deepEqual(matches(rows,'last date').sort(),[0,2])
  assert.deepEqual(matches(rows,'25'),[2])
  assert.deepEqual(matches(rows,'२५'),[2])
  assert.deepEqual(matches(rows,'௨௫'),[2])
  assert.deepEqual(matches(rows,'ரசீது'),[1])
  assert.deepEqual(matches(['Collect at Desk 5.'],'Where do I park?'),[])
  assert.deepEqual(matches(['Bring ID.','Collect at Desk 5.'],'Where should I go?'),[1])
  for(const question of ['','!','What?', 'where to buy train tickets?', '5','.*', 'x'.repeat(600)])
    assert.deepEqual(matches(rows,question),[])
})

test('a returned form stays distinct from an office promise',()=>{
  const list=['We will reply on Monday.','Application returned. Signature required.','Attach your fee receipt.']
  assert.deepEqual(matches(list,'கையொப்பம்'),[1])
  assert.deepEqual(matches(list,'kab jawab milega'),[0])
  assert.deepEqual(matches(list,'signature venuma'),[1])
})

test('a named service must match the topic as well as the service',()=>{
  const rows=['Library cards are available.','Exam fee is ₹500.','Hostel fee is ₹800.']
  for(const q of ['Library fee?', 'நூலகக் கட்டணம்?', 'पुस्तकालय शुल्क?', 'விளையாட்டுக் கட்டணம்?']){
    assert.deepEqual(matches(rows,q),[],q)
  }
  assert.deepEqual(matches(rows,'परीक्षा शुल्क?'),[1])
  assert.deepEqual(matches(rows,'விடுதி கட்டணம்'),[2])
  assert.deepEqual(matches(rows,'library'),[0])
})
