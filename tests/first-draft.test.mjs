import test from 'node:test'
import assert from 'node:assert/strict'
import {firstDraft, insertExactDate} from '../web/core/first-draft.mjs'

test('one user-selected date replaces one whole phrase without guessing what कल means',()=>{
  const examples=[
    ['कल आवेदन दिया। कल आऊँ?', '29 फ़रवरी 2028 आवेदन दिया। कल आऊँ?'],
    ['நாளை மறுநாள் வரலாமா?', '29 பிப்ரவரி 2028 வரலாமா?'],
    ['Enakku naalaiku venum', 'Enakku 29 February 2028 venum'],
    ['Due the day after tomorrow.', 'Due on 29 February 2028.'],
    ['நேற்று அனுப்பினேன். இன்று வரலாமா?', '29 பிப்ரவரி 2028 அனுப்பினேன். இன்று வரலாமா?'],
  ]
  for(const [source,expected] of examples){
    assert.equal(insertExactDate(source,'2028-02-29'),expected)
    assert.equal(insertExactDate(source,'2027-02-29'),null)
  }
  for(const line of ['நாளைய','Tomorrowland','कला कलम','naalaikum'])assert.equal(insertExactDate(line,'2031-11-27'),line)
})

test('a request for an original and photocopies keeps both quantities and document types',()=>{
  for(const note of [
    'I need one original and two photocopies of my bonafide certificate.',
    'எனக்கு போனஃபைடு சான்றிதழின் ஒரு அசலும் இரண்டு நகல்களும் வேண்டும்.',
    'Enakku bonafide certificate oru original rendu xerox venum.',
    'मुझे बोनाफाइड प्रमाणपत्र की एक मूल प्रति और दो फोटोकॉपी चाहिए।',
  ]){
    const draft=firstDraft(note)
    assert.equal(draft.kind,'certificate',note)
    assert.match(draft.body,/one original and two photocopies of my bonafide certificate\?/)
    assert.doesNotMatch(draft.body,/must|approved|already|I requested/i)
    for(const uncertain of [note+' Only if selected.',note+' No originals.']){
      assert.equal(firstDraft(uncertain).kind,'manual')
      assert.ok(firstDraft(uncertain).body.includes(uncertain))
    }
  }
})

test('asks about readiness and proxy collection without presuming permission',()=>{
  const source='I asked for my bonafide last Friday. Internship closes tomorrow. Can my sister collect it?'
  const draft=firstDraft(source)
  assert.deepEqual(firstDraft(source),draft)
  assert.equal(draft.kind,'certificate')
  assert.equal(draft.followUp,true)
  assert.match(draft.subject,/bonafide.*(?:status|follow-up)/i)
  assert.match(draft.body,/last Friday.*\b/i)
  assert.match(draft.body,/internship.*tomorrow/i)
  assert.match(draft.body,/ready.*\?/i)
  assert.match(draft.body,/(?:can|may|could) my sister collect.*\?/i)
  assert.match(draft.body,/what .*required.*\?/i)
  assert.doesNotMatch(draft.body,/\d|urgent|asap|approv|\bID\b|promised|will collect/i)
})

test('first requests ask for the certificate without implying a previous application',()=>{
  for(const source of ['I need a bonafide certificate for my internship.', 'Enakku bonafide venum',
    'मुझे बोनाफाइड सर्टिफिकेट चाहिए।','எனக்கு போனஃபைடு சான்றிதழ் வேண்டும்']){
    const draft=firstDraft(source)
    assert.equal(draft.kind,'certificate',source)
    assert.equal(draft.followUp,false)
    assert.match(draft.body,/bonafide certificate/i)
    assert.doesNotMatch(draft.body,/follow|status|requested|submitted|ready/i)
    if(source.includes('internship'))assert.match(draft.body,/internship/)
  }
})

test('Tanglish keeps both date roles and respects status only',()=>{
  const draft=firstDraft('Office-la March 18, 2032 bonafide certificate ketten. Internship application deadline April 9, 2032. Status mattum kelunga.')
  assert.equal(draft.kind,'certificate')
  assert.equal(draft.followUp,true)
  assert.match(draft.body,/requested.*March 18, 2032/i)
  assert.match(draft.body,/deadline.*April 9, 2032/i)
  assert.match(draft.body,/status/i)
  assert.doesNotMatch(draft.body,/collect|bring|next step/i)
  for(const source of ['Bonafide ketten. Status enna?', 'बोनाफाइड प्रमाणपत्र की स्थिति क्या है?', 'போனஃபைடு சான்றிதழ் நிலை என்ன?']){
    const d=firstDraft(source)
    assert.equal(d.kind,'certificate',source)
    assert.equal(d.followUp,true)
  }
})

test('travel status keeps the amount and claims submission only when explicit',()=>{
  for(const source of ['I submitted my travel claim for ₹2,450. Please ask Finance for an update.',
    'Please follow up on my travel reimbursement for ₹2,450.']){
    const d=firstDraft(source)
    assert.equal(d.kind,'reimbursement')
    assert.equal(d.followUp,true)
    assert.match(d.subject,/travel reimbursement/i)
    assert.match(d.body,/status/i)
    assert.match(d.body,/₹2,450/)
    assert.doesNotMatch(d.body,/approved|overdue|paid/i)
    if(!source.includes('submitted'))assert.doesNotMatch(d.body,/submitted|sent|as discussed/i)
  }
  assert.equal(firstDraft('I need travel reimbursement.').followUp,false)
})

test('manual text preserves the original, including qualifiers and editor limits',()=>{
  for(const source of ['Private note · Original degree needed for a scholarship.',
    'I may need a bonafide certificate only if selected.', 'I need a bonafide or travel reimbursement.',
    'My travel claim was about ₹2,450, possibly less.', 'x'.repeat(1200), 'line\n'.repeat(10)]){
    const d=firstDraft(source)
    assert.equal(d.kind,'manual')
    assert.ok(d.body.includes(source))
    assert.ok(d.body.length<=1200 && d.body.split('\n').length<=12)
  }
})

test('follow-up is independent of topic and resists negation and speculation',()=>{
  for(const source of ['Please follow up on my library card.', 'I already submitted my hostel form.',
    'I asked for my transcript last week.', 'मेरे आवेदन की स्थिति क्या है?', 'விண்ணப்பத்தின் நிலை என்ன?']){
    const d=firstDraft(source)
    assert.equal(d.kind,'manual')
    assert.equal(d.followUp,true,source)
  }
  for(const source of ['I never requested a bonafide.', 'I haven’t submitted my travel claim.',
    'Do not follow up on my travel reimbursement.', 'If I submitted my form, what would happen?',
    'I think I asked for my bonafide.', 'I need a status certificate.', 'Help me update my address.',
    'I asked for my bonafide. My sister cannot collect it. Do not follow up.']){
    const d=firstDraft(source)
    assert.equal(d.kind,'manual',source)
    assert.equal(d.followUp,false,source)
  }
})

test('withholds private commentary and security codes from the proposed copy',()=>{
  for(const source of ['I asked for my bonafide. The clerk is an idiot.', 'I need a bonafide. My OTP is 232323.',
    'Follow up on my claim. Do not mention my diagnosis.']){
    const d=firstDraft(source)
    assert.equal(d.kind,'manual')
    assert.doesNotMatch(d.subject+d.body,/idiot|OTP|232323|diagnosis/i)
  }
})

test('questions about prior action and conflicting time cues stay manual',()=>{
  for(const source of ['I submitted my travel claim?', 'I asked for my bonafide? Status please.',
    'I requested a bonafide tomorrow.', 'Did I submit my travel reimbursement?',
    'Should I follow up on my transcript?', 'I might have requested my certificate.']){
    const d=firstDraft(source)
    assert.equal(d.kind,'manual',source)
    assert.equal(d.followUp,false,source)
    assert.ok(d.body.includes(source))
  }
})

test('basic mixed-language status and request signals stay distinct',()=>{
  for(const source of ['Bonafide certificate venum for internship', 'मुझे bonafide certificate चाहिए।',
    'எனக்கு bonafide certificate வேண்டும்']){
    const d=firstDraft(source)
    assert.equal(d.kind,'certificate',source)
    assert.equal(d.followUp,false)
  }
  for(const source of ['Office-la bonafide certificate ketten. Status mattum kelunga.',
    'Bonafide certificate கேட்டேன். நிலை என்ன?', 'मैंने बोनाफाइड प्रमाणपत्र के लिए आवेदन किया था।']){
    const d=firstDraft(source)
    assert.equal(d.kind,'certificate',source)
    assert.equal(d.followUp,true)
  }
})

test('topic labels alone do not establish a request or prior contact',()=>{
  for(const source of ['Bonafide', 'Bonafide certificate?', 'Travel reimbursement', 'Status of my health']){
    const d=firstDraft(source)
    assert.equal(d.kind,'manual',source)
    assert.equal(d.followUp,false,source)
  }
})

for(const source of ['I submitted my travel claim for ₹817.50?', 'Naan last Tuesday bonafide ketten?',
  'I wonder whether I submitted my hostel application.']){
  test('keeps uncertain history manual for '+source,()=>{
    const d=firstDraft(source)
    assert.equal(d.followUp,false)
    assert.equal(d.kind,'manual')
    assert.ok(d.body.includes(source))
  })
}

test('withholds verification codes from editable copy',()=>{
  const d=firstDraft('I need a bonafide. Leave out my verification code 504826.')
  assert.equal(d.body,'')
  assert.doesNotMatch(d.subject,/verification code|504826/i)
  assert.equal(d.kind,'manual')
  assert.equal(d.followUp,false)
})

test('reports silence and asks for certificate status without assuming an outcome',()=>{
  const d=firstDraft('I asked for my bonafide last week. Still no reply.')
  assert.equal(d.kind,'certificate')
  assert.equal(d.followUp,true)
  assert.match(d.subject,/bonafide certificate status/i)
  assert.match(d.body,/requested.*last week.*(?:no reply|not received a reply).*status.*\?/is)
  assert.doesNotMatch(d.body,/reject|denied|declin|approv|overdue/i)
  const other='I asked for my bonafide last week. Still no reply from my tutor.'
  assert.ok(firstDraft(other).body.includes(other))
})

test('a question after a completed sentence leaves submission intact',()=>{
  const d=firstDraft('I submitted my travel reimbursement claim for ₹3,681.75. Any update?')
  assert.equal(d.kind,'reimbursement')
  assert.equal(d.followUp,true)
  assert.match(d.body,/status.*₹3,681\.75/i)
})

test('a spoken pickup problem becomes a question, preserving who cannot go',()=>{
  for(const source of [
    'என் certificate ready ஆயிடுச்சு. ஆனா என்னால போக முடியாது. என் அக்கா collect பண்ணலாமா?',
    'En certificate ready aayiduchu aana ennala poga mudiyadhu en akka collect pannalama',
    'My certificate is ready. I cannot go. Can my sister collect it?',
    'என் சான்றிதழ் தயாராக உள்ளது. என்னால் வர முடியாது. என் அக்கா வாங்கலாமா?',
    'मेरा प्रमाणपत्र तैयार है। मैं नहीं आ सकती। क्या मेरी बहन इसे ले सकती है?',
    'मेरा सर्टिफिकेट तैयार है। मैं नहीं जा सकता। क्या मेरी बहन इसे ले सकती है?',
  ]){
    const result=firstDraft(source)
    assert.equal(result.kind,'certificate',source)
    assert.ok(result.followUp)
    assert.match(result.subject,/certificate collection/i)
    assert.match(result.body,/confirm whether my certificate is ready/i)
    assert.match(result.body,/unable to come in person/)
    assert.match(result.body,/May my sister collect it on my behalf\?/)
    assert.match(result.body,/If so, what documents or authorization/)
    assert.doesNotMatch(result.body,/bonafide|approved|will collect|original|must|letter|Window|\d/i)
  }
})
test('a change in permission or uncertainty is never swallowed by the pickup wording',()=>{
  for(const source of [
    'En certificate ready illa. En akka collect pannalama?',
    'என் அக்கா collect பண்ணலாமா?',
    'My certificate is ready. I cannot go. Can my sister collect it without ID?',
    'I think my certificate is ready. I cannot go. Can my sister collect it?',
    'என் certificate ready ஆயிடுச்சு. ஆனா என்னால போக முடியாது. என் அக்கா collect பண்ணலாமா? Only on Friday.',
    'My certificate is ready. I cannot go. My sister will collect it.',
    'मेरा प्रमाणपत्र तैयार नहीं है। मैं नहीं आ सकती। क्या मेरी बहन इसे ले सकती है?',
    'क्या मेरी बहन बिना पहचान पत्र के मेरा प्रमाणपत्र ले सकती है?',
    'எனக்கு போனஃபைடு சான்றிதழ் வேண்டாம்.',
    'Enakku internship-ku bonafide certificate venum only if selected',
  ]){
    const result=firstDraft(source)
    assert.equal(result.kind,'manual')
    assert.ok(result.body.includes(source))
  }
})

test('local first requests preserve the internship purpose and the type of certificate',()=>{
  for(const note of [
    'எனக்கு இன்டர்ன்ஷிப்புக்கு போனஃபைடு சான்றிதழ் வேண்டும்.',
    'எனக்கு இன்டர்ன்ஷிப்புக்காக போனபைட் சர்டிபிகேட் வேணும்.',
    'எனக்கு இன்டர்ன்ஷிப்புக்கு ஒரு போனஃபைடு சான்றிதழ் வேண்டும்.'.normalize('NFD'),
    'எனக்கு internshipக்கு bonafide certificate வேணும்.',
    'Enakku internship-ku bonafide certificate venum.',
    'मुझे इंटर्नशिप के लिए बोनाफाइड प्रमाण पत्र चाहिए।'
  ]){
    const result=firstDraft(note)
    assert.equal(result.kind,'certificate',note)
    assert.equal(result.followUp,false)
    assert.match(result.body,/^Hello,\n\n.*issue a bonafide certificate for my internship\?.*provide\.\n\nThank you\.$/s)
  }
  for(const note of ['எனக்கு சான்றிதழ் வேண்டும்', 'Enakku certificate venum', 'मुझे प्रमाणपत्र चाहिए।']){
    const result=firstDraft(note)
    assert.equal(result.kind,'certificate',note)
    assert.match(result.body,/certificate/i)
    assert.doesNotMatch(result.subject+result.body,/bonafide|internship|status|collect/i)
  }
})

test('readiness questions remain questions, including mixed Tamil and English',()=>{
  for(const source of ['என் சான்றிதழ் தயாரா?', 'En certificate ready ah?', 'क्या मेरा प्रमाणपत्र तैयार है?']){
    const result=firstDraft(source)
    assert.equal(result.kind,'certificate',source)
    assert.match(result.body,/confirm whether my certificate is ready for collection\?/i)
    assert.doesNotMatch(result.body,/sister|bonafide|will collect|must/)
  }
  for(const source of ['நான் போனஃபைடு சான்றிதழ் கேட்டேன்?', 'मैंने बोनाफाइड प्रमाणपत्र के लिए आवेदन किया था?',
    'क्या मेरा प्रमाणपत्र तैयार है? ओटीपी 88233']){
    const result=firstDraft(source)
    assert.equal(result.kind,'manual')
    assert.equal(result.followUp,false)
    assert.doesNotMatch(result.body,/88233|I requested/)
  }
})

test('a certificate pickup question alone never adds absence or readiness',()=>{
  for(const note of [
    'என் அக்கா என் சான்றிதழை வாங்கலாமா?',
    'En akka en certificate collect pannalama?',
    'क्या मेरी बहन मेरा प्रमाणपत्र ले सकती है?'
  ]){
    const result=firstDraft(note)
    assert.equal(result.kind,'certificate',note)
    assert.match(result.body,/May my sister collect/)
    assert.match(result.body,/If so, what documents/)
    assert.doesNotMatch(result.body,/ready|unable|approved|will collect|must/)
  }
})

test('a local follow-up retains last week and silence without adding a deadline',()=>{
  for(const note of [
    'நான் கடந்த வாரம் போனஃபைடு சான்றிதழ் கேட்டேன். இன்னும் பதில் வரவில்லை.',
    'Naan last week bonafide certificate ketten. Innum reply varala.',
    'मैंने पिछले हफ्ते बोनाफाइड प्रमाणपत्र के लिए आवेदन किया था। अभी तक जवाब नहीं आया।'
  ]){
    const result=firstDraft(note)
    assert.equal(result.kind,'certificate',note)
    assert.equal(result.followUp,true)
    assert.match(result.body,/requested.*last week.*not received a reply.*status.*Thank you\./is)
    assert.doesNotMatch(result.body,/deadline|overdue|approved|rejected/i)
  }
})

const dated=[
  'நான் 12 டிசம்பர் 2026 அன்று போனஃபைடு சான்றிதழ் கேட்டேன். இன்டர்ன்ஷிப் விண்ணப்பக் கடைசி தேதி 15 ஜனவரி 2027. இன்னும் பதில் வரவில்லை.',
  'Naan 12 December 2026 bonafide certificate ketten. Internship application deadline 15 January 2027. Innum reply varala.',
  'मैंने १२ दिसंबर २०२६ को बोनाफाइड प्रमाणपत्र के लिए आवेदन किया था। इंटर्नशिप के आवेदन की अंतिम तारीख १५ जनवरी २०२७ है। अभी तक जवाब नहीं आया।',
  'I requested a bonafide certificate on 12 December 2026. My internship application closes on 15 January 2027. Still no reply.',
]
test('two exact date roles and silence survive four local follow-up notes',()=>{
  for(const source of dated){
    const d=firstDraft(source)
    assert.equal(d.kind,'certificate',source)
    assert.equal(d.followUp,true)
    assert.match(d.body,/requested a bonafide certificate on 12 December 2026\./)
    assert.match(d.body,/internship application (?:closes on|deadline is) 15 January 2027\./i)
    assert.match(d.body,/not received a reply yet/)
    assert.doesNotMatch(d.body,/rejected|approv|ready|office (?:has|will)|collect/i)
    assert.equal(d.body.match(/20[0-9]{2}/g).length,2)
  }
})
test('invalid or conflicting dates, questions and uncertain requests require manual review',()=>{
  for(const source of [
    dated[0].replace('12 டிசம்பர்','31 பிப்ரவரி'),
    dated[1].replace('12 December','31 February'),dated[2].replace('१५','३२'),
    dated[1].replace('15 January 2027','10 December 2026'),dated[2].replace('१५','1५'),
    dated[0].replace('கேட்டேன்.','கேட்டேனா?'),dated[1].replace('ketten.','ketten?'),
    dated[2].replace('आवेदन किया था','आवेदन नहीं किया था'),
    dated[1]+' It may have changed.',dated[1].replace('15 January 2027','15 January 2027 or 17 January 2027'),
    'I requested a bonafide on February 30, 2027. Still no reply.',
  ]){
    const d=firstDraft(source)
    assert.equal(d.kind,'manual',source)
    assert.ok(d.body.includes(source))
  }
})
test('a dated sister question does not turn into permission or an unsupported document',()=>{
  for(const [source,question] of [[dated[0],'என் அக்கா வாங்கலாமா?'],[dated[1],'En akka collect pannalama?'],[dated[2],'क्या मेरी बहन इसे ले सकती है?']]){
    const note=source.replace(/(இன்னும்|Innum|अभी).+$/u,question)
    const d=firstDraft(note)
    assert.equal(d.kind,'certificate',note)
    assert.match(d.body,/12 December 2026.*15 January 2027.*May my sister collect.*If so,/s)
    assert.doesNotMatch(d.body,/signed|must|not received|granted|bring/i)
  }
})
test('explicit copy counts travel with the request, separate from document type',()=>{
  for(const note of ['எனக்கு போனஃபைடு சான்றிதழின் ௨ பிரதிகள் வேண்டும்.',
    'Enakku bonafide certificate 2 copies venum.', 'मुझे बोनाफाइड प्रमाणपत्र की २ प्रतियाँ चाहिए।',
    'I need 2 copies of my bonafide certificate.']){
    const d=firstDraft(note)
    assert.equal(d.followUp,false)
    assert.equal(d.kind,'certificate')
    assert.match(d.body,/2 copies of (?:my|a) bonafide certificate/)
    assert.doesNotMatch(d.body,/original|signed|collect|urgent/i)
  }
  for(const note of ['I need 0 copies of my bonafide certificate.', 'I need 2 or 3 copies of my bonafide certificate.',
    'Enakku bonafide certificate 2 copies venam.', 'मुझे बोनाफाइड प्रमाणपत्र की २ प्रतियाँ नहीं चाहिए।']){
    assert.equal(firstDraft(note).kind,'manual',note)
  }
})

test('questions about a date or a reply cannot become statements in the outgoing copy',()=>{
  for(const line of dated){
    const [sent,due,silence]=line.split(/[.।] /u)
    for(const source of [sent+'. '+due+'?', sent+'. '+due+'? '+silence,
        sent+'. '+due+'. '+silence.slice(0,-1)+'?', sent+'. '+due+'? Any update?']){
      const d=firstDraft(source)
      assert.equal(d.kind,'manual',source)
      assert.ok(d.body.includes(source))
      assert.doesNotMatch(d.body,/deadline is 15 January 2027\.|I have not received a reply yet\./)
    }
  }
})

test('local dictation can omit punctuation without losing date roles or a silence report',()=>{
  for(const line of dated){
    const spoken=line.replace(/[.।]/gu,'')
    const d=firstDraft(spoken)
    assert.equal(d.kind,'certificate',spoken)
    assert.equal(d.body,firstDraft(line).body)
    assert.equal(firstDraft(spoken+' or maybe not').kind,'manual')
    assert.equal(firstDraft(spoken.replace(/2027|२०२७/u,'$&?')).kind,'manual')
  }
  for(const end of ['. Still no reply…',' still no reply',', still no reply...']){
    const d=firstDraft('I asked for my bonafide last week'+end)
    assert.equal(d.kind,'certificate')
    assert.match(d.body,/last week.*not received a reply yet/s)
  }
  const question=firstDraft('I asked for my bonafide last week can my sister collect it?')
  assert.match(question.body,/last week.*May my sister collect it.*If so/s)
  assert.equal(firstDraft('I asked for my bonafide last week? can my sister collect it?').kind,'manual')
})

test('a spoken college office follow-up asks for a status update without a new promise',()=>{
  const words='I requested a bonafide certificate on December 12, 2026. My internship application deadline is January 10, 2027. Please ask the college office for a status update.'
  const plain=firstDraft(words.replace('college office for a status update','office for an update'))
  assert.equal(plain.kind,'certificate')
  assert.deepEqual(firstDraft(words),plain)
  assert.deepEqual(firstDraft(words.replaceAll('.','')),plain)
  assert.equal(firstDraft(words.replace('Please ask','Please do not ask')).kind,'manual')
  assert.equal(firstDraft(words.replace('a status update','a guaranteed delivery date')).kind,'manual')
})
