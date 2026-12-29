// The reviewer sees a reader's questions. This check has no sending or decision authority.
import {parseWindow,pickup,pickupDay} from './pickup.mjs'
import {collectionDay} from './collection-window.mjs'
import {awaitingDecision,checkScope,interpret,relativeDay} from './thread.mjs'

export const phrases=[
  ['College · missing document','Please bring the original student ID.\nPlease provide a signed copy of the application.'],
  ['College · collection','Your certificate is ready.\nBring your student ID when you collect it.'],
  ['College · payment receipt','Do not pay INR 650 again. Bring the receipt to the office.'],
  ['HR · leave dates','Please confirm your first and last day of leave.\nPlease provide the name of your handover contact.'],
  ['HR · signed form','Please send the signed leave form.\nIf your dates have changed, please attach the updated schedule.'],
  ['Claims · returned form','Your claim was returned because the receipt is missing.\nPlease attach the original receipt.\nPlease sign and resubmit the claim form.'],
]
// Pair complete clauses, including the condition. Refuse partial rewrites, even
// where a single sentence in a longer notice matches one of these strings.
const originals=['Bring your original student ID.','Please bring the original student ID.']
const pairs=new Map([
  ['Your application is under review.',['உங்கள் விண்ணப்பம் பரிசீலனையில் உள்ளது.','आपका आवेदन विचाराधीन है।']],
  ['Bring one original and two photocopies.',['ஒரு அசல் ஆவணத்தையும் இரண்டு நகல்களையும் கொண்டு வாருங்கள்.','एक मूल दस्तावेज़ और दो फोटोकॉपी साथ लाएँ।']],
  ['Your sister can collect it only if she brings a signed letter.',['உங்கள் சகோதரி கையொப்பமிட்ட கடிதத்தைக் கொண்டு வந்தால் மட்டுமே அதைப் பெற்றுக்கொள்ள முடியும்.','आपकी बहन इसे तभी ले सकती हैं जब वे हस्ताक्षर किया हुआ पत्र साथ लाएँ।']],
  ['Bring the original ID and signed application form.',['அசல் அடையாள அட்டையையும் கையொப்பமிட்ட விண்ணப்பப் படிவத்தையும் கொண்டு வாருங்கள்.','मूल पहचान पत्र और हस्ताक्षर किया हुआ आवेदन फ़ॉर्म साथ लाएँ।']],
  ['Do not submit the original form.',['அசல் படிவத்தைச் சமர்ப்பிக்க வேண்டாம்.','मूल फ़ॉर्म जमा न करें।']],
  ['If collecting for someone else, bring a signed authorization letter.',['வேறொருவர் சார்பாகப் பெறுகிறீர்கள் என்றால், கையொப்பமிட்ட அனுமதிக் கடிதத்தைக் கொண்டு வாருங்கள்.','अगर आप किसी और की ओर से ले रहे हैं, तो हस्ताक्षर किया हुआ प्राधिकरण पत्र साथ लाएँ।']],
  ...originals.map(line=>[line,['உங்கள் அசல் மாணவர் அடையாள அட்டையைக் கொண்டு வாருங்கள்.','अपना मूल छात्र पहचान पत्र साथ लाएँ।']]),
  ['Bring a photocopy of your student ID.',['உங்கள் மாணவர் அடையாள அட்டையின் நகலைக் கொண்டு வாருங்கள்.','अपने छात्र पहचान पत्र की फोटोकॉपी साथ लाएँ।']],
  ['Bring the original receipt.',['அசல் ரசீதைக் கொண்டு வாருங்கள்.','मूल रसीद साथ लाएँ।']],
  ['If collecting for someone else, bring a signed collection slip.',['வேறொருவர் சார்பாகப் பெறுகிறீர்கள் என்றால், கையொப்பமிட்ட பெறுதல் சீட்டைக் கொண்டு வாருங்கள்.','अगर आप किसी और की ओर से ले रहे हैं, तो हस्ताक्षर की हुई संग्रह पर्ची साथ लाएँ।']],
  ['Please provide a signed copy of the application.',['விண்ணப்பத்தின் கையொப்பமிட்ட நகலைச் சமர்ப்பிக்கவும்.','कृपया आवेदन की हस्ताक्षरित प्रति जमा करें।']],
  ['Your certificate is ready.',['உங்கள் சான்றிதழ் தயாராக உள்ளது.','आपका प्रमाणपत्र तैयार है।']],
  ['Bring your student ID when you collect it.',['அதைப் பெற வரும்போது உங்கள் மாணவர் அடையாள அட்டையைக் கொண்டு வாருங்கள்.','इसे लेने आते समय अपना छात्र पहचान पत्र साथ लाएँ।']],
  ['Please confirm your first and last day of leave.',['உங்கள் விடுப்பின் முதல் நாளையும் கடைசி நாளையும் உறுதிப்படுத்தவும்.','कृपया अपनी छुट्टी का पहला और आखिरी दिन पक्का करें।']],
  ['Please provide the name of your handover contact.',['பணியை ஒப்படைக்கும் நபரின் பெயரைத் தெரிவிக்கவும்.','कृपया उस व्यक्ति का नाम बताएँ जिसे आप काम सौंप रहे हैं।']],
  ['Please send the signed leave form.',['கையொப்பமிட்ட விடுப்புப் படிவத்தை அனுப்பவும்.','कृपया हस्ताक्षरित छुट्टी का फ़ॉर्म भेजें।']],
  ['If your dates have changed, please attach the updated schedule.',['தேதிகள் மாறியிருந்தால், புதுப்பித்த அட்டவணையை இணைக்கவும்.','अगर तारीखें बदली हैं, तो नई समय-सारणी संलग्न करें।']],
  ['Your claim was returned because the receipt is missing.',['ரசீது இல்லாததால் உங்கள் கோரிக்கை திருப்பி அனுப்பப்பட்டது.','रसीद न होने के कारण आपका दावा लौटा दिया गया है।']],
  ['Please attach the original receipt.',['அசல் ரசீதை இணைக்கவும்.','कृपया मूल रसीद संलग्न करें।']],
  ['Please sign and resubmit the claim form.',['கோரிக்கைப் படிவத்தில் கையொப்பமிட்டு மீண்டும் சமர்ப்பிக்கவும்.','कृपया दावे के फ़ॉर्म पर हस्ताक्षर करके उसे दोबारा जमा करें।']],
])
const visit=/\b(?:collect|collection|pick up|pickup)\b/i
const weekday=/\b(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/i
const sensitive=/\b(?:password|passcode|OTP|one[ -]time (?:code|password)|UPI PIN|CVV|API key)\b|கடவுச்சொல்|पासवर्ड|ओटीपी/iu

export function preflight(text,{decision,deadline,now=Date.now()}={}){
  const issues=[]
  const add=(code,note,stop=false)=>issues.push({code,note,stop})
  if(typeof text!=='string'||!text.trim()||text.length>1200||text.split('\n').length>12){
    add('size','Use up to 12 lines and 1,200 characters.',true)
    return {rows:[],issues,blocked:true}
  }
  if(/[\u0000-\u0009\u000b-\u001f\u007f\u0085\u200b\u2028-\u202e\u2066-\u2069]/u.test(text))
    add('controls','Remove hidden formatting and check the order of the words.',true)
  if(sensitive.test(text))add('secret','Remove references to passwords or security codes before sharing.',true)
  const quotes=text.split('\n').map(s=>s.trim()).filter(Boolean)
  const rows=quotes.map(line=>({line,...interpret(line)}))
  const roles=rows.map(row=>row.role)
  if(rows.some(r=>/\b(?:bring|provide|show|carry|submit|attach)\b.*\b(?:ID|identity card|receipt|invoice)\b/i.test(r.line)&&
      !/\b(?:original|copy|photocopy|scan|scanned|digital|duplicate)\b/i.test(r.line)))
    add('version','Will a copy do, or do I need the original?')
  if(quotes.some(line=>relativeDay.test(line)||(weekday.test(line)&&!/\b20\d{2}\b/.test(line))))add('relative','What is the exact date, including the year?')
  if(/\b\d{1,2}[/.-]\d{1,2}(?:[/.-]\d{2,4})?\b/.test(text.replace(/\b20\d\d-\d\d-\d\d\b|(?:₹|INR)\s*[\d,.]+/gi,'')))
    add('date','Spell out the month and year to avoid a date mix-up.')
  if(visit.test(text)){
    const slots=quotes.map(parseWindow).filter(Boolean)
    const view=pickup({stage:'Action required',reply:{source:text,quotes,roles}},now)
    if(view.state==='conflict')add('conflict','Two instructions disagree. Which one applies?')
    if(!slots.length)add('when','Give the collection point and a valid date on the same line.')
    if(!/\b(?:(?:window|room|counter|desk) [a-z]?\d+\w?|office)\b/i.test(text))add('where','Which counter or room should I go to?')
    if(!slots.some(s=>s.hours))add('hours','What are the start and end times? Include AM or PM and the time zone.')
    if(slots.some(s=>s.day<pickupDay(now))||view.state==='past')add('past','This window has passed. Check the next available time.')
    if(deadline&&slots.some(s=>s.day>deadline))add('late','Pickup comes after the request deadline of '+deadline+'. Is there an earlier slot?')
  }
  // An outgoing draft cannot resolve its own authority or change an existing date.
  if(roles.includes('promise')||/\b(?:we (?:have )?extended|(?:has been|is) (?:approved|extended)|will (?:be )?(?:dispatch|courier|ship|send)|we (?:guarantee|promise))\b/iu.test(text)
    ||/\bwill be (?:couriered|sent|shipped|dispatched)\b/iu.test(text))
    add('authority','Check the authorizing record for this request, action and exact date before sharing a promise or decision.')
  if(/\b(?:business|working) days?\b/iu.test(text))
    add('calendar','Check the start day and office holiday calendar before treating this as a fixed deadline.')
  if(decision==='resolved'&&quotes.some(q=>awaitingDecision.test(q)))
    add('unresolved','The application is still under review. Check the decision before marking the office work resolved.')
  else if(decision==='resolved'&&roles.some(r=>['promise','estimate'].includes(r)))
    add('unresolved','Is this resolved, or are you promising a later update?')
  if(decision==='rejected'&&!/\b(because|missing|reason|incomplete|incorrect|resubmit|appeal)\b|காரண|कारण/iu.test(text))
    add('reason','Why was it returned? Say whether correction or resubmission is possible.')
  if(quotes.some(q=>checkScope.test(q)))add('scope','Check negatives, exceptions and changes against the previous instruction.')
  return {issues,rows,blocked:issues.some(i=>i.stop)}
}

function fixed(line,pos){
  if(pairs.has(line))return pairs.get(line)[pos]
  // Keep the complete English cutoff, including "by", outside the reading aid.
  const dated=/^Your certificate is ready\. Bring your original student ID and signed collection form to the office (by (?:[1-9]|1[0-2])(?::[0-5]\d)? [AP]M on (\d{1,2} [A-Za-z]+ 20\d\d))\.$/.exec(line)
  if(dated&&collectionDay(dated[2])){
    const wording=pos===0
      ?'உங்கள் சான்றிதழ் தயாராக உள்ளது. உங்கள் அசல் மாணவர் அடையாள அட்டையையும் கையொப்பமிட்ட சான்றிதழ் பெறும் படிவத்தையும் அலுவலகத்திற்குக் கொண்டு வாருங்கள். காலக்கெடு'
      :'आपका प्रमाणपत्र तैयार है। अपना मूल छात्र पहचान पत्र और हस्ताक्षर किया हुआ प्रमाणपत्र संग्रह फ़ॉर्म कार्यालय में लाएँ। समय सीमा'
    return wording+' — '+dated[1]
  }
  // Copy the unchanged location, date and clocks from the supported office template.
  const slot=parseWindow(line)
  if(!slot?.hours||!line.startsWith('Collect your certificate at ')||!line.endsWith('.'))return
  const [a,b]=slot.hours.slice(0,-4).split(' – ')
  if(line!==`Collect your certificate at ${slot.place} on ${slot.date} from ${a} to ${b}.`)return
  const details=slot.place+' · '+slot.date+' · '+slot.hours
  return (pos===0?'சான்றிதழைப் பெற வர வேண்டிய இடமும் நேரமும்':'प्रमाणपत्र लेने का स्थान और समय')+' — '+details
}

export function handout(text,language){
  const {blocked,rows}=preflight(text)
  const pos=['ta','hi'].indexOf(language)
  const original={body:blocked?'':text,adapted:0,untouched:rows.length}
  if(blocked||pos<0)return original
  // Keep the negative and the positive instruction together. Match the whole
  // message, never an isolated line inside a longer notice or exception.
  const payment=/^Do not pay ((?:INR |₹)[1-9]\d{0,6}(?:\.\d\d)?) again\.(?: |\r?\n)Bring the receipt to the office\.$/.exec(text.trim())
  const translated=payment?[pos===0?
    payment[1]+' தொகையை மீண்டும் செலுத்த வேண்டாம். ரசீதை அலுவலகத்திற்குக் கொண்டு வாருங்கள்.':
    payment[1]+' का दोबारा भुगतान न करें। रसीद कार्यालय में साथ लाएँ।'
  ]:rows.map(({line})=>fixed(line,pos))
  if(!translated.every(Boolean))return original
  const guide=translated.join('\n')
  const header=pos===0?'தமிழ்':'हिन्दी'
  return {body:text+'\n\n'+header+' · Reading guide · Check against the original\n'+guide,
    guide,adapted:rows.length,untouched:0}
}
