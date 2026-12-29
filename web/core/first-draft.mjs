// Editable suggestions only. Match the whole note before replacing any wording.
const sensitive=/\b(?:otp|password|passcode|pin|cvv|api key|one.time code|verification code|aadhaar|diagnosis|depression|anxiety|medical condition|angry|furious|frustrated|rude|lazy|useless|idiot|stupid|incompetent|hate|confidential|off the record|keep private|(?:do not|don['’]t|never) (?:include|mention|share|tell|say))\b|கடவுச்சொல்|पासवर्ड|ओटीपी|[\u0000-\u0008\u000b\u000c\u000e-\u001f\u200b\u202a-\u202e\u2066-\u2069]/iu
const uncertain=/\b(?:no|not|never|without|if|unless|maybe|perhaps|might|possibly|unsure|uncertain|think|guess|instead|or|first time|yet to|illai|illa|vendam|nahi)\b|n['’]t\b|नहीं|मत |இல்லை|வில்லை|வேண்டாம்/iu
const prior=/\b(?:follow(?:ing)?[ -]?up|i (?:have )?(?:already )?(?:asked for|applied for|requested|submitted|sent|emailed)|my (?:previous|earlier|pending|submitted) (?:request|application|claim)|still waiting|any update on|status of my (?:application|request|claim|submission|appeal)|ketten|submit panniten)\b|स्थिति क्या है|आवेदन किया था|निवेदन किया था|நிலை என்ன|கேட்டேன்|விண்ணப்பித்தேன்/iu

function manual(text,followUp){
  const template='Hello,\n\n'+text+'\n\nCould you please let me know the next step?'
  const body=text && template.length<=1200 && template.split('\n').length<=12 ? template : text
  return {subject:'Request for assistance',body,followUp,kind:'manual'}
}

function draft(kind,followUp,lines,subject){
  const topic=kind==='certificate'?'Bonafide certificate':'Travel reimbursement'
  const body=['Hello,',...lines.filter(Boolean),'Thank you.'].join('\n\n')
  return {subject:subject??topic+(followUp?' status':' request'),body,followUp,kind}
}

const documentName='(?:certificate|सर्टिफिकेट|प्रमाण ?पत्र|சான்றிதழ்|சர்டிபிகேட்)'
const certificate='(?:bona ?fide(?: '+documentName+')?|(?:बोनाफाइड|போனஃ?பை(?:டு|ட்)) '+documentName+')'
const internship=' for (?:my |an )?internship'
const englishRequest='(?:i need|i would like to request|please issue|can i get) (?:a |my )?'+certificate
const first=new RegExp('^'+englishRequest+'('+internship+')?$','iu')
const purpose='(?:internship[ -]?(?:kku|ku|க்கு)|இன்டர்ன்ஷிப்புக்கு|இன்டர்ன்ஷிப்புக்காக|इंटर्नशिप के लिए)'
const localRequest=new RegExp('^(?:enakku |मुझे |எனக்கு )?(?<purpose>'+purpose+' )?(?:ஒரு )?'+
  '(?:(?<bonafide>'+certificate+')|'+documentName+') (?:venum|vendum|चाहिए|வேண்டும்|வேணும்)(?<suffix>'+internship+')?$','iu')
const status=new RegExp('^(?:(?:please )?(?:follow up on|check the status of|status of) (?:my )?'+certificate+'(?: request)?|(?:என் |en |मेरे )?'+certificate+' (?:status(?: enna)?|follow[ -]?up|की स्थिति क्या है|நிலை என்ன))$','iu')
const readiness=/^(?:என் சான்றிதழ் தயாரா|என் certificate ready ஆ|en certificate ready aa?h?|क्या मेरा (?:प्रमाण ?पत्र|सर्टिफिकेट) तैयार है)$/iu

// Keep supplied dates in their own roles, without resolving relative days.
const monthNames=[
  'January February March April May June July August September October November December',
  'ஜனவரி பிப்ரவரி மார்ச் ஏப்ரல் மே ஜூன் ஜூலை ஆகஸ்ட் செப்டம்பர் அக்டோபர் நவம்பர் டிசம்பர்',
  'जनवरी फ़रवरी मार्च अप्रैल मई जून जुलाई अगस्त सितंबर अक्टूबर नवंबर दिसंबर',
  'जनवरी फरवरी मार्च अप्रैल मई जून जुलाई अगस्त सितम्बर अक्टूबर नवम्बर दिसम्बर',
].map(names=>names.normalize('NFC').split(' '))
const months=new Map(monthNames.flatMap(names=>names.map((n,i)=>[n.toLowerCase(),i])))
const digitSets=[[/[0-9]/g,0x30],[/[௦-௯]/gu,0x0be6],[/[०-९]/gu,0x0966]]
function numerals(value){
  const sets=digitSets.filter(([set])=>value.match(set))
  if(sets.length!==1)return
  const [digits,zero]=sets[0]
  return value.replace(digits,number=>number.charCodeAt(0)-zero)
}
const exactDate='[0-9௦-௯०-९]{1,2} [\\p{L}\\p{M}]+ [0-9௦-௯०-९]{4}'
const date='(?:last (?:Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday|week)|yesterday|today|tomorrow|'+exactDate+'|(?:'+monthNames[0].join('|')+') [0-9]{1,2}(?:, [0-9]{4})?)'
function checkedDate(raw){
  if(!raw)return {}
  if(!/[0-9௦-௯०-९]/u.test(raw))return {text:raw}
  const numeric=numerals(raw)
  if(!numeric)return
  const dayFirst=/^\d/.test(numeric)
  const [a,b,year]=numeric.replace(',','').split(' ')
  const day=Number(dayFirst?a:b)
  const name=(dayFirst?b:a).toLowerCase()
  const month=months.get(name)
  if(month===undefined||year&&!/^20\d{2}$/.test(year))return
  // A month without a year may include leap day. Do not invent the year.
  const stamp=Date.UTC(year||2000,month,day)
  if(new Date(stamp).getUTCMonth()!==month)return
  return {text:dayFirst?day+' '+monthNames[0][month]+' '+year:raw,on:true,stamp:year?stamp:undefined}
}
const requested=new RegExp('^i (?:asked for|requested|applied for) (?:my |a )?'+certificate+'(?: (?:on )?('+date+'))?$','iu')
const tanglish=new RegExp('^(?:office[ -]la )?(?:naan )?(?:('+date+') )?'+certificate+' (?:ketten|கேட்டேன்)$','iu')
const tamilHistory=new RegExp('^(?:நான் )?(?:(கடந்த வாரம்) |('+exactDate+') அன்று )?'+certificate+' (?:கேட்டேன்|கோரி விண்ணப்பித்தேன்)$','iu')
const hindiHistory=new RegExp('^मैंने (?:(पिछले हफ्ते) |('+exactDate+') को )?'+certificate+' के लिए आवेदन किया था$','iu')
const deadline=new RegExp('^(?:my )?(internship(?: application)?) (closes(?: on)?|deadline(?: is)?) ('+date+')$','iu')
const localDeadline=[
  new RegExp('^இன்டர்ன்ஷிப் விண்ணப்பக் கடைசி தேதி ('+exactDate+')$','u'),
  new RegExp('^इंटर्नशिप के आवेदन की अंतिम (?:तारीख|तिथि) ('+exactDate+') है$','u'),
]
const copyRequests=[
  /^I need ([0-9]{1,2}) copies of (?:my|a) bonafide certificate$/i,
  /^Enakku bonafide certificate ([0-9]{1,2}) copies venum$/i,
  /^எனக்கு போனஃபைடு சான்றிதழின் ([0-9௦-௯]{1,2}) பிரதிகள் வேண்டும்$/u,
  /^मुझे बोनाफाइड प्रमाणपत्र की ([0-9०-९]{1,2}) प्रतियाँ चाहिए$/u,
]

// Keep the original separate from the copies. Only fully specified requests
// qualify, never an instruction, a range or an inferred office requirement.
const originalAndCopies=[
  /^I need (?:one|1) original and (two|three|four|[0-9]{1,2}) photocopies of my bonafide certificate$/i,
  /^Enakku bonafide certificate (?:oru|1) original (?:and )?(rendu|moonu|naalu|[0-9]{1,2}) (?:xerox|photocopies) venum$/i,
  /^எனக்கு போனஃபைடு சான்றிதழின் ஒரு அசலும் (இரண்டு|மூன்று|நான்கு|[0-9௦-௯]{1,2}) நகல்களும் வேண்டும்$/u,
  /^मुझे बोनाफाइड प्रमाणपत्र की एक मूल प्रति और (दो|तीन|चार|[0-9०-९]{1,2}) फोटोकॉपी चाहिए$/u,
]
const copyWords=new Map(['two rendu இரண்டு दो','three moonu மூன்று तीन','four naalu நான்கு चार']
  .flatMap(row=>row.split(' ').map(word=>[word,row.split(' ')[0]])))

// A reported "ready" is a reason to ask for confirmation. It cannot establish
// permission, the type of certificate, or any required document.
const familyPickup=[
  /^என் (?:certificate ready ஆயிடுச்சு|சான்றிதழ் தயாராக உள்ளது)[.,]? (?:ஆனா )?என்னா(?:ல|ல்) (?:போக|வர) முடியாது[.,]? என் அக்கா (?:collect பண்ணலாமா|வாங்கலாமா)$/iu,
  /^en certificate ready aa?yidu(?:ch|c)?chu[.,]? (?:aana )?ennala (?:poga|vara) mudiya(?:dh|th)u[.,]? en akka collect pannalaa?ma$/i,
  /^मेरा (?:प्रमाण ?पत्र|सर्टिफिकेट) तैयार है[।.,]? (?:लेकिन )?मैं नहीं (?:आ|जा) सकत[ाी][।.,]? क्या मेरी बहन इसे ले सकती है$/u,
  /^my certificate is ready[.,]? (?:but )?i (?:can't|can’t|cannot) (?:come|go)(?: in person)?[.,]? can my sister (?:collect it|pick it up)(?: on my behalf)?$/i,
]
const sisterQuestion=[
  /^என் அக்கா என் சான்றிதழை (?:வாங்கலாமா|பெறலாமா)$/u,
  /^en akka en certificate collect pannalaa?ma$/i,
  /^(?:क्या )?मेरी बहन मेरा (?:प्रमाण ?पत्र|सर्टिफिकेट) ले सकती है$/u,
]
function sisterPickup(note){
  if(familyPickup.some(pattern=>pattern.test(note)))return 'reportedReady'
  if(sisterQuestion.some(pattern=>pattern.test(note)))return 'question'
}
export function asksForSister(note){
  return Boolean(sisterPickup(note))
}

// An installed recognizer may return one continuous sentence. Introduce a
// boundary only before a known second clause. Each clause must still match
// its whole rule. Keep question marks attached to disputed facts.
const silence=/(?:still no (?:reply|response)|no (?:response|reply) yet|i (?:have not|haven['’]t) heard back(?: yet)?|innum reply varala|இன்னும் பதில் (?:வரவில்லை|கிடைக்கவில்லை)|अभी तक जवाब नहीं (?:आया|मिला))/iu
const silenceReport=new RegExp('^'+silence.source+'$','iu')
const spokenClause=new RegExp(' (?:'+silence.source+'|'+
  '(?:my )?internship (?:application )?(?:closes|deadline)|இன்டர்ன்ஷிப் விண்ணப்பக் கடைசி தேதி|इंटर्नशिप के आवेदन की अंतिम|'+
  'any update|please ask the (?:college )?office for|(?:can|may|could) my sister|என் அக்கா வாங்கலாமா|en akka collect|क्या मेरी बहन इसे)','giu')

function certificateDraft(note,question){
  const confirmReady='Could you confirm whether my certificate is ready for collection?'
  for(const pattern of originalAndCopies){
    const match=pattern.exec(note)
    if(!match)continue
    const count=copyWords.get(match[1].toLowerCase())||numerals(match[1])
    if(!count||/^(?:0|1$)/.test(count)||question)return
    return draft('certificate',false,[
      'Could you please issue one original and '+count+' photocopies of my bonafide certificate?',
      'Please let me know what I need to provide.'
    ])
  }
  for(const pattern of copyRequests){
    const match=pattern.exec(note)
    if(!match)continue
    const count=numerals(match[1])
    if(!count||count.startsWith('0')||Number(count)<2)return
    return draft('certificate',false,[
      'Could you please issue '+count+' copies of my bonafide certificate?',
      'Please let me know what I need to provide.'
    ])
  }
  if(readiness.test(note))return draft('certificate',true,[confirmReady],'Certificate collection status')
  const pickup=sisterPickup(note)
  if(pickup){
    const reportedReady=pickup==='reportedReady'
    return draft('certificate',true,[
      reportedReady&&confirmReady,
      (reportedReady?'I am unable to come in person. ':'')+'May my sister collect it on my behalf?',
      'If so, what documents or authorization, if any, would she need?'
    ],'Certificate collection by my sister')
  }
  const need=first.exec(note)
  const local=localRequest.exec(note)?.groups
  if(need||local){
    if(local?.purpose&&local.suffix)return
    const bonafide=need||local.bonafide
    const reason=local?.purpose?' for my internship':(need?.[1]||local?.suffix||'').toLowerCase()
    return draft('certificate',false,[
      'Could you please issue a '+(bonafide?'bonafide certificate':'certificate')+reason+'?',
      'Please let me know what I need to provide.'
    ],bonafide?undefined:'Certificate request')
  }
  const ask='Could you please let me know the status of my bonafide certificate request?'
  if(status.test(note))return draft('certificate',true,[ask])

  const parts=note.split(/[.,!।] +(?=[^\d])/u)
  const history=tamilHistory.exec(parts[0])||hindiHistory.exec(parts[0])
  const request=requested.exec(parts[0])||tanglish.exec(parts[0])
  if(!request&&!history)return
  const when=checkedDate(history?.[1]?'last week':history?.[2]||request?.[1])
  if(!when||/^tomorrow$/i.test(when.text))return
  const lines=['I requested a bonafide certificate'+(when.text?' '+(when.on?'on ':'')+when.text:'')+'.']
  parts.shift()
  const due=deadline.exec(parts[0])
  const localDue=localDeadline.map(re=>re.exec(parts[0])).find(Boolean)
  if(due||localDue){
    if(question&&parts.length===1)return
    const end=checkedDate(due?.[3]||localDue[1])
    if(!end||end.stamp<when.stamp)return
    const timing=/^closes/i.test(due?.[2])?(end.on?' closes on ':' closes '):' deadline is '
    lines.push('My '+(due?due[1].toLowerCase():'internship application')+timing+end.text+'.')
    parts.shift()
  }
  // A final question mark belongs to the last clause. Only a complete
  // statement about silence may precede an additional collection question.
  if(silenceReport.test(parts[0])){
    if(question&&parts.length===1)return
    parts.shift()
    lines.push('I have not received a reply yet.')
  }
  if(parts.length>1)return
  const extra=parts[0]||''
  if(/^(?:can|may|could) my sister (?:pick it up|(?:collect|pick up) (?:it|the certificate))(?: on my behalf)?$/i.test(extra)
    ||/^(?:என் அக்கா வாங்கலாமா|en akka collect pannalaa?ma|क्या मेरी बहन इसे ले सकती है)$/iu.test(extra)){
    // Keep the full combination within the twelve-line message limit.
    const separator=lines.length===3?' ':'\n\n'
    lines.push('Could you please let me know whether it is ready for collection and, if not, when it might be ready?'+separator+
      'May my sister collect it on my behalf? If so, what documents or authorization, if any, would be required?')
  }else if(!extra||/^(?:status(?: mattum)?(?: kelunga| enna| please)?|any update|நிலை என்ன|please ask the (?:college )?office for (?:an update|a status update))$/i.test(extra)){
    lines.push('Could you please let me know the status of my request?')
  }else return
  return draft('certificate',true,lines)
}

const travel=/^(?:(i submitted|(?:please )?follow up (?:on|with finance about)|(?:please )?check the status of|status of|i need) )?(?:my |a )?travel (?:reimbursement(?: claim)?|claim)(?: for (₹ ?\d[\d,]*(?:\.\d{1,2})?))?(?: (status|follow[ -]?up)|[.,] (?:please )?(ask finance for an update|any update|please check the status))?$/i

function travelDraft(note){
  const match=travel.exec(note)
  if(!match)return
  const [,action,amount,suffix,update]=match
  const value=amount?' for '+amount:''
  if(/^i need$/i.test(action)&&!suffix&&!update){
    return draft('reimbursement',false,['Could you please let me know how to request travel reimbursement'+value+'?'])
  }
  if(!action&&!suffix&&!update)return
  return draft('reimbursement',true,['Could you please let me know the status of my travel reimbursement claim'+value+'?'])
}

export function firstDraft(text){
  if(typeof text!=='string'||!text.trim()||text.length>1200)return manual('',false)
  // Match equivalent keyboard compositions while keeping the pasted source intact.
  const normalized=text.normalize('NFC').trim().replace(/\s+/gu,' ')
  // A decimal point inside an amount does not end the submission statement.
  const clauses=normalized.replace(spokenClause,(text,offset)=>
    /[\p{L}\p{M}\p{N}]/u.test(normalized[offset-1])?'.'+text:text)
  const [opening]=clauses.split(/\.(?!\d)|[!।]/u,1)
  const unclearHistory=/^(?:(?:should|would|did|have|could) i |i wonder whether i )/i.test(normalized)
    || /^i (?:asked|requested|submitted|applied)\b.*(?:\?|\btomorrow\b)/i.test(opening)
    || (opening.includes('?')&&[tanglish,tamilHistory,hindiHistory].some(pattern=>pattern.test(opening.split('?',1)[0].trim())))
  const followUp=!unclearHistory&&!uncertain.test(normalized)&&prior.test(normalized)
  // Leave withheld words in the original note only, outside the editable copy.
  if(sensitive.test(normalized)||sensitive.test(text))return manual('',followUp)
  if(unclearHistory)return manual(text,false)
  const note=clauses.replace(/(?:\.{3}|[.?!।…])$/u,'')
  return certificateDraft(note,clauses.endsWith('?'))||travelDraft(note)||manual(text,followUp)
}

// Resolve one whole phrase at a time. Never infer a calendar day from the
// device clock, especially for कल and परसों, which can point either way.
const relativeDay=/(?<![\p{L}\p{M}\p{N}_])(?:(?:the )?day (?:after tomorrow|before yesterday)|today|tomorrow|yesterday|நாளை மறுநாள்|நாளைக்கு|நாளை|நேற்று|இன்று|இன்னைக்கு|naalaikku|naalaiku|nalaiku|naalai|inniku|நேத்து|कल|आज|परसों)(?![\p{L}\p{M}\p{N}_])/iu
export function relativeDatePhrase(text) {
  return relativeDay.exec(text)?.[0]
}

export function insertExactDate(text, iso) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return null
  const day = new Date(iso + 'T00:00:00Z')
  if (!Number.isFinite(day.getTime()) || day.toISOString().slice(0, 10) !== iso) return null
  return text.replace(relativeDay, (word, offset) => {
    const language=/\p{Script=Tamil}/u.test(word)?1:/\p{Script=Devanagari}/u.test(word)?2:0
    const date=day.getUTCDate()+' '+monthNames[language][day.getUTCMonth()]+' '+day.getUTCFullYear()
    const before = text.slice(0, offset)
    return !language&&/\b(?:closes|ends|expires|due)\s+$/i.test(before) ? 'on ' + date : date
  })
}
