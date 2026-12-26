// Read-only suggestions. Only an explicit user command can change a task or a date.
const dayMs = 86400000
function day(value){
  if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value))return null
  const ms=Date.parse(value+'T00:00:00Z')
  return Number.isFinite(ms)&&new Date(ms).toISOString().slice(0,10)===value ? value : null
}

export function checklist(task) {
  if (['Cancelled','Completed'].includes(task.stage) || task.ticket?.pending || task.stage==='Clarify') return []
  const selected=[...(task.outstanding||[]),...(task.reply?.quotes||[]).filter((_,i)=>!task.checked?.[i])]
  if([...(task.outstanding||[]),...(task.reply?.quotes||[])].some(text=>typeof text!=='string'||/[\x00-\x09\x0b-\x1f\u202a-\u202e\u2066-\u2069]/.test(text)))return []
  return [...new Set(selected)]
}

export function guidance(t,today) {
  if (['Completed','Cancelled'].includes(t.stage)||t.archived)return null
  const info=(kind,text,order)=>({kind,text,order})
  if(t.ticket?.pending)return info('reply','Review the new office reply',0)
  if(t.stage==='Clarify')return info('clarify','Check the missing detail before you act',1)
  const open=(t.outstanding?.length||0)+(t.checked?.filter(v=>!v).length||0)
  if(open)return info('steps',open===1?'One step left':open+' steps left',1)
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
    const earlier=new Date(Date.parse(deadline+'T00:00:00Z')-dayMs).toISOString().slice(0,10)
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
