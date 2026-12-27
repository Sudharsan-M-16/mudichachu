// Read-only suggestions. Only an explicit user command can change a task or a date.
import {currentStep} from './changes.mjs'
const dayMs = 86400000
function day(value){
  if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value))return null
  const ms=Date.parse(value+'T00:00:00Z')
  return Number.isFinite(ms)&&new Date(ms).toISOString().slice(0,10)===value ? value : null
}

export const unverified=source=>source?.channel==='Unverified reply link'

// Desks from the first link release only carried the quote and full source.
// Recover the warning where the exact prior message is still available.
export function earlierSource(t,i){
  const saved=t.carry?.[i]
  if(!saved || saved.channel)return saved
  const prior=t.prior?.find(r=>unverified(r)&&r.source===saved.source)
  return prior?{...prior,...saved}:saved
}
export function hasUnverifiedWork(t){
  return (unverified(t.reply)&&t.reply.quotes.some((_,i)=>!t.checked?.[i]))||
    !!t.outstanding?.some((_,i)=>unverified(earlierSource(t,i)))
}

export function checklist(task) {
  if (['Cancelled','Completed'].includes(task.stage) || task.ticket?.pending || task.stage==='Clarify') return []
  const selected=[...(task.outstanding||[]).map((q,i)=>currentStep(task,q,task.carry?.[i])),
    ...(task.reply?.quotes||[]).filter((_,i)=>!task.checked?.[i]).map(q=>currentStep(task,q,task.reply))]
  if([...(task.outstanding||[]),...(task.reply?.quotes||[])].some(text=>typeof text!=='string'||/[\x00-\x09\x0b-\x1f\u202a-\u202e\u2066-\u2069]/.test(text)))return []
  return [...new Set(selected)]
}

// A dated instruction remains a quote. It is never applied as a task fact.
// Keep this grammar deliberately narrow. Unsupported cases use the manual picker.
const months=[
  'january february march april may june july august september october november december',
  'ஜனவரி பிப்ரவரி மார்ச் ஏப்ரல் மே ஜூன் ஜூலை ஆகஸ்ட் செப்டம்பர் அக்டோபர் நவம்பர் டிசம்பர்',
  'जनवरी फरवरी मार्च अप्रैल मई जून जुलाई अगस्त सितंबर अक्टूबर नवंबर दिसंबर',
].map(set=>set.split(' '))
const uncertain=/\b(?:not|if|only|or|unless|except|without|never|no|instead|after|until|cancel\w*|postpon\w*|wrong|change\w*|revis\w*|ignore|approve|disregard|estimated|possibly|tomorrow|today|next|friday|monday|sunday|tuesday|wednesday|saturday|thursday)\b|n['’]t|வேண்டா|கூடா|இல்லை|அல்லது|என்றால்|மட்டும்|ரத்து|ாதீ|ாமல்|नहीं|(?:^|\s)(?:मत|न|ना|या)\s|यदि|अगर|रद्द/iu
const inWords=/(?:^|\s)(\d{1,2})\s+([\p{L}\p{M}]+)\s+(20\d\d)(?=$|[\s.।])/u
const iso=/(?:^|\s)(20\d\d-\d\d-\d\d)(?=$|[\s.।])/u

function instructionDate(quote){
  // Normalize a copy for parsing. Only one digit set per instruction, and
  // only with its corresponding month and grammar. Keep the original quote.
  const native=quote.match(/[०-९௦-௯]/u)?.[0]
  const script=native && (native<'௦' ? 2 : 1)
  if(native){
    const zero=script===1?'௦':'०'
    if(/[0-9]/.test(quote))return
    quote=quote.replace(/[०-९௦-௯]/gu,digit=>{
      const n=digit.charCodeAt(0)-zero.charCodeAt(0)
      return n>=0 && n<=9 ? String(n) : digit
    })
  }
  if(/(?![0-9])\p{N}/u.test(quote))return
  const words=inWords.exec(quote)
  const digits=iso.exec(quote)
  if(!words&&!digits)return
  let language=0,date=digits?.[1]
  if(words){
    const month=words[2].toLowerCase()
    language=months.findIndex(set=>set.includes(month))
    if(language<0)return
    date=words[3]+'-'+String(months[language].indexOf(month)+1).padStart(2,'0')+'-'+words[1].padStart(2,'0')
  }
  if(native && script!==language)return
  const clause=quote.replace((words||digits)[0],' @').trim()
  const qualified=[
    /^(?:please )?(?:bring|collect|submit|pick up|return|provide|present|take|show|upload|deliver|visit) [\p{L}\p{M} ,'-]{1,100} (?:before |by )?(?:(?:1[012]|0?[1-9])(?::[0-5]\d)?\s*[ap]m )?(?:on )?@\.?$/iu,
    /^@ (?:அன்று|க்குள்) [\p{L}\p{M} ]{1,110}(?:வாருங்கள்|சமர்ப்பிக்கவும்|பெறவும்)\.?$/u,
    /^@ (?:को|तक) [\p{L}\p{M} ]{1,110}(?:लाएँ|लाएं|जमा करें|दें)[।.]?$/u,
  ]
  return qualified[language].test(clause)?day(date):null
}

function reviewDate(task,today){
  const reply=task.reply
  if(!reply||unverified(reply)||task.due||task.stage!=='Action required'||task.outstanding?.length||
    ['unclear','rejected'].includes(reply.kind)||task.ticket?.status==='rejected')return
  const source=reply.source
  if(typeof source!=='string'||source.length>1200||uncertain.test(source)||
    /[\x00-\x09\x0b-\x1f\x7f\u200b\u200e\u200f\u2028-\u202e\u2060-\u2069\ufeff]/.test(source))return
  const dated=reply.quotes.filter((q,i)=>task.checked?.[i]===false && /\p{N}/u.test(q))
  if(dated.length!==1)return
  const quote=dated[0].trim()
  // An inline quotation can be an old or withdrawn instruction. Allow only
  // a complete line, optionally alongside a simple undated document request.
  const lines=source.split('\n').map(line=>line.trim()).filter(Boolean)
  if(!lines.includes(quote)||/\p{N}/u.test(source.replace(quote,'')))return
  if(lines.some(line=>line!==quote&&!/^(?:please )?(?:bring|present|show|submit) (?:(?:your|the|an?) )?(?:(?:original|signed) )?(?:student ID|ID|identity card|receipt|invoice|(?:application )?form)\.?$/i.test(line)))return
  const date=instructionDate(quote)
  const bound=day(task.facts?.find(f=>f.role==='application_deadline')?.value)
  if(!date||date<=today||[bound,day(task.deadline)].some(limit=>limit&&date>limit))return
  return {source:quote,date,suggested:dayBefore(date)}
}

function dayBefore(date){
  return new Date(Date.parse(date+'T00:00:00Z')-dayMs).toISOString().slice(0,10)
}

export function guidance(t,today) {
  if (['Completed','Cancelled'].includes(t.stage)||t.archived)return null
  const info=(kind,text,order)=>({kind,text,order})
  if(t.ticket?.pending)return info('reply','Review the new office reply',0)
  if(t.stage==='Clarify')return info('clarify','Check the missing detail before you act',1)
  const open=(t.outstanding?.length||0)+(t.checked?.filter(v=>!v).length||0)
  if(open){
    if(day(t.due)&&t.due<=today)return info('steps','Review your checklist today',0)
    const hint=info('steps',open===1?'One step left':open+' steps left',1)
    const offer=reviewDate(t,today)
    if(offer)hint.reviewDate=offer
    return hint
  }
  if(t.ticket?.unit && t.ticket.status==='needs information')return info('respond','The office is waiting for your response',1)
  if(t.reply && t.stage!=='Waiting' && (!t.ticket?.unit || ['rejected','resolved'].includes(t.ticket.status))){
    return info('review',t.ticket?.status==='rejected'?'Review the rejection before closing':'Check the outcome before closing',2)
  }
  const bound=day(t.facts?.find(f=>f.role==='application_deadline')?.value)
  const deadline=day(t.deadline)||bound
  const due=day(t.due)
  if(deadline && deadline<today)return info('late','Deadline passed · check with the office',1)
  if(t.follow_up?.state==='recently_sent')return info('wait','Allow time for a response',6)
  if(due && due<=today)return info('due','Check for a reply today',1)
  if(deadline===today)return info('due','Deadline today · review your next step',1)
  if(due)return info('scheduled','Next check on '+due,5)
  if(deadline && !(bound&&t.deadline&&bound!==t.deadline)){
    const earlier=dayBefore(deadline)
    if(earlier>=today)return {...info('plan','Check one day before '+deadline,3),suggested:earlier}
  }
  if(t.stage==='Waiting'||t.ticket)return info('wait','Waiting for a reply',6)
  return t.body ? info('handoff','Review your handoff options',4) : info('plan','Choose a time to check back',4)
}

// Fixed, editable-in-source phrases, never inferred from the user's message.
// Language name, spoken status question, next-step question, three role labels.
const phrases={
  ta:['Tamil','என் கோரிக்கை இப்போது எந்த நிலையில் இருக்கிறது?','அடுத்து நான் என்ன செய்ய வேண்டும்?','சான்றிதழ் கேட்ட தேதி','பயிற்சிக்கு விண்ணப்பிக்கக் கடைசி நாள்','திரும்பக் கேட்ட தொகை'],
  hi:['Hindi','मेरे अनुरोध की स्थिति क्या है?','अब मुझे क्या करना है?','प्रमाणपत्र माँगने की तारीख','इंटर्नशिप आवेदन की अंतिम तारीख','खर्च की वापसी के लिए माँगी गई राशि'],
  te:['Telugu','నా అభ్యర్థన స్థితి ఏమిటి?','ఇప్పుడు నేను ఏమి చేయాలి?','సర్టిఫికెట్ అడిగిన తేదీ','ఇంటర్న్‌షిప్ దరఖాస్తుకు చివరి తేదీ','తిరిగి చెల్లించమని కోరిన మొత్తం'],
  kn:['Kannada','ನನ್ನ ಕೋರಿಕೆಯ ಸ್ಥಿತಿ ಏನು?','ಮುಂದೆ ನಾನು ಏನು ಮಾಡಬೇಕು?','ಪ್ರಮಾಣಪತ್ರ ಕೇಳಿದ ದಿನಾಂಕ','ಇಂಟರ್ನ್‌ಶಿಪ್ ಅರ್ಜಿಯ ಕೊನೆಯ ದಿನಾಂಕ','ಮರುಪಾವತಿಗೆ ಕೇಳಿದ ಮೊತ್ತ'],
  ml:['Malayalam','എന്റെ അപേക്ഷയുടെ സ്ഥിതി എന്താണ്?','ഇനി ഞാൻ എന്താണ് ചെയ്യേണ്ടത്?','സർട്ടിഫിക്കറ്റ് ആവശ്യപ്പെട്ട തീയതി','ഇന്റേൺഷിപ്പിന് അപേക്ഷിക്കാനുള്ള അവസാന തീയതി','തിരികെ ആവശ്യപ്പെട്ട തുക'],
  bn:['Bengali','আমার অনুরোধের বর্তমান অবস্থা কী?','এরপর আমাকে কী করতে হবে?','শংসাপত্র চাওয়ার তারিখ','ইন্টার্নশিপের আবেদনের শেষ তারিখ','ফেরত চাওয়া টাকার পরিমাণ'],
  mr:['Marathi','माझ्या विनंतीची सद्यस्थिती काय आहे?','पुढे मी काय करावे?','प्रमाणपत्र मागितल्याची तारीख','इंटर्नशिप अर्जाची अंतिम तारीख','परत मागितलेली रक्कम'],
  gu:['Gujarati','મારી વિનંતીની સ્થિતિ શું છે?','હવે મારે શું કરવું જોઈએ?','પ્રમાણપત્ર માંગ્યાની તારીખ','ઇન્ટર્નશિપની અરજીની છેલ્લી તારીખ','પરત માંગેલી રકમ'],
  or:['Odia','ମୋ ଅନୁରୋଧର ସ୍ଥିତି କଣ?','ଏବେ ମୁଁ କଣ କରିବି?','ପ୍ରମାଣପତ୍ର ମାଗିଥିବା ତାରିଖ','ଇଣ୍ଟର୍ନସିପ୍ ଆବେଦନର ଶେଷ ତାରିଖ','ଫେରସ୍ତ ମାଗିଥିବା ରାଶି'],
  pa:['Punjabi','ਮੇਰੀ ਬੇਨਤੀ ਦੀ ਸਥਿਤੀ ਕੀ ਹੈ?','ਹੁਣ ਮੈਨੂੰ ਕੀ ਕਰਨਾ ਚਾਹੀਦਾ ਹੈ?','ਸਰਟੀਫਿਕੇਟ ਮੰਗਣ ਦੀ ਤਾਰੀਖ਼','ਇੰਟਰਨਸ਼ਿਪ ਲਈ ਅਰਜ਼ੀ ਦੀ ਆਖ਼ਰੀ ਤਾਰੀਖ਼','ਵਾਪਸ ਮੰਗੀ ਗਈ ਰਕਮ'],
}
export const counterLanguages=Object.freeze(Object.keys(phrases))
export function cardWords(lang) {
  if(!counterLanguages.includes(lang))throw Error('Choose a listed language.')
  const [name,ask,next,request_date,application_deadline,amount]=phrases[lang]
  return {name,ask,next,request_date,application_deadline,amount}
}
export function localizedFacts(rows,lang) {
  const words=cardWords(lang)
  const facts=[]
  for(const f of rows){
    if(!['request_date','application_deadline','amount'].includes(f.role))continue
    const amount=f.role==='amount'
    if(amount && (!Number.isSafeInteger(f.value)||f.value<0||f.value>1e12))continue
    if(!amount && !day(f.value))continue
    const minor=f.value%100
    const rupees=amount ? Math.floor(f.value/100).toLocaleString('en-US') : ''
    const value=amount?'₹'+rupees+(minor?'.'+String(minor).padStart(2,'0'):''):f.value
    facts.push({title:words[f.role],value,role:f.role})
  }
  return facts
}

// Vocabulary at the counter, never a translation or a list of requirements.
// Match only these English nouns. The complete source stays on the checklist.
const nouns=['student id','original id','signed form','receipt','front desk','certificate','application form','invoice']
const labels={
  ta:['மாணவர் அடையாள அட்டை','அசல் அடையாள அட்டை','கையொப்பமிட்ட படிவம்','ரசீது','வரவேற்பு மேசை','சான்றிதழ்','விண்ணப்பப் படிவம்','விலைப்பட்டியல்'],
  hi:['छात्र पहचान पत्र','मूल पहचान पत्र','हस्ताक्षरित फ़ॉर्म','रसीद','स्वागत कक्ष','प्रमाणपत्र','आवेदन पत्र','बिल'],
  te:['విద్యార్థి గుర్తింపు కార్డు','అసలు గుర్తింపు కార్డు','సంతకం చేసిన ఫారం','రసీదు','స్వాగత కేంద్రం','ధ్రువపత్రం','దరఖాస్తు ఫారం','బిల్లు'],
  kn:['ವಿದ್ಯಾರ್ಥಿ ಗುರುತಿನ ಚೀಟಿ','ಮೂಲ ಗುರುತಿನ ಚೀಟಿ','ಸಹಿ ಮಾಡಿದ ನಮೂನೆ','ರಸೀದಿ','ಸ್ವಾಗತ ಕೌಂಟರ್','ಪ್ರಮಾಣಪತ್ರ','ಅರ್ಜಿ ನಮೂನೆ','ಬಿಲ್'],
  ml:['വിദ്യാർഥി തിരിച്ചറിയൽ കാർഡ്','അസൽ തിരിച്ചറിയൽ കാർഡ്','ഒപ്പിട്ട ഫോം','രസീത്','സ്വീകരണ കൗണ്ടർ','സർട്ടിഫിക്കറ്റ്','അപേക്ഷാ ഫോം','ബിൽ'],
  bn:['শিক্ষার্থীর পরিচয়পত্র','মূল পরিচয়পত্র','স্বাক্ষরিত ফর্ম','রসিদ','অভ্যর্থনা কাউন্টার','শংসাপত্র','আবেদনপত্র','বিল'],
  mr:['विद्यार्थी ओळखपत्र','मूळ ओळखपत्र','स्वाक्षरी केलेला फॉर्म','पावती','स्वागत कक्ष','प्रमाणपत्र','अर्जाचा नमुना','बिल'],
  gu:['વિદ્યાર્થી ઓળખપત્ર','અસલ ઓળખપત્ર','સહી કરેલું ફોર્મ','રસીદ','સ્વાગત કાઉન્ટર','પ્રમાણપત્ર','અરજીપત્રક','બિલ'],
  or:['ଛାତ୍ର ପରିଚୟପତ୍ର','ମୂଳ ପରିଚୟପତ୍ର','ଦସ୍ତଖତ ହୋଇଥିବା ଫର୍ମ','ରସିଦ','ସ୍ୱାଗତ କାଉଣ୍ଟର','ପ୍ରମାଣପତ୍ର','ଆବେଦନ ଫର୍ମ','ବିଲ୍'],
  pa:['ਵਿਦਿਆਰਥੀ ਪਛਾਣ ਪੱਤਰ','ਅਸਲ ਪਛਾਣ ਪੱਤਰ','ਦਸਤਖ਼ਤ ਕੀਤਾ ਫਾਰਮ','ਰਸੀਦ','ਸਵਾਗਤ ਕਾਊਂਟਰ','ਸਰਟੀਫਿਕੇਟ','ਅਰਜ਼ੀ ਫਾਰਮ','ਬਿੱਲ'],
}
const nounPattern=new RegExp('(?:^|[\\s(,])('+nouns.join('|')+')(?=$|[\\s).,;:!?])','gi')
export function wordHints(steps,lang){
  if(!counterLanguages.includes(lang))throw Error('Choose a listed language.')
  const seen=new Map()
  for(const step of steps){
    for(const [,source] of step.matchAll(nounPattern)){
      const index=nouns.indexOf(source.toLowerCase())
      if(!seen.has(index))seen.set(index,{source,label:labels[lang][index]})
    }
  }
  return [...seen.values()]
}
