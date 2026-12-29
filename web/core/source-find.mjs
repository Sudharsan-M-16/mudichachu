// A concordance, never an answer. Ranking points to complete original lines.
// The vocabulary is deliberately small. Other words still match literally.
import {sourceParts} from './thread.mjs'
import {unverified} from './next.mjs'

const groups=[
  'identity identification id அடையாள அடையாளம் அட்டை அட்டையைக் पहचान कार्ड',
  'original originals அசல் அசலை ஒரிஜினல் orijinal मूल असली',
  'copy copies xerox scan photocopies photocopy நகல் நகலை ஜெராக்ஸ் कॉपी प्रति फोटोकॉपी',
  'signed sign signature signatures கையொப்பம் கையெழுத்து kaiyezhuthu हस्ताक्षर',
  'receipt receipts ரசீது ரசீதை rasithu raseed रसीद',
  'fee fees pay payment cost charge charges deposit price amount பணம் கட்டணம் தொகை செலுத்த evlo thogai எவ்வளவு शुल्क भुगतान राशि',
  'claim reimbursement refund reimburse repaid திருப்பி दावा प्रतिपूर्ति',
  'invoice bill bills ரசீது பில் பில்லை बिल',
  'rejected returned return rejection refused திருப்பி நிராகரிப்பு अस्वीकृत लौटाया',
  'leave விடுப்பு viduppu छुट्टी अवकाश',
  'approval approved approve permission அனுமதி ஒப்புதல் கிடைத்ததா मंजूरी स्वीकृति अनुमति',
  'form forms application apply விண்ணப்பம் விண்ணப்பப் விண்ணப்பத்தை விண்ணப்பத்தைச் படிவம் படிவத்தை படிவத்தைச் आवेदन फॉर्म फ़ॉर्म',
  'deadline due apply submit கடைசி இறுதி சமர்ப்பிக்க kadaisi अंतिम आखिरी जमा',
  'reply response update respond decision review answer பதில் பதிலளிப்போம் தகவல் badhil pathil jawab जवाब उत्तर',
  'where counter location room window desk எங்கே எங்கு இடம் அறை enga yenga कहाँ कमरा काउंटर கவுண்டர் கவுன்டர் சாளரம்',
  'counter window கவுண்டர் கவுன்டர் சாளரம் काउंटर',
  'room அறை कमरा',
  'pass passes பாஸ் पास',
  'pickup collect collection collecting பெறவும் வாங்க பெற வாங்கலாமா எடுத்துக்கொள்ள vaanga வாங்கணும் लेना प्राप्त',
  'hours timing time open opens start starts closes நேரம் நேரத்தில் மணி neram நேரத்துக்கு எத்தனை திறக்கும் மூடும் samay बजे समय',
  'proxy representative behalf parent parents friend friends relative relatives பெற்றோர் நண்பர் சார்பாக பதிலாக badhila प्रतिनिधि रिश्तेदार जगह',
  'certificate bonafide சான்றிதழ் சான்றிதழை प्रमाणपत्र प्रमाण',
]
const aliases=new Map()
// A fee for one service is not evidence of the price of another service.
// Require the named service even when the question and source use different scripts.
const scopes=[
  'hostel விடுதி விடுதிக் மாணவர்விடுதி छात्रावास हॉस्टल होस्टल',
  'library நூலக நூலகக் நூலகம் நூலகத்தில் நூலகத்தின் पुस्तकालय लाइब्रेरी',
  'exam exams examination தேர்வு தேர்வுக் தேர்வுக்கான தேர்வில் தேர்வின் परीक्षा',
  'bus buses பேருந்து பேருந்துக் பஸ் பேருந்தில் बस',
  'sports sport விளையாட்டு விளையாட்டுக் खेल',
  'lab laboratory ஆய்வகம் ஆய்வக ஆய்வகக் प्रयोगशाला लैब',
  'canteen cafeteria உணவகம் உணவகக் உணவக கேன்டீன் कैंटीन कैन्टीन',
  'hospital மருத்துவமனை மருத்துவமனைக் अस्पताल',
  'scholarship உதவித்தொகை உதவித்தொகைப் छात्रवृत्ति',
]
const relatives=[
  'sister sisters அக்கா தங்கை சகோதரி akka thangai thangachi बहन बहिन',
  'brother brothers அண்ணன் தம்பி சகோதரன் anna thambi भाई',
  'mother mom mum அம்மா தாயார் amma मां माँ माता',
  'father dad அப்பா தந்தை appa पिता',
]
function add(key,topic){
  if(!aliases.has(key))aliases.set(key,new Set())
  aliases.get(key).add(topic)
}
for(const [index,group] of groups.entries())
  for(const word of group.split(' '))add(word.normalize('NFKC'),'#'+index)
for(const [index,group] of scopes.entries())
  for(const word of group.split(' '))add(word.normalize('NFKC'),'#scope'+index)
for(const [index,group] of relatives.entries())
  for(const word of group.split(' '))add(word.normalize('NFKC'),'#relative'+index)

const stop=new Set(('a the are an this that these there me my do does did i can is should will would am have has was were in of on it at to be and or need they what which for if your by from with how when why please must venuma irukka kab hai').split(' '))
// Keep the original punctuation for units. Tokenization would lose ₹ and
// turn "10 AM" into a bare number after removing the verb "am".
const money=/(?:₹|\b(?:inr|rs)\.?|ரூ\.?|रु\.?)\s*\d|\d\s*(?:rupees?\b|ரூபாய்|रुपये)/u
const clock=/(?<![\p{L}\d:.])(?:(?:0?[1-9]|1[0-2])(?::[0-5]\d)?\s*(?:[ap]\.?m\.?|noon|midnight)|(?:[01]?\d|2[0-3]):[0-5]\d)(?![\p{L}\d])/u
// தொகை is also the end of உதவித்தொகை (scholarship). A form question
// must not be rerouted to an unrelated price because of that suffix.
const amountQuestion=/\b(?:how much|amount|price|evlo|thogai)\b|எவ்வளவு|(?<![\p{L}\p{M}])தொகை|राशि|कितन[ाी]/u
// Common request verbs aren't qualifications. Unrecognized subject words
// such as "cycle" in "cycle pass" must appear on the same line as a hit.
const fillers=new Set('who whom whose get go use give take bring show carry send ask tell much card instead requirement required needed necessary supposed allowed permitted milega kya pannalama mudiyuma'.split(' '))
const feeFillers=new Set('என் என்ன எவ்வளவு எத்தனை எது எங்கே எப்படி ஆகும் இருக்கா இருக்கிறது வேண்டும் ஏது கட்டணமா कितना कितनी कैसे क्या कितने है हैं का की के में मुझे देना होगा'.split(' '))
function features(s){
  const terms=new Set()
  const text=s.normalize('NFKC').toLowerCase().replace(/[०-९௦-௯]/gu,c=>String(c.codePointAt(0)%16-6))
  const all=text.match(/[\p{L}\p{N}][\p{L}\p{M}\p{N}]*/gu)||[]
  const words=all.filter(w=>!stop.has(w))
  // A question word alone is a weak place cue. In a longer question
  // require the actual subject to match before showing any directions.
  const direction=new Set(['where','எங்கே','எங்கு','enga','yenga','कहाँ'])
  const specific=words.some(w=>!direction.has(w)&&!['go','போகணும்','போக','pogum','ponum','जाना'].includes(w))
  for(const word of words){
    if(direction.has(word)&&specific)continue
    terms.add(word)
    for(const t of aliases.get(word)||[])terms.add(t)
  }
  const phrase=' '+all.join(' ')+' '
  const cue=word=>{for(const t of aliases.get(word))terms.add(t)}
  const datePhrase=/ (?:last (?:day|date)|due date|closing date|cut off) /.test(phrase)
  const proxyPhrase=/ (?:another person|someone else|on behalf|authorized representative|authorised representative|வேறு நபர்|மற்றொருவர்|प्रतिनिधि|किसी और) /u.test(phrase)
  if(datePhrase)cue('deadline')
  if(proxyPhrase)cue('proxy')
  const priced=money.test(text)
  if(clock.test(text))cue('hours')
  const amount=amountQuestion.test(text)&&![...aliases.get('hours')].some(t=>terms.has(t))
  // "How much is due?" asks for a price. Keep explicit deadline cues
  // separate so a line that contains only a date cannot outrank the price.
  const deadline=datePhrase||/ (?:deadline|kadaisi|கடைசி|இறுதி|अंतिम|आखिरी) /.test(phrase)||
    (!amount&&words.includes('due'))
  if(priced||amount)cue('fee')
  const byDate=deadline||/ (?:apply|submit|pay|hand in|send) (?:[\p{L}\p{M}]+ ){0,5}by /u.test(phrase)
  const named=[...terms].some(t=>t.startsWith('#relative'))
  return {terms,priced,amount,datePhrase,proxyPhrase,deadline,byDate,named}
}

export function matches(lines,question){
  if(typeof question!=='string'||question.length>240)return []
  const {terms:wanted,amount,datePhrase,proxyPhrase,deadline,named}=features(question)
  if(!wanted.size)return []
  // Restrict topic expansion. For subjects outside the small vocabulary,
  // keep the existing literal concordance (including partial word overlap).
  const topic=[...wanted].some(t=>t.startsWith('#'))
  const scoped=[...wanted].some(t=>t.startsWith('#scope'))
  const subjects=[...wanted].filter(t=>t.startsWith('#')&&!t.startsWith('#scope')&&!t.startsWith('#relative'))
  const asksFee=[...aliases.get('fee')].some(t=>wanted.has(t))
  const qualifiers=[...wanted].filter(t=>{
    if(/^\d+$/.test(t)||t.startsWith('#scope')||t.startsWith('#relative'))return true
    // Unrecognized fee subjects must not silently become "any price".
    if(asksFee&&/[\u0900-\u097f\u0b80-\u0bff]/u.test(t)&&!aliases.has(t))return !feeFillers.has(t)
    if(!topic||!/^[a-z]+$/.test(t)||fillers.has(t)||aliases.has(t))return false
    if(datePhrase&&['last','date','day','cut','off','closing'].includes(t))return false
    if(proxyPhrase&&['another','person','someone','else'].includes(t))return false
    return true
  })
  const hits=[]
  for(const [i,line] of lines.entries()){
    const source=features(line)
    const {terms:found,priced,byDate}=source
    if(deadline&&!byDate)continue
    if(asksFee&&![...aliases.get('fee')].some(t=>found.has(t)))continue
    // Show a general proxy condition for inspection, below a direct match.
    // A different named relative must never satisfy the requested role.
    const generic=named&&source.proxyPhrase&&!source.named
    if(!qualifiers.every(t=>found.has(t)||(generic&&t.startsWith('#relative'))))continue
    if(scoped&&subjects.length&&!subjects.some(t=>found.has(t)))continue
    let score=generic?1:0
    for(const t of wanted)if(found.has(t))score+=t.startsWith('#')?2:3
    if(score)hits.push({i,score,priced,generic})
  }
  const preferred=amount&&hits.some(r=>r.priced)?hits.filter(r=>r.priced):hits
  return preferred.sort((a,b)=>Number(a.generic)-Number(b.generic)||b.score-a.score||a.i-b.i).map(r=>r.i)
}

export function books(task){
  // A server part selects only the current reviewed reply or one attached notice.
  // Never merge a bearer response with the listener's own transcript.
  const list=[]
  function push(label,text,part=null){
    if(typeof text==='string'&&text.trim())list.push({
      label,text,part,lines:text.split(/\r\n|[\r\n\u0085\u2028\u2029]/u).filter(v=>v.trim())
    })
  }
  const held=task.ticket?.pending||task.external||task.link?.active||task.carry?.some(row=>row.conflict)
  function addReply(row,title,current){
    if(!row?.source)return
    const guest=unverified(row)
    for(const [label,text] of sourceParts(row)){
      const part=current&&!guest&&!held&&!row.transcribed?-1:null
      push([title,label].filter(Boolean).join(' · '),text,part)
    }
  }
  for(const c of [...(task.changes||[])].reverse()){
    push('Pickup update · '+c.origin+' · '+c.state,c.text)
  }
  addReply(task.reply,task.changes?.length?'Original reply · compare pickup updates':'Latest reviewed reply',true)
  task.notices?.forEach((n,i)=>{
    const conflict=n.conflicts?.length
    push(['Notice '+(i+1),n.channel,conflict?'conflict recorded':''].filter(Boolean).join(' · '),
      n.source,held||conflict?null:i)
  })
  task.prior?.forEach((r,i)=>addReply(r,'Earlier reply '+(i+1),false))
  return list
}
