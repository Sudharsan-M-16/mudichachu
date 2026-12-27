// A concordance, never an answer. Ranking points to complete original lines.
// The vocabulary is deliberately small. Other words still match literally.
import {sourceParts} from './thread.mjs'
import {unverified} from './next.mjs'

const groups=[
  'identity id அடையாள அடையாளம் அட்டை அட்டையைக் पहचान कार्ड',
  'original originals அசல் அசலை ஒரிஜினல் orijinal मूल असली',
  'copy copies xerox scan photocopies photocopy நகல் நகலை ஜெராக்ஸ் कॉपी प्रति फोटोकॉपी',
  'signed sign signature signatures கையொப்பம் கையெழுத்து kaiyezhuthu हस्ताक्षर',
  'receipt receipts ரசீது ரசீதை rasithu raseed रसीद',
  'fee fees pay payment cost charge charges amount பணம் கட்டணம் செலுத்த evlo thogai शुल्क भुगतान राशि',
  'claim reimbursement refund reimburse repaid திருப்பி दावा प्रतिपूर्ति',
  'invoice bill bills ரசீது பில் பில்லை बिल',
  'rejected returned return rejection refused திருப்பி நிராகரிப்பு अस्वीकृत लौटाया',
  'leave விடுப்பு viduppu छुट्टी अवकाश',
  'approval approved approve permission அனுமதி ஒப்புதல் கிடைத்ததா मंजूरी स्वीकृति अनुमति',
  'form forms application apply விண்ணப்பம் விண்ணப்பப் படிவம் आवेदन फॉर्म',
  'deadline due apply submit கடைசி இறுதி சமர்ப்பிக்க kadaisi अंतिम जमा',
  'reply response update respond decision review answer பதில் பதிலளிப்போம் தகவல் badhil pathil jawab जवाब उत्तर',
  'where counter location room window desk எங்கே எங்கு இடம் அறை enga yenga कहाँ कमरा काउंटर',
  'pickup collect collection collecting பெறவும் வாங்க பெற எடுத்துக்கொள்ள vaanga வாங்கணும் लेना प्राप्त',
  'hours timing time opens start closes நேரம் நேரத்தில் மணி neram நேரத்துக்கு எத்தனை samay बजे समय',
  'proxy representative behalf parent friend relative பெற்றோர் நண்பர் சார்பாக பதிலாக badhila प्रतिनिधि रिश्तेदार जगह',
  'certificate bonafide சான்றிதழ் சான்றிதழை प्रमाणपत्र प्रमाण',
]
const aliases=new Map()
function add(key,topic){
  if(!aliases.has(key))aliases.set(key,new Set())
  aliases.get(key).add(topic)
}
for(const [index,group] of groups.entries())
  for(const word of group.split(' '))add(word.normalize('NFKC'),'#'+index)

const stop=new Set(('a the are an this that these me my do does did i can is should will would am have has was were in of on it at to be and or need they what which for if your by from with how when why please can must venuma irukka kab hai').split(' '))
function tokens(s){
  return (s.normalize('NFKC').toLowerCase().replace(/[०-९௦-௯]/gu,c=>String(c.codePointAt(0)%16-6))
    .match(/[\p{L}\p{N}][\p{L}\p{M}\p{N}]*/gu)||[])
}
function features(s){
  const terms=new Set()
  const words=tokens(s).filter(w=>!stop.has(w))
  // A question word alone is a weak place cue. In a longer question
  // require the actual subject to match before showing any directions.
  const direction=new Set(['where','எங்கே','எங்கு','enga','yenga','कहाँ'])
  const specific=words.some(w=>!direction.has(w)&&!['go','போகணும்','போக','pogum','ponum','जाना'].includes(w))
  for(const word of words){
    if(direction.has(word)&&specific)continue
    terms.add(word)
    for(const t of aliases.get(word)||[])terms.add(t)
  }
  const phrase=' '+words.join(' ')+' '
  const cue=word=>{for(const t of aliases.get(word))terms.add(t)}
  if(/ (?:last date|due date|cut off) /.test(phrase))cue('deadline')
  if(/ (?:another person|someone else|on behalf) /.test(phrase))cue('proxy')
  if(/ (?:from|between) \d/.test(phrase)&&/ (?:\d+ ?)(?:am|pm) /.test(phrase))cue('hours')
  return terms
}

export function matches(lines,question){
  if(typeof question!=='string'||question.length>240)return []
  const wanted=features(question)
  if(!wanted.size)return []
  return lines.map((line,i)=>{
    const found=features(line)
    let score=0
    for(const t of wanted)if(found.has(t))score+=t.startsWith('#')?2:3
    return {i,score}
  }).filter(r=>r.score).sort((a,b)=>b.score-a.score||a.i-b.i).map(r=>r.i)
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
