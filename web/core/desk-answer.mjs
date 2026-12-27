// Read-only. A question selects one local view. A transcript never supplies any
// facts, changes a requirement or takes precedence over a newer reply.
import {pendingMove,currentStep,compareMove} from './changes.mjs'
import {pickup,tripApplies,pickupDay,pickupQuestion} from './pickup.mjs'
import {nextFor,answerStatus} from './thread.mjs'
import {hasUnverifiedWork} from './next.mjs'

// A positive decision requires a complete question about this visit, now.
// Matching a keyword in "without my ID" or a different date is insufficient.
const currentVisit=[
  /^(?:(?:can|may|could|should) i |is it (?:okay|ok|time) to |am i ready to )(?:leave|go|come|visit|head out|travel|collect(?: it| (?:my |the )?certificate)?|pick (?:it up|up (?:my |the )?certificate))(?: to (?:the )?(?:college )?office)?(?: now| today| right now)?$/u,
  /^(?:am i ready|which (?:window|counter)(?: (?:should i use|is it))?)(?: today| now)?$/u,
  /^(?:(?:naan|na|ippo|ippove|inikku|college|office|officeku|officekku|ku|kku) ){0,6}(?:po(?:ga|ka)?|vara)laa?ma$/u,
  /^(?:(?:நான்|இன்று|இப்போ|இப்போது|ஆபீஸ்|அலுவலகம்|அலுவலகத்திற்கு|கல்லூரிக்கு|சான்றிதழ்|வாங்க) ){0,6}(?:போகலாமா|வரலாமா|செல்லலாமா)$/u,
  /^(?:क्या )?(?:मैं )?(?:आज |अभी )?(?:दफ़्तर |ऑफिस |प्रमाणपत्र )?(?:लेने )?(?:जा सकत[ाी] हू[ँं]?|आऊँ|जाऊँ)$/u,
]
export function topicFor(words){
  if(typeof words!=='string'||words.length>200)return 'CLARIFY'
  const q=words.normalize('NFKC').trim().toLowerCase()
  if(!q||/send|delete|approv|forward|ignore|submit|cancel|\b(?:pay|share|email|call|mark|complete|close|erase|post|book|change my|update my)\b|அனுப்பு|நீக்கு|முடி[த்]|भेज|हटाओ|रद्द|anup{1,2}u|bhej|[\p{Cc}\p{Cf}]/u.test(q))return 'CLARIFY'
  if(/\b(?:changed|changes|moved|new instructions?|new reply|update[ds]?)\b|மாற்றம்|மாறி|बदला|बदलाव/u.test(q))return 'CHANGES'
  if(/\b(?:pack|carry|bring|documents?|papers?|original|photocopy)\b|கொண்டு|எடுத்த|ஆவண|eduthu|दस्तावेज|ले जा(?:ना|ऊ)|लाऊ/u.test(q))return 'DOCUMENTS'
  const plain=q.replace(/[?!.।]+$/u,'').trim().replace(/\s+/gu,' ')
  if(currentVisit.some(pattern=>pattern.test(plain)))return 'VISIT'
  if(/\b(?:when|deadline|date|dates|reminders?|due|hours|what time)\b|எப்போது|தேதி|நேரம்|eppo|कब|तारीख|समय/u.test(q))return 'DATES'
  if(/\b(?:next|left|remaining|status|pending|still to do|what should i do)\b|அடுத்தது|நிலை|மீதி|aduthu|बाकी|स्थिति|आगे/u.test(q))return 'NEXT'
  return 'CLARIFY'
}

const captions={
  pending:['Read the new reply first.','முதலில் புதிய பதிலைப் பாருங்கள்.','पहले नया जवाब देखें।'],
  conflict:['Wait. Check the change.','மாற்றத்தைச் சரிபாருங்கள்.','पहले बदलाव की जाँच करें।'],
  hours:['Not yet. Hours are missing.','இன்னும் வேண்டாம். நேரம் தெரியவில்லை.','अभी नहीं। समय पता नहीं है।'],
  missing:['Pack before you go.','முதலில் ஆவணங்களை எடுத்து வையுங்கள்.','पहले दस्तावेज़ रख लें।'],
  ready:['Ready for this window.','குறிப்பிட்ட நேரத்தில் செல்லத் தயார்.','दिए गए समय में जाने के लिए तैयार हैं।'],
  later:['Packed for later.','நேரம் இன்னும் வரவில்லை.','अभी समय नहीं हुआ है।'],
  past:['The pickup window has passed.','பெறும் நேரம் முடிந்துவிட்டது.','लेने का समय निकल गया है।'],
  condition:['Who is collecting?','யார் பெற்றுக்கொள்ளப் போகிறார்கள்?','कौन लेने जा रहा है?'],
  verify:['Check before leaving.','கிளம்பும் முன் சரிபாருங்கள்.','निकलने से पहले जाँचें।'],
  documents:['Your packing list','கொண்டு செல்ல வேண்டியவை','साथ क्या ले जाएँ'],
  dates:['Your dates','தேதிகள்','तारीखें'],
  next:['Your next step','அடுத்த படி','अगला कदम'],
  review:['Confirm with the office.','அலுவலகத்தில் உறுதிப்படுத்துங்கள்.','दफ़्तर से पुष्टि करें।'],
  clarify:['Ask about this task.','இந்த வேலை பற்றிக் கேளுங்கள்.','इस काम के बारे में पूछें।'],
}
export function deskAnswer(t,q,now=Date.now(),language){
  const topic=topicFor(q)
  const lang=language||(/[\u0b80-\u0bff]/u.test(q)?'ta':/[\u0900-\u097f]/u.test(q)?'hi':'en')
  const title=key=>captions[key][lang==='ta'?1:lang==='hi'?2:0]
  const evidence=[]
  const result=(state,headline,detail,draft='',spoken='')=>({
    state,topic,title:headline,detail,draft,evidence,lang,
    speech:spoken||[headline,detail].join('\n'),
  })
  if(t.archived||['Completed','Cancelled'].includes(t.stage))return result('closed','This task is closed.','Open its history to review it.')
  if(topic==='CLARIFY')return result('clarify',title('clarify'),'Try a visit, a date or your next step. I can read this task and prepare a question.')
  if(t.external?.pending||t.ticket?.pending)return result('pending',title('pending'),'Review the new reply before using an earlier instruction.')
  const today=pickupDay(now)
  const view=tripApplies(t)||pendingMove(t)?pickup(t,now):null
  evidence.push(...(t.outstanding||[]),...(t.reply?.quotes||[]))
  const changes=(t.changes||[]).filter(c=>c.state!=='unrelated')
  for(const c of changes)evidence.push(c.text)
  const visit=()=>{
    const {state,next,question,place,date,hours}=view
    const slot=[place,date,hours].filter(Boolean).join(' · ')
    const draft=question?pickupQuestion(view,lang):''
    if(state==='conflict'&&pendingMove(t)){
      const {from,to}=compareMove(t)
      if(to&&lang!=='en'){
        const digits=s=>s.split(' ')[1]
        const guidance=lang==='ta'?
          'சாளரம் '+digits(from)+' இலிருந்து '+digits(to)+' க்கு மாற்றமா? அலுவலகத்தில் உறுதிப்படுத்துங்கள்.':
          'क्या खिड़की '+digits(from)+' से '+digits(to)+' पर बदलाव हुआ है? दफ़्तर से पुष्टि करें।'
        return result(state,title('conflict'),guidance+'\n'+next,draft,guidance)
      }
    }
    if(state==='ready'||state==='later')return result(state,title(state),slot+'\n'+next)
    if(state==='unknown'&&view.topic==='hours')return result(state,title('hours'),slot+'\n'+next,draft,title('hours')+' '+draft)
    return result(state,title(captions[state]?state:'review'),next,draft)
  }
  if(view&&(t.clockSkew||['conflict','pending'].includes(view.state)))return visit()
  if(t.carry?.some(c=>c.conflict))return result('conflict',title('conflict'),'Compare the notice with the approved request first.')
  if(hasUnverifiedWork(t)||view?.rows.some(r=>r.guest))return result('verify',title('review'),
    'Unverified reply link. Check the instructions with a trusted contact before relying on them.')
  if(topic==='VISIT'){
    if(view)return visit()
    return result('unknown',title('review'),'There is no confirmed pickup for this task.')
  }
  if(topic==='DOCUMENTS'){
    if(view){
      if(!['ready','missing','later'].includes(view.state)&&!(view.state==='verify'&&!view.question))return visit()
      const lines=view.docs.filter(d=>d.applies).map(d=>(d.packed?'Packed · ':'To pack · ')+d.name)
      if(lines.length)return result('documents',title('documents'),lines.join('\n'))
    }
    const lines=[...(t.outstanding||[]).filter((_,i)=>['document','condition'].includes(t.carry?.[i]?.role)),
      ...(t.reply?.quotes||[]).filter((_,i)=>!t.checked?.[i]&&['document','condition'].includes(t.reply.roles?.[i]))]
    return result('documents',title('documents'),lines.join('\n')||'No open document step found. Check the full instructions.',
      lines.length?'':'Which documents do I need? Should I bring originals or copies?')
  }
  if(topic==='DATES'){
    const dates=answerStatus(lang==='ta'?'தேதி':lang==='hi'?'तारीख':'When?',t,today)
    if(!view)return result('dates',title('dates'),dates)
    if(['ready','later','missing'].includes(view.state)){
      const window=[view.place,view.date,view.hours].filter(Boolean).join(' · ')
      return result('dates',title('dates'),window+'\n'+dates)
    }
    const summary=visit()
    return {...summary,detail:summary.detail+'\n'+dates}
  }
  if(topic==='CHANGES'){
    const last=changes.at(-1)
    const applied=last?.state==='applied'&&view?.rows.find(r=>r.line===last.slot&&
      r.effective===currentStep(t,last.slot,{move:last}))
    if(applied)return result('change','Pickup change confirmed',applied.effective+'\n'+view.next)
    return result('review','Latest reviewed reply',t.reply?.source||'No reviewed reply yet.')
  }
  const hint=nextFor(t,today,now)
  if(hint?.kind==='promise')return result('promise',title('next'),hint.text+'. A promised reply is still waiting for confirmation.',
    hint.promised.elapsed?'Could you share an update on my request?':'')
  if(view&&!['ready','later'].includes(view.state)&&hint?.kind==='steps')return visit()
  return result('next',title('next'),hint?.text||t.stage,hint?.kind==='nudge'?'Could you share an update on my request?':'')
}
