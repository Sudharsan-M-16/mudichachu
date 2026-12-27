// Read-only interpretation. Store only the requester's packing choices.
// Recognize complete instructions, never a date embedded in unrelated prose.
import {earlierSource,unverified} from './next.mjs'

import {compareMove,currentStep,pendingMove} from './changes.mjs'

const months='January February March April May June July August September October November December'.split(' ')
const placePattern=/^(?:(?:window|counter|desk|room) [a-z]?\d{1,4}[a-z]?|(?:academic|administration|college|registrar’s|registrar's|accounts|exam) office)$/i
const slot=/^(?:please )?(?:collect|pick up) (?:your |the )?(?:bonafide |bonafide student )?certificate (?:at|from) (?:the )?(.{1,40}?) on (\d{1,2} [a-z]+ 20\d\d|20\d\d-\d\d-\d\d)(?: from (\d{1,2}(?::\d\d)? ?[ap]m) to (\d{1,2}(?::\d\d)? ?[ap]m)(?: IST)?)?\.?$/i
const requirement=/^(if collecting for someone else, )?(?:please )?(?:bring|carry|show|present) (?:a |an |the |your )?((original |signed |photocopy of (?:your |the )?|copy of (?:your |the )?)?(student id(?: card)?|id(?: card)?|identity card|collection slip|receipt|application form|authorization letter|authorisation letter|fee receipt|photo))( only if collecting for someone else)?\.?$/i
const visit=/\b(?:collect(?:ion|ing)?|pickup|pick up|window \d+|counter \d+|in person)\b|பெறவும்|வாருங்கள்|ले जाएँ/iu
const documentHint=/\b(?:bring|carry|original|photocopy)\b|அசல்|मूल|लाएँ/iu
const two=n=>String(n).padStart(2,'0')
const india=ms=>new Date(ms+330*60000).toISOString()
export function pickupDay(ms=Date.now()){return india(ms).slice(0,10)}
function validDate(s){
  if(!/^20\d\d-\d\d-\d\d$/.test(s))return false
  const day=Date.parse(s+'T00:00:00Z')
  return Number.isFinite(day)&&new Date(day).toISOString().slice(0,10)===s
}
export function clock(m){
  const h=Math.floor(m/60), minute=m%60
  return (h%12||12)+(minute?':'+two(minute):'')+(h<12?' AM':' PM')
}
function minutes(s){
  const match=/^(0?[1-9]|1[012])(?::([0-5]\d))? ?([ap])m$/i.exec(s)
  if(!match)return null
  return (Number(match[1])%12+(match[3].toLowerCase()==='p'?12:0))*60+Number(match[2]||0)
}
function label(day){
  const [y,m,d]=day.split('-')
  return Number(d)+' '+months[Number(m)-1]+' '+y
}
const documentLines={
  original:'Bring your original student ID.',
  copy:'Bring a photocopy of your student ID.',
  receipt:'Bring the original receipt.',
}
export function collectionText({day,start,end,place,document,proxy}){
  const valid=v=>/^([01]\d|2[0-3]):[0-5]\d$/.test(v)
  if(!validDate(day)||!valid(start)||!valid(end)||start>=end||!placePattern.test(place)||
    !Object.hasOwn(documentLines,document)||typeof proxy!=='boolean')return null
  const time=v=>clock(Number(v.slice(0,2))*60+Number(v.slice(3)))
  return [documentLines[document],...(proxy?['If collecting for someone else, bring a signed collection slip.']:[]),
    `Collect your certificate at ${place} on ${label(day)} from ${time(start)} to ${time(end)}.`].join('\n')
}
// A dated fictional example for Pages. After closing use the next calendar date, without suggesting real opening hours.
export function samplePickup(at=Date.now()){
  const indiaDay=pickupDay(at)
  const day=india(at).slice(11,16)>='16:00'?pickupDay(at+86400000):indiaDay
  return collectionText({day,start:'09:00',end:'16:00',place:'Window 3',document:'original',proxy:true})
}
export function parseWindow(q){
  const match=slot.exec(q)
  if(!match||!placePattern.test(match[1]))return
  let day=match[2]
  if(day.includes(' ')){
    const [d,m,y]=day.split(' ')
    day=y+'-'+two(months.findIndex(v=>v.toLowerCase()===m.toLowerCase())+1)+'-'+two(d)
  }
  if(!validDate(day))return
  const start=minutes(match[3]),end=minutes(match[4])
  if(match[3]&&(start===null||end===null||start>=end))return
  return {place:match[1],day,date:label(day),start,end,hours:start===null?'':clock(start)+' – '+clock(end)+' IST'}
}

export function pickupSources(t){
  const rows=(t.outstanding||[]).map((line,i)=>({line,source:earlierSource(t,i)}))
  for(const [i,line] of (t.reply?.quotes||[]).entries()){
    rows.push({line,source:t.reply,role:t.reply.roles?.[i]})
  }
  return rows.map(({line,source,role},index)=>{
    const notice=t.notices?.find(n=>n.source===source?.source&&n.channel===source?.channel)
    const ticket=source?.ticket_version&&t.ticket
    const from=source?.channel||(ticket?(ticket.unit?'Assigned office':'Office simulation'):'Reviewed reply')
    return {index,line,effective:currentStep(t,line,source),role:role||source?.role,source:source?.source,from,
      conflict:!!source?.conflict,guest:unverified(source),
      recorded:notice?.time||source?.recorded||ticket?.events?.[source.ticket_version-1]?.time}
  })
}

export function tripApplies(t){
  if(['Completed','Cancelled'].includes(t.stage)||t.archived||
    t.category&&!['academic','finance'].includes(t.category))return false
  const lines=[...(t.outstanding||[]),...(t.reply?.quotes||[])]
  return lines.some(q=>visit.test(q)) || lines.some(q=>documentHint.test(q))&&
    (visit.test(t.text||'')||/\bcertificate\b|சான்றிதழ்|प्रमाणपत्र/iu.test(t.text||''))
}

export function packingFor(t,now=Date.now()){
  const bag=t.packing
  if(!bag)return {current:false,person:'unknown',packed:[]}
  if(!Number.isSafeInteger(bag.time)||Math.abs(bag.time)>864000000000||
    bag.time*1000>now+30000||pickupDay(bag.time*1000)!==pickupDay(now)||
    !Array.isArray(bag.packed))return {current:false,person:'unknown',packed:[],expired:true}
  return {current:bag.current===true,person:bag.person,packed:bag.packed}
}
// Use all retained lines in each active source. A partial extraction could
// hide "do not come yet" or a separate restriction on who may collect.
function completeSources(rows){
  const sources=new Map()
  for(const row of rows){
    if(typeof row.source!=='string')return false
    if(!sources.has(row.source))sources.set(row.source,new Set())
    sources.get(row.source).add(row.line)
  }
  for(const [source,selected] of sources){
    const lines=source.split(/\r?\n/).map(s=>s.trim()).filter(Boolean)
    if(!lines.length||lines.some(line=>!selected.has(line))||[...selected].some(q=>!lines.includes(q)))return false
  }
  return true
}

export function pickup(t,now=Date.now(),bag=packingFor(t,now)){
  const rows=pickupSources(t), docs=[], windows=[]
  let unknown=!completeSources(rows)
  for(const row of rows){
    const doc=requirement.exec(row.line)
    const window=parseWindow(row.effective)
    if(doc){
      const conditional=!!(doc[1]||doc[5])
      if(doc[1]&&doc[5] || row.role&&row.role!==(conditional?'condition':'document'))unknown=true
      if(docs.some(d=>d.line===row.line))continue
      docs.push({...row,conditional,name:doc[2],item:doc[4].toLowerCase().replace(/^(?:student )?id(?: card)?|^identity card$/,'id'),
        kind:doc[3]?.trim().split(' ')[0].toLowerCase()||'unspecified',
        packed:bag.packed.includes(row.index),applies:!conditional||bag.person==='proxy'})
    }else if(window){
      if(row.role&&row.role!=='action')unknown=true
      windows.push({...window,slotSource:row.line})
    }else if(!/^(?:your|the) (?:bonafide )?certificate is ready(?: for collection)?\.?$/i.test(row.line)||row.role&&row.role!=='status')unknown=true
  }
  const clashes=docs.some(a=>docs.some(b=>a.item===b.item&&(a.conditional!==b.conditional||a.kind!==b.kind)))
  const confirmed=windows.filter(w=>w.hours)
  const view={rows,docs,conditional:docs.some(d=>d.conditional),...confirmed[0]||windows[0]}
  const result=(state,title,next,question='',topic='details')=>({...view,state,title,next,question,topic})
  const full='Could you confirm the pickup date, collection hours, counter and which documents I should bring?'
  if(t.external?.pending||t.ticket?.pending)return result('pending','New reply','Review the reply before leaving.')
  const withoutSlot=()=>{for(const key of ['place','day','date','start','end','hours','slotSource'])delete view[key]}
  const update=pendingMove(t)
  if(update){
    withoutSlot()
    const {from,to}=compareMove(t,update)
    const action=to?`Check the change from ${from} to ${to}.`:'Confirm whether the announcement applies to your visit.'
    const question=to?`Could you confirm the change from ${from} to ${to} and whether the original date and hours still apply?`:full
    return result('conflict','Not ready · check the update',action,question,'conflict')
  }
  if(t.clockSkew){
    withoutSlot()
    return result('verify','Check your clock','Your device and My Desk disagree on the time. Check your clock and refresh My Desk.')
  }
  if(rows.some(x=>x.conflict)){
    withoutSlot()
    return result('conflict','Check the notice','Compare the notice with your approved request.',full)
  }
  if(rows.some(row=>row.guest))return result('verify','Check the sender','Confirm the link reply with a trusted contact.','Could the office confirm these pickup instructions directly?','contact')
  if(clashes||new Set(windows.map(w=>[w.day,w.place.toLowerCase()].join('|'))).size>1||
    new Set(confirmed.map(w=>w.hours)).size>1){
    withoutSlot()
    return result('conflict','Instructions disagree','Compare both sources before travelling.',clashes?
      'Which documents are required for collection, and do I need originals or copies?':
      'I have different collection instructions. Which date, hours and counter should I use?',clashes?'documents':'conflict')
  }
  if(['seen','received'].includes(t.ticket?.status))return result('pending','Waiting for the office','Check for an updated reply.')
  if(t.ticket){
    // A pickup update has its own decision. All other revisions still invalidate an old reply.
    const history=t.ticket.events||[]
    let newer=0
    while(history.at(-1-newer)?.status==='pickup update')newer++
    if(t.reply?.ticket_version!==t.ticket.version-newer||history.at(-1-newer)?.text!==t.reply?.source)
      return result('verify','Check the source','These details do not match the latest office response.',full)
  }
  if((t.ticket&&t.ticket.status!=='resolved')||t.stage!=='Action required'||['unclear','rejected'].includes(t.reply?.kind)||
    t.context?.clarify||t.context?.depends_on||unknown){
    return result('unknown','Check with the office','A condition or instruction still needs clarification.',full)
  }
  if(!view.day)return result('unknown','Pickup details needed','Ask for a dated collection window and place.',full)
  if(!view.hours)return result('unknown','Hours missing','Check the collection hours before leaving.','What are the pickup hours on '+view.date+' at '+view.place+'?','hours')
  const deadline=t.facts?.find(f=>f.role==='application_deadline')?.value
  const requested=t.facts?.find(f=>f.role==='request_date')?.value
  if([deadline,t.deadline].some(d=>d&&view.day>d)||requested&&view.day<requested)
    return result('conflict','Check the dates','The pickup falls outside the dates on your request.','Could you check the pickup date against my request and deadline?','deadline')
  const stamp=india(now), day=stamp.slice(0,10)
  const minute=Number(stamp.slice(11,13))*60+Number(stamp.slice(14,16))
  if(day>view.day||day===view.day&&minute>=view.end)
    return result('past','Pickup window passed','Ask for another collection time.','The collection window has passed. When and where can I collect it next?','past')
  if(!docs.length)return result('unknown','Check what to bring','No document list was confirmed.','What should I bring for collection? Do you need originals or copies?','documents')
  if(docs.some(d=>d.applies&&d.kind==='unspecified'))
    return result('unknown','Check which version to bring','The office did not say which document format it accepts.',
      'Should I bring originals or are photocopies enough?','documents')
  const early=day<view.day||minute<view.start
  if(bag.expired&&!early)return result('verify','Check again today','The previous packing check has expired.')
  if(view.conditional&&!['self','proxy'].includes(bag.person))
    return result('condition','Who is collecting?','Check which requirements apply to you.','What do I need if I collect on someone else’s behalf?','proxy')
  const missing=docs.filter(d=>d.applies&&!d.packed)
  if(missing.length)return result('missing',missing.length===1?'One item to pack':missing.length+' items to pack','Pack '+missing[0].name+'.')
  if(!bag.current)return result('verify','Review before leaving','Check that the instructions are current and apply to you.')
  // Exclude any started minute. For a future slot only budget from opening.
  const closes=Date.parse(view.day+'T00:00:00+05:30')+view.end*60000
  view.wholeMinutes=early?view.end-view.start:Math.floor((closes-now)/60000)
  if(view.wholeMinutes<1)return result('closing','Less than a minute left',
    'Check with the office before leaving.','Could you confirm another pickup time?','another')
  if(early)return result('later','Packed for later','Pickup starts '+view.date+' at '+clock(view.start)+' IST.')
  return result('ready','Ready for pickup','Your items are packed. The stated window ends at '+clock(view.end)+' IST.')
}
// Fixed questions. Preserve office text and dates literally, even in a different script.
const questions={
  another:['வேறொரு நேரத்தில் வந்து பெற்றுக்கொள்ளலாமா?','क्या मैं किसी और समय आकर ले सकता हूँ?'],
  details:['எந்த நாளில், எந்த நேரத்தில், எங்கே வர வேண்டும்? என்னென்ன ஆவணங்களைக் கொண்டு வர வேண்டும்?',
    'किस दिन, किस समय और कहाँ आना है? कौन से दस्तावेज़ साथ लाने हैं?'],
  contact:['இந்த விவரங்களை அலுவலகம் நேரடியாக உறுதிப்படுத்த முடியுமா?',
    'क्या दफ़्तर इन निर्देशों की सीधे पुष्टि कर सकता है?'],
  documents:['என்னென்ன ஆவணங்கள் வேண்டும்? அசல் வேண்டுமா, நகல் போதுமா?',
    'कौन से दस्तावेज़ लाने हैं? मूल दस्तावेज़ चाहिए या फ़ोटोकॉपी चलेगी?'],
  conflict:['வெவ்வேறு தகவல்கள் கிடைத்துள்ளன. எந்த நாள், நேரம், கவுன்டர் சரி?',
    'मुझे अलग-अलग जानकारी मिली है। सही तारीख, समय और काउंटर बता सकते हैं?'],
  deadline:['என் கோரிக்கையையும் கடைசித் தேதியையும் பார்த்து, நான் வர வேண்டிய தேதியை உறுதிப்படுத்த முடியுமா?',
    'मेरे अनुरोध और आखिरी तारीख को देखकर बता सकते हैं कि मुझे किस दिन आना है?'],
  past:['குறிப்பிட்ட நேரம் முடிந்துவிட்டது. அடுத்து எப்போது, எங்கே வரலாம்?',
    'बताया गया समय निकल गया है। अब कब और कहाँ आना है?'],
  proxy:['வேறொருவர் சார்பாகப் பெற என்ன கொண்டு வர வேண்டும்?',
    'किसी और की ओर से लेने के लिए मुझे क्या लाना होगा?'],
}
export function pickupQuestion(view,language){
  if(!view.question)return ''
  if(!['ta','hi'].includes(language))return view.question
  if(view.topic==='hours'&&view.place&&view.date)
    return view.date+' · '+view.place+' — '+(language==='ta'?'எந்த நேரத்தில் வரலாம்?':'किस समय आना है?')
  return (questions[view.topic]||questions.details)[language==='ta'?0:1]
}
