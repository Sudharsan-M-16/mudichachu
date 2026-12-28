// Editable suggestions only. Match the whole note before replacing any wording.
const sensitive=/\b(?:otp|password|passcode|pin|cvv|api key|one.time code|verification code|aadhaar|diagnosis|depression|anxiety|medical condition|angry|furious|frustrated|rude|lazy|useless|idiot|stupid|incompetent|hate|confidential|off the record|keep private|(?:do not|don['’]t|never) (?:include|mention|share|tell|say))\b|கடவுச்சொல்|पासवर्ड|ओटीपी|[\u0000-\u0008\u000b\u000c\u000e-\u001f\u200b\u202a-\u202e\u2066-\u2069]/iu
const uncertain=/\b(?:no|not|never|without|if|unless|maybe|perhaps|might|possibly|unsure|uncertain|think|guess|instead|or|first time|yet to|illai|illa|vendam|nahi)\b|n['’]t\b|नहीं|मत |இல்லை|வில்லை|வேண்டாம்/iu
const prior=/\b(?:follow(?:ing)?[ -]?up|i (?:have )?(?:already )?(?:asked for|applied for|requested|submitted|sent|emailed)|my (?:previous|earlier|pending|submitted) (?:request|application|claim)|still waiting|any update on|status of my (?:application|request|claim|submission|appeal)|ketten|submit panniten)\b|स्थिति क्या है|आवेदन किया था|निवेदन किया था|நிலை என்ன|கேட்டேன்|விண்ணப்பித்தேன்/iu

function manual(text,followUp){
  const template='Hello,\n\n'+text+'\n\nCould you please let me know the next step?'
  const body=text && template.length<=1200 && template.split('\n').length<=12 ? template : text
  return {subject:'Request for assistance',body,followUp,kind:'manual'}
}

function draft(kind,followUp,lines){
  const topic=kind==='certificate'?'Bonafide certificate':'Travel reimbursement'
  const subject=topic+(followUp?' status':' request')
  const body=['Hello,',...lines.filter(Boolean),'Thank you.'].join('\n\n')
  return {subject,body,followUp,kind}
}

const certificate='(?:bona ?fide(?: certificate)?|बोनाफाइड (?:सर्टिफिकेट|प्रमाणपत्र)|போனஃ?பைடு சான்றிதழ்)'
const internship=' for (?:my |an )?internship'
const englishRequest='(?:i need|i would like to request|please issue|can i get) (?:a |my )?'+certificate
const localRequest='(?:enakku |मुझे |எனக்கு )?'+certificate+' (?:venum|vendum|चाहिए|வேண்டும்|வேணும்)'
const first=new RegExp('^(?:'+englishRequest+'|'+localRequest+')('+internship+')?$','iu')
const status=new RegExp('^(?:(?:please )?(?:follow up on|check the status of|status of) (?:my )?'+certificate+'(?: request)?|'+certificate+' (?:status(?: enna)?|follow[ -]?up|की स्थिति क्या है|நிலை என்ன))$','iu')

// Keep supplied dates in their own roles, without resolving relative days.
const date='(?:last (?:Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday|week)|yesterday|today|tomorrow|(?:January|February|March|April|May|June|July|August|September|October|November|December) [0-9]{1,2}(?:, [0-9]{4})?)'
const requested=new RegExp('^i (?:asked for|requested|applied for) (?:my |a )?'+certificate+'(?: (?:on )?('+date+'))?$','iu')
const tanglish=new RegExp('^(?:office[ -]la )?(?:naan )?(?:('+date+') )?'+certificate+' (?:ketten|கேட்டேன்)$','iu')
const deadline=new RegExp('^(?:my )?(internship(?: application)?) (closes|deadline(?: is)?) ('+date+')$','i')

// A reported "ready" is a reason to ask for confirmation. It cannot establish
// permission, the type of certificate, or any required document.
const familyPickup=[
  /^என் (?:certificate ready ஆயிடுச்சு|சான்றிதழ் தயாராக உள்ளது)[.,]? (?:ஆனா )?என்னா(?:ல|ல்) (?:போக|வர) முடியாது[.,]? என் அக்கா (?:collect பண்ணலாமா|வாங்கலாமா)$/iu,
  /^en certificate ready aa?yidu(?:ch|c)?chu[.,]? (?:aana )?ennala (?:poga|vara) mudiya(?:dh|th)u[.,]? en akka collect pannalaa?ma$/i,
  /^my certificate is ready[.,]? (?:but )?i (?:can't|can’t|cannot) (?:come|go)(?: in person)?[.,]? can my sister (?:collect it|pick it up)(?: on my behalf)?$/i,
]
export function asksForSister(note){
  return familyPickup.some(pattern=>pattern.test(note))
}

function certificateDraft(note){
  if(asksForSister(note)){
    return {...draft('certificate',true,[
      'Could you confirm whether my certificate is ready for collection?',
      'I am unable to come in person. May my sister collect it on my behalf?',
      'If so, what documents or authorization, if any, would she need?'
    ]),subject:'Certificate collection by my sister'}
  }
  const need=first.exec(note)
  if(need){
    const reason=need[1]?.toLowerCase()||''
    return draft('certificate',false,[
      'Could you please issue a bonafide certificate'+reason+'?',
      'Please let me know what I need to provide.'
    ])
  }
  const ask='Could you please let me know the status of my bonafide certificate request?'
  if(status.test(note)||/^मैंने बोनाफाइड (?:प्रमाणपत्र|सर्टिफिकेट) के लिए आवेदन किया था$/u.test(note))return draft('certificate',true,[ask])

  const parts=note.split(/[.,?!।] +(?=[^\d])/u)
  const request=requested.exec(parts[0])||tanglish.exec(parts[0])
  if(!request||/^tomorrow$/i.test(request[1]))return
  const when=request[1]
  const lines=['I requested a bonafide certificate'+(when?' '+(/^\w+ \d/.test(when)?'on ':'')+when:'')+'.']
  parts.shift()
  const due=deadline.exec(parts[0])
  if(due){
    const timing=/^closes$/i.test(due[2])?' closes ':' deadline is '
    lines.push('My '+due[1].toLowerCase()+timing+due[3]+'.')
    parts.shift()
  }
  if(parts.length>1)return
  const extra=parts[0]||''
  if(/^(?:can|may|could) my sister (?:collect|pick up) (?:it|the certificate)(?: on my behalf)?$/i.test(extra)){
    lines.push('Could you please let me know whether it is ready for collection and, if not, when it might be ready?',
      'May my sister collect it on my behalf? If so, what documents or authorization, if any, would be required?')
  }else if(/^still no reply$/i.test(extra)){
    lines.push('I have not received a reply yet.', 'Could you please let me know the status of my request?')
  }else if(!extra||/^(?:status(?: mattum)?(?: kelunga| enna| please)?|any update|நிலை என்ன|please ask the office for an update)$/i.test(extra)){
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
  const normalized=text.trim().replace(/\s+/gu,' ')
  // A decimal point inside an amount does not end the submission statement.
  const [opening]=normalized.split(/\.(?!\d)|[!।]/u,1)
  const unclearHistory=/^(?:(?:should|would|did|have|could) i |i wonder whether i )/i.test(normalized)
    || /^i (?:asked|requested|submitted|applied)\b.*(?:\?|\btomorrow\b)/i.test(opening)
    || (opening.includes('?')&&tanglish.test(opening.split('?',1)[0].trim()))
  const followUp=!unclearHistory&&!uncertain.test(normalized)&&prior.test(normalized)
  // Leave withheld words in the original note only, outside the editable copy.
  if(sensitive.test(normalized)||sensitive.test(text))return manual('',followUp)
  if(unclearHistory)return manual(text,false)
  const note=normalized.replace(/[.?!।]$/u,'')
  return certificateDraft(note)||travelDraft(note)||manual(text,followUp)
}

// Resolve one occurrence at a time. The source note may predate this session.
export function hasTomorrow(text) {
  return /\btomorrow\b/i.test(text)
}

export function insertExactDate(text, iso) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return null
  const day = new Date(iso + 'T00:00:00Z')
  if (!Number.isFinite(day.getTime()) || day.toISOString().slice(0, 10) !== iso) return null
  const date = day.toLocaleDateString('en-GB', {
    day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC'
  })
  return text.replace(/\btomorrow\b/i, (word, offset) => {
    const before = text.slice(0, offset)
    return /\b(?:closes|ends|expires|due)\s+$/i.test(before) ? 'on ' + date : date
  })
}
