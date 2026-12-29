import test from 'node:test'
import assert from 'node:assert/strict'
import {matches} from '../web/core/source-find.mjs'

test('prefer actual money over a receipt or payment method when the question asks for an amount',()=>{
  for(const value of ['₹940','INR 875','Rs. 250','ரூ. ௧௨௩','६०० रुपये']){
    const lines=['Pay at reception.','Bring your payment receipt.','Security deposit: '+value+'.']
    for(const q of ['How much should I pay?', 'Amount?', 'கட்டணம் எவ்வளவு', 'कितनी राशि', 'evlo']){
      assert.deepEqual(matches(lines,q),[2],q+' '+value)
    }
    assert.deepEqual(matches(lines,'payment receipt').at(0),1)
  }
})
test('explicit clocks count without a range, ordinary English am and dates do not',()=>{
  for(const clock of ['12 noon','10 AM','4:20 p.m.', '8am', '09:05', '१६:३५']){
    const lines=['I am available.', 'Apply on 20 July 2034.', 'Wait until '+clock+'.']
    for(const q of ['what time?', 'நேரம்', 'कितने बजे']){
      assert.deepEqual(matches(lines,q),[2],clock)
    }
  }
  assert.deepEqual(matches(['I am ready.','Payment reference 107AM.', 'Meet in C-5.', '8:79', '29:00', '₹11.30'],'time'),[])
})
test('a place name in another script can point to the same counter',()=>{
  for(const line of ['Window 18','Counter 18','கவுண்டர் ௧௮','काउंटर १८']){
    assert.equal(matches(['Room 11',line],'எந்த கவுண்டர்?')[0],1,line)
  }
})
test('a shared generic noun is insufficient when a question includes a different subject',()=>{
  const rows=['Renew your parking pass.', 'Register in person with a form.', 'Sign the ID card.']
  for(const query of ['How do I renew my museum pass?', 'What is the size of the form?', 'Does my ID need lamination?']){
    assert.deepEqual(matches(rows,query),[],query)
  }
  assert.equal(matches(rows,'parking pass?')[0],0)
  assert.equal(matches(['Use the blue form.','Fill in a form.'],'blue form?')[0],0)
  assert.deepEqual(matches(rows,'Can I sign the form?').sort(),[1,2])
})

test('literal search stays usable for words outside the vocabulary and for date fragments',()=>{
  const lines=['Last date for the art fair.','Any other person must wait.','Meet by the pavilion.']
  assert.deepEqual(matches(lines,'date'),[0])
  assert.deepEqual(matches(lines,'person'),[1])
  assert.deepEqual(matches(lines,'directions to the pavilion'),[2])
  assert.deepEqual(matches(['Show at Room 3.','Use Room 4.'],'Room 4'),[1])
  assert.deepEqual(matches(['Office hours: 3 PM.','Pay ₹100.'],'How much time?'),[0])
})

test('permission questions retain the local evidence if optional comparison fails',()=>{
  const text=['Carry your ID.','Someone else needs written authorization.']
  assert.deepEqual(matches(text,'Are friends allowed?'),[1])
  assert.deepEqual(matches(text,'Is a parent allowed?'),[1])
  assert.deepEqual(matches(text,'Is a taxi allowed?'),[])
})

test('an existential word alone is not evidence and common inflected Tamil forms still match',()=>{
  const lines=['There is no fee before review.','கையொப்பமிட்ட படிவத்தைச் சமர்ப்பிக்கவும்.']
  assert.deepEqual(matches(lines,'Is there a cafeteria?'),[])
  assert.deepEqual(matches(lines,'Is there a form?'),[1])
  assert.deepEqual(matches(['விண்ணப்பத்தை அளிக்கவும்.'],'application'),[0])
})
