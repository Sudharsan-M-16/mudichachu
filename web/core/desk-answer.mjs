// Read-only. A question selects one local view. A transcript never supplies any
// facts, changes a requirement or takes precedence over a newer reply.
import {pendingMove,currentStep,compareMove} from './changes.mjs'
import {pickup,tripApplies,pickupDay,pickupQuestion} from './pickup.mjs'
import {nextFor,answerStatus} from './thread.mjs'
import {asksForSister} from './first-draft.mjs'
import {handout} from './staff-check.mjs'
import {hasUnverifiedWork} from './next.mjs'

// A positive decision requires a complete question about this visit, now.
// Matching a keyword in "without my ID" or a different date is insufficient.
const currentVisit=[
  /^(?:can|should|may) i leave for (?:the )?(?:college|office)(?: now| today)?$/u,
  /^(?:would it be a waste of a trip|is it worth (?:going|making the trip)|should i make the trip)(?: now| today)?$/u,
  /^(?:(?:can|may|could|should) i |is it (?:okay|ok|time) to |am i ready to )(?:leave|go|come|visit|head out|travel|collect(?: it| (?:my |the )?certificate)?|pick (?:it up|up (?:my |the )?certificate))(?: to (?:the )?(?:college )?office)?(?: now| today| right now)?$/u,
  /^(?:am i ready|which (?:window|counter)(?: (?:should i use|is it))?)(?: today| now)?$/u,
  /^(?:(?:naan|na|ippo|ippove|inikku|college|office|officeku|officekku|ku|kku) ){0,6}(?:po(?:ga|ka)?|vara)laa?ma$/u,
  /^(?:(?:நான்|இன்று|இப்போ|இப்போது|ஆபீஸ்|அலுவலகம்|அலுவலகத்திற்கு|கல்லூரிக்கு|சான்றிதழ்|வாங்க) ){0,6}(?:போகலாமா|வரலாமா|செல்லலாமா)$/u,
  /^(?:क्या )?(?:मैं )?(?:आज |अभी )?(?:दफ़्तर |ऑफिस |कॉलेज |प्रमाणपत्र )?(?:लेने )?(?:जा सकत[ाी] हू[ँं]?|आऊँ|जाऊँ)$/u,
]
export function topicFor(words){
  if(typeof words!=='string'||words.length>200)return 'CLARIFY'
  const q=words.normalize('NFKC').trim().toLowerCase()
  // Only whole read-only questions may bypass the command filter for “approve”.
  const question=q.replace(/[?!.।]+$/u,'').trim()
  if(/^(?:has my request been approved|is (?:it|my request) approved|approve aacha|ஒப்புதல் கிடைத்ததா|क्या मंजूरी मिली है)$/u.test(question))return 'DECISION'
  if(asksForSister(question)
    || /^(?:can|may|could) (?:someone else|my (?:sister|brother|friend|parent)) (?:collect (?:it|my certificate)|pick (?:it up|up my certificate))(?: on my behalf)?$/u.test(question)
    || /^(?:vera yaaravathu|en (?:akka|anna)) collect pannalaa?ma$/u.test(question)
    || /^(?:வேறு யாராவது|என் (?:அக்கா|அண்ணன்)) (?:வாங்கலாமா|collect பண்ணலாமா)$/u.test(question)
    || question==='क्या कोई और ले सकता है'||question==='क्या मेरी बहन इसे ले सकती है')return 'PROXY'
  if(question==='what should i ask the office')return 'QUESTION'
  if(/\b(?:without|illama|illamal|skip|except|omit)\b|இல்லாமல்|இல்லாம|बिना|के बगैर/u.test(q))return 'CLARIFY'
  if(!q||/send|delete|approv|forward|ignore|submit|cancel|\b(?:pay|share|email|call|mark|complete|close|erase|post|book|change my|update my)\b|அனுப்பு|நீக்கு|முடி[த்]|भेज|हटाओ|रद्द|anup{1,2}u|bhej|[\p{Cc}\p{Cf}]/u.test(q))return 'CLARIFY'
  if(/\b(?:changed|changes|moved|new instructions?|new reply|update[ds]?)\b|மாற்றம்|மாறி|बदला|बदलाव/u.test(q))return 'CHANGES'
  if(/\b(?:pack|carry|bring|documents?|papers?|original|photocopy)\b|கொண்டு|எடுத்த|ஆவண|eduthu|दस्तावेज|ले जा(?:ना|ऊ)|लाऊ/u.test(q))return 'DOCUMENTS'
  const plain=q.replace(/[?!.।]+$/u,'').trim().replace(/\s+/gu,' ')
  if(/^(?:will i make it|can i make it(?: in time)?|can i get there in time|do i have enough time|how much time (?:do i have|is left)|is there enough time|நேரம் போதுமா|neram po[dt]huma|क्या इतना समय काफी है)$/u.test(plain))return 'TIME_LEFT'
  if(currentVisit.some(pattern=>pattern.test(plain)))return 'VISIT'
  if(/\b(?:when|deadline|date|dates|reminders?|due|hours|what time)\b|எப்போது|தேதி|நேரம்|eppo|कब|तारीख|समय/u.test(q))return 'DATES'
  if(/\bnext (?:week|month|year|monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/u.test(plain))return 'CLARIFY'
  if(/\b(?:next|left|remaining|status|pending|still to do|what should i do)\b|அடுத்தது|நிலை|மீதி|aduthu|बाकी|स्थिति|आगे/u.test(q))return 'NEXT'
  return 'CLARIFY'
}

const captions={
  permission:['Confirm permission with the office before asking someone to travel.',
    'வேறு ஒருவர் செல்வதற்கு முன் அலுவலகத்தில் அனுமதி கேளுங்கள்.',
    'किसी और को भेजने से पहले दफ़्तर से अनुमति लें।'],
  proxyQuestion:['May someone else collect my certificate? What authorization and documents would they need?',
    'என் சார்பாக வேறு ஒருவர் சான்றிதழைப் பெற அனுமதி உள்ளதா? அதற்கு என்ன ஆவணங்கள் தேவை?',
    'क्या किसी और को मेरी ओर से प्रमाणपत्र लेने की अनुमति है? इसके लिए कौन से दस्तावेज़ चाहिए?'],
  packed:['Packed','எடுத்து வைத்தவை','रख लिया'],
  pack:['To pack','எடுத்து வைக்க வேண்டியவை','रखना बाकी है'],
  uncertainDecision:['I cannot confirm approval from a status or a promised reply. Check the original decision.',
    'பதில் தருவதாகச் சொன்னால் ஒப்புதல் கிடைத்ததாக அர்த்தமில்லை. அலுவலகத்தின் முடிவைச் சரிபாருங்கள்.',
    'जवाब देने का वादा मंज़ूरी नहीं है। दफ़्तर का मूल फ़ैसला देखें।'],
  proxy:['Check who can collect it.','யார் வாங்கலாம் என்று கேளுங்கள்.','पूछें कि कौन ले सकता है।'],
  decision:['Check the decision.','முடிவைச் சரிபாருங்கள்.','निर्णय की जाँच करें।'],
  pending:['Read the new reply first.','முதலில் புதிய பதிலைப் பாருங்கள்.','पहले नया जवाब देखें।'],
  conflict:['Wait. Check the change.','மாற்றத்தைச் சரிபாருங்கள்.','पहले बदलाव की जाँच करें।'],
  hours:['Not yet. Hours are missing.','இன்னும் வேண்டாம். நேரம் தெரியவில்லை.','अभी नहीं। समय पता नहीं है।'],
  missing:['Pack before you go.','முதலில் ஆவணங்களை எடுத்து வையுங்கள்.','पहले दस्तावेज़ रख लें।'],
  ready:['Ready for this window.','குறிப்பிட்ட நேரத்தில் செல்லத் தயார்.','दिए गए समय में जाने के लिए तैयार हैं।'],
  later:['Packed for later.','நேரம் இன்னும் வரவில்லை.','अभी समय नहीं हुआ है।'],
  closing:['Less than a minute left.','ஒரு நிமிடத்திற்கும் குறைவாக உள்ளது.','एक मिनट से भी कम समय बचा है।'],
  estimate:['Will I make it?','நேரம் போதுமா?','क्या इतना समय काफी है?'],
  margin:['Time to spare on your estimate','உங்கள் கணக்கின்படி நேரம் மீதமுள்ளது.','आपके अनुमान से समय बचेगा।'],
  short:['No time to spare.','கூடுதல் நேரம் இல்லை.','अतिरिक्त समय नहीं है।'],
  past:['The pickup window has passed.','பெறும் நேரம் முடிந்துவிட்டது.','लेने का समय निकल गया है।'],
  condition:['Who is collecting?','யார் பெறுவது?','कौन लेने जा रहा है?'],
  verify:['Check before leaving.','கிளம்பும் முன் சரிபாருங்கள்.','निकलने से पहले जाँचें।'],
  documents:['Your packing list','கொண்டு செல்ல வேண்டியவை','साथ क्या ले जाएँ'],
  dates:['Your dates','தேதிகள்','तारीखें'],
  next:['Your next step','அடுத்த படி','अगला कदम'],
  review:['Confirm with the office.','அலுவலகத்தில் உறுதிப்படுத்துங்கள்.','दफ़्तर से पुष्टि करें।'],
  clarify:['Ask about this task.','இந்த வேலை பற்றிக் கேளுங்கள்.','इस काम के बारे में पूछें।'],
  retry:['I couldn’t check that. Edit your question or choose a suggestion above.',
    'பதில் தெரியவில்லை. கேள்வியை மாற்றவும் அல்லது மேலே ஒன்றைத் தேர்வு செய்யவும்.',
    'मैं इसकी पुष्टि नहीं कर पाया। अपना सवाल बदलें या ऊपर दिए गए सवालों में से किसी एक को चुनें।'],
  collector:['Are you collecting for yourself or for someone else? Check which documents apply.',
    'உங்களுக்காகவா, வேறு ஒருவருக்காகவா? அதற்கேற்ப எந்த ஆவணங்கள் தேவை என்று சரிபார்க்கவும்.',
    'आप अपने लिए लेने जा रहे हैं या किसी और के लिए? उसी हिसाब से ज़रूरी दस्तावेज़ जाँचें।'],

}
// Accept one decimal script, without silently dropping punctuation or units.
function minuteValue(s){
  if(typeof s!=='string'||s.length>3)return
  if(/^[०-९]+$/u.test(s))s=s.replace(/[०-९]/gu,d=>d.charCodeAt(0)-0x0966)
  if(/^[௦-௯]+$/u.test(s))s=s.replace(/[௦-௯]/gu,d=>d.charCodeAt(0)-0x0be6)
  if(/^[1-9]\d{0,2}$/.test(s)&&Number(s)<=720)return Number(s)
}

// Describe the same subtraction in each language. Leave the office's slot untouched.
function timeCheck(view,raw,lang,title,result){
  const say=(en,ta,hi)=>lang==='ta'?ta:lang==='hi'?hi:en
  const count=n=>n+(n===1?' whole minute':' whole minutes')
  const n=view.wholeMinutes
  const when=view.state==='later'?
    say(count(n)+' from opening. Recheck on the day.',
      'திறக்கும் நேரத்திலிருந்து '+n+' நிமிடம். அன்று மீண்டும் சரிபாருங்கள்.',
      'खुलने से '+n+' मिनट मिलेंगे। उस दिन फिर से जाँचें।'):
    say(count(n)+' left now.','இப்போது '+n+' நிமிடம் உள்ளது.','अभी '+n+' मिनट बचे हैं।')
  const slot=[view.place,view.date,view.hours].join(' · ')+'\n'
  const answer=(state,line,draft='')=>({
    ...result(state,title(state),slot+line,draft,lang==='en'?'':title(state)+' '+line),estimate:true,
  })
  const minutes=minuteValue(raw)
  if(minutes===undefined){
    const hint=say('Enter 1 to 720 whole minutes.','1 முதல் 720 வரை முழு நிமிடங்களை உள்ளிடுங்கள்.',
      '1 से 720 तक पूरे मिनट लिखें।')
    return answer('estimate',raw===undefined?when:when+'\n'+hint)
  }
  const margin=n-minutes
  const estimate=say('Your estimate is '+minutes+(minutes===1?' minute. ':' minutes. '),
    'உங்கள் கணக்கு '+minutes+' நிமிடம். ','आपका अनुमान '+minutes+' मिनट है। ')
  const rest=margin>0?say(count(margin)+' to spare. Confirm the office is open.',
    margin+' நிமிடம் மீதம் இருக்கும். அலுவலகம் திறந்திருப்பதை உறுதிப்படுத்துங்கள்.',
    margin+' मिनट बचेंगे। दफ़्तर खुला है या नहीं, जाँच लें।'):
    (margin===0?say('No buffer before closing. ','நேரம் மீதம் இல்லை. ','अतिरिक्त समय नहीं बचेगा। '):
      say('Short by '+count(-margin)+'. ',-margin+' நிமிடம் குறைவு. ',-margin+' मिनट कम हैं। '))+
      say('Check another time with the office.','வேறு நேரம் கேளுங்கள்.','दफ़्तर से दूसरा समय पूछें।')
  const draft=margin>0?'':pickupQuestion({topic:'another',question:'Could you confirm another pickup time?'},lang)
  return {...answer(margin>0?'margin':'short',when+'\n'+estimate+rest,draft),margin}
}

export function deskAnswer(t,q,now=Date.now(),language,minutes){
  const topic=topicFor(q)
  const lang=language||(/[\u0b80-\u0bff]/u.test(q)?'ta':/[\u0900-\u097f]/u.test(q)?'hi':'en')
  const title=key=>captions[key][lang==='ta'?1:lang==='hi'?2:0]
  const evidence=[]
  const result=(state,headline,detail,draft='',spoken='')=>({
    state,topic,title:headline,detail,draft,evidence,lang,
    speech:spoken||[headline,detail].join('\n'),
  })
  if(t.archived||['Completed','Cancelled'].includes(t.stage))return result('closed','This task is closed.','Open its history to review it.')
  if(topic==='CLARIFY')return result('clarify',title('clarify'),title('retry'))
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
    if(state==='condition'){
      const guidance=title('collector')
      return result(state,title(state),lang==='en'?guidance:guidance+'\n'+next,draft,title(state)+' '+guidance)
    }
    if(state==='ready'||state==='later')return result(state,title(state),slot+'\n'+next)
    if(state==='unknown'&&view.topic==='hours')return result(state,title('hours'),slot+'\n'+next,draft,title('hours')+' '+draft)
    return result(state,title(captions[state]?state:'review'),next,draft)
  }
  if(view&&(t.clockSkew||['conflict','pending'].includes(view.state)))return visit()
  if(t.carry?.some(c=>c.conflict))return result('conflict',title('conflict'),'Compare the notice with the approved request first.')
  if(hasUnverifiedWork(t)||view?.rows.some(r=>r.guest))return result('verify',title('review'),
    'Unverified reply link. Check the instructions with a trusted contact before relying on them.')
  if(topic==='PROXY'){
    if(!view)return result('clarify',title('clarify'),title('retry'))
    const draft=title('proxyQuestion')
    // Never extract a permissive subset from a disputed, incomplete or old reply.
    if((view.state==='verify'&&view.question)||(view.state==='unknown'&&view.topic==='details')){
      return result('verify',title('review'),title('permission'),draft)
    }
    const lines=view.docs.map(d=>d.line)
    const guide=lang!=='en'&&lines.length?handout(lines.join('\n'),lang).guide:''
    return result('proxy',title('proxy'),[title('permission'),guide,...lines].filter(Boolean).join('\n'),
      draft,guide?title('permission')+' '+guide:'')
  }
  if(topic==='DECISION'){
    const draft='Could you confirm the decision on my request and any remaining steps?'
    return result('decision',title('decision'),
      title('uncertainDecision'),draft)
  }
  if(topic==='QUESTION'){
    if(view?.question)return visit()
    const draft='Could you confirm any remaining requirements and the next step for my request?'
    return result('question',title('next'),'Review this question before sharing it.',draft)
  }
  if(topic==='VISIT'||topic==='TIME_LEFT'){
    if(!view)return result('unknown',title('review'),'There is no confirmed pickup for this task.')
    if(!['ready','later'].includes(view.state))return visit()
    if(topic==='VISIT')return {...visit(),timePrompt:title('estimate')}
    return timeCheck(view,minutes,lang,title,result)
  }
  if(topic==='DOCUMENTS'){
    if(view){
      if(!['ready','missing','later'].includes(view.state)&&!(view.state==='verify'&&!view.question))return visit()
      const docs=view.docs.filter(d=>d.applies)
      if(docs.length){
        const source=docs.map(d=>d.line).join('\n')
        const guide=lang==='en'?null:handout(source,lang).guide?.split('\n')
        const lines=docs.map((d,i)=>title(d.packed?'packed':'pack')+' · '+(guide?.[i]||d.line)).join('\n')
        return result('documents',title('documents'),guide?lines+'\n'+source:lines,'',title('documents')+'\n'+lines)
      }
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
