import test from 'node:test'
import assert from 'node:assert/strict'
import {firstDraft} from '../web/core/first-draft.mjs'

const requests=[
  ['I applied for my bonafide certificate on 20 August 2032','I haven’t heard back yet','Could my sister pick it up?'],
  ['நான் ௨௦ ஆகஸ்ட் ௨௦௩௨ அன்று போனஃபைடு சான்றிதழ் கேட்டேன்','இன்னும் பதில் கிடைக்கவில்லை','என் அக்கா வாங்கலாமா?'],
  ['Naan 20 August 2032 bonafide certificate ketten','Innum reply varala','En akka collect pannalama?'],
  ['मैंने २० अगस्त २०३२ को बोनाफाइड प्रमाणपत्र के लिए आवेदन किया था','अभी तक जवाब नहीं मिला','क्या मेरी बहन इसे ले सकती है?']
]
test('a silence report and a pickup question are both kept after a dated request',()=>{
  for(const [opening,silence,question] of requests){
    for(const join of ['. ',' ']){
      const message=[opening,silence,question].join(join)
      const d=firstDraft(message)
      assert.equal(d.kind,'certificate',message)
      assert.ok(d.followUp)
      assert.match(d.body,/20 August 2032.*not received a reply yet.*ready.*May my sister collect.*If so,/s)
      assert.doesNotMatch(d.body,/rejected|overdue|authorized|bring|must|attached|my sister will/i)
      assert.ok(d.body.split('\n').length<=12)
    }
  }
})
test('a combined spoken follow-up also accepts a separate due date and an update question',()=>{
  const base='I requested a bonafide on 3 March 2034 my internship application deadline is 18 April 2034'
  for(const end of ['still no reply please ask the office for an update', 'no response yet any update?']){
    const d=firstDraft(base+' '+end)
    assert.equal(d.kind,'certificate')
    assert.match(d.body,/on 3 March 2034.*deadline is 18 April 2034.*not received a reply.*status/s)
    assert.doesNotMatch(d.body,/collect|rejected/i)
  }
})
test('a dispute, condition or contradictory statement cannot be dropped',()=>{
  for(const [opening,silence,question] of requests){
    for(const ambiguous of [silence+'?',silence+'. '+silence,silence+' unless approved',silence+'. I just received a reply']){
      const source=opening+'. '+ambiguous+' '+question
      const d=firstDraft(source)
      assert.equal(d.kind,'manual',source)
      assert.ok(d.body.includes(source))
    }
    const held=firstDraft(opening+'. '+silence+'?')
    assert.equal(held.kind,'manual')
    assert.equal(firstDraft(opening+'. '+silence+'. '+question+' Do not include this.').body,'')
  }
})
