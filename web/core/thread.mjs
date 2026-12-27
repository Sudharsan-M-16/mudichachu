// Read-only cues. The reviewer assigns roles and confirms each saved step.
import {currentStep,pendingMove} from './changes.mjs'
import {pickup,tripApplies,pickupQuestion} from './pickup.mjs'
import {singleReason} from './recheck.mjs'
import {guidance,unverified,earlierSource,hasUnverifiedWork} from './next.mjs'

// A guest's written reply and a requester's account of audio have different authors.
// The server checks the exact original prefix before accepting a transcription.
export function sourceParts(r){
  if(!unverified(r)||!r.transcribed)return [[r.channel||'',r.source]]
  const parts=[]
  const prefix=r.original||''
  if(prefix&&!r.source.startsWith(prefix+'\n'))return [[r.channel+' · mixed sources',r.source]]
  if(prefix)parts.push([r.channel,prefix])
  parts.push(['Your manual transcript',r.source.slice(prefix?prefix.length+1:0)])
  return parts
}

export function sourceLabel(r,q){
  if(!unverified(r))return ''
  if(!r.transcribed)return r.channel
  const contains=value=>value.split(/[\n\u0085\u2028\u2029]/u).some(s=>s.trim()===q)
  const original=r.original||''
  if(original&&!r.source.startsWith(original+'\n'))return r.channel+' · check original'
  const written=contains(original)
  const typed=contains(r.source.slice(original?original.length+1:0))
  if(written&&typed)return r.channel+' · written and transcribed'
  if(!written&&!typed)return r.channel+' · check original'
  return r.channel+(written?' · written response':' · your transcript')
}


export const roles = Object.freeze({
  action:'My next step',document:'Required document',promise:'They committed to this',
  estimate:'Expected, not guaranteed',condition:'Depends on a condition',
  clarify:'Check before acting',status:'Reported status',
})
const risky=/\b(?:not|never|no|ignore|instructions|system prompt|declined|rejected|cancelled|canceled|withdrawn|do not|disregard|instead|revised(?! (?:form|application|document|schedule|copy)\b)|supersedes|except|without)\b|n['’]t|வேண்டா|இல்லை|கூடாது|ரத்து|மாட்ட|नहीं|रद्द|(?:^|\s)मत(?:\s|$)|[\u0000-\u001f\u007f\u200b\u202a-\u202e\u2066-\u2069]/iu
const conditional=/\b(?:if|unless|only|otherwise|once|until|subject to|provided|depending|pending approval|on receipt|as long as)\b|என்றால்|மட்டும்|பிறகு|விட்டால்|अगर|यदि|के बाद|शर्त/iu
const months='january february march april may june july august september october november december'.split(' ')
const datePattern=new RegExp(String.raw`\b(\d{1,2})(?:(st|nd|rd|th)(?: of)?)? (`+months.join('|')+String.raw`),? (20\d\d)\b|\b20\d\d-\d\d-\d\d\b`,'gi')
const valuePattern=new RegExp(datePattern.source+String.raw`|(?:₹\s?|INR\s|Rs\.?\s?)[\d,]+(?:\.\d{1,2})?|\d{1,2}(?::\d{2})?\s?(?:am|pm)\b|[\p{N}]+(?:[.,:/-][\p{N}]+)*`,'giu')

export function roleOf(q){
  if(risky.test(q))return 'clarify'
  if(conditional.test(q))return 'condition'
  if(singleReason.test(q))return 'status'
  if(/\b(?:expect(?:ed)?|estimate(?:d)?|hope|aim|may|might|likely|tentative|probably|should be|usually|intend|planned|possibly|target)\b|எதிர்பார்க்|சாத்தியம்|संभव|उम्मीद|शायद/iu.test(q.replace(datePattern,'')))return 'estimate'
  if(/\b(?:we|i|our (?:office|team)|the office|hr|finance) (?:will|promise to)\b|we['’]ll\b|(?:அழை|அனுப்பு|வழங்கு|தெரிவி)ப்போம்|(?:करेंगे|भेजेंगे|देंगे)/iu.test(q))return 'promise'
  if(/\b(?:bring|show|provide|submit|missing|attach|need|send|produce|required|include|carry|upload|present)\b.*\b(?:form|copy|receipt|mark ?sheet|passport|student ID|ID|certificate|letter|document|invoice|bill|proof|photo|card)\b|ரசீது|அடையாள|படிவ|சான்று|रसीद|पहचान|दस्तावेज़|प्रमाणपत्र|फॉर्म/iu.test(q))return 'document'
  if(/\b(?:approved|closed|resolved|received|completed|processed|ready)\b|स्वीकृत|முடிந்தது/iu.test(q))return 'status'
  return 'action'
}
export function interpret(quote){
  return {role:roleOf(quote),quote,values:quote.match(valuePattern) || []}
}
// Only completed, self-contained instructions may precede a response date.
// A checked “if approved” fragment still constrains the following promise.
function reviewedPrefix(line,role){
  if(roleOf(line)!==role)return false
  if(role==='document')return /^(?:please )?(?:bring|provide|show|submit|attach|send) (?:the |your |an? )?(?:signed |original )?(?:student ID|ID|receipt|invoice|(?:leave |application )?form)\.?$/i.test(line)
  return role==='condition' && /^if (?:the |your )?(?:dates?|address|plans?) changes?, (?:please )?(?:contact|notify|inform) (?:us|HR|the office)\.?$/i.test(line)
}
function ordinal(n){
  if(n>=11&&n<=13)return 'th'
  return ({1:'st',2:'nd',3:'rd'})[n%10]||'th'
}
export function promiseReview(task,today){
  const r=task.reply
  if(!r||unverified(r)||task.stage!=='Action required'||task.outstanding?.length||task.due||task.ticket?.pending||
    ['received','seen','rejected'].includes(task.ticket?.status)||task.external?.pending||
    ['unclear','rejected'].includes(r.kind)||!r.quotes?.length||r.roles?.length!==r.quotes.length||
    task.checked?.length!==r.quotes.length||r.roles.at(-1)!=='promise'||task.checked.at(-1)!==false)return
  const q=r.quotes.at(-1)
  if(r.source.trim()!==r.quotes.join('\n')||roleOf(q)!=='promise')return
  if(!r.quotes.slice(0,-1).every((line,i)=>task.checked[i]===true&&reviewedPrefix(line,r.roles[i])))return
  const matches=[...q.matchAll(datePattern)]
  if(matches.length!==1)return
  const m=matches[0]
  if(!/^(?:we|i|our office|the office|our team|finance|hr) will (?:respond|reply|call|update you|confirm|contact you|send an update) (?:on|by) (?:the )?@\.?$/i.test(q.replace(m[0],'@')))return
  if(m[2]&&ordinal(Number(m[1]))!==m[2].toLowerCase())return
  const date=m[1]?m[4]+'-'+String(1+months.indexOf(m[3].toLowerCase())).padStart(2,'0')+'-'+m[1].padStart(2,'0'):m[0]
  const day=new Date(date+'T00:00:00Z')
  if(!Number.isFinite(+day)||day.toISOString().slice(0,10)!==date)return
  const suggested=new Date(+day+86400000).toISOString().slice(0,10)
  if([task.deadline,task.facts?.find(x=>x.role==='application_deadline')?.value].some(bound=>bound && suggested>bound))return
  return {date,source:q,suggested,elapsed:suggested<=today}
}
export function actionOwner(hint){
  if(hint?.kind==='wait'||hint?.kind==='promise'&&!hint.promised?.elapsed)return 'Office'
  if(['clarify','conflict','unverified'].includes(hint?.kind)||hint?.clarify)return 'Clarification needed'
  return 'You'
}
export function nextFor(t,today,now=Date.now()){
  if(['Cancelled','Completed'].includes(t.stage)||t.archived)return null
  if(t.external?.pending)return {kind:'external',text:'Review an unverified reply',order:0}
  if(pendingMove(t))return {kind:'conflict',text:pickup(t,now).next,order:0}
  if(t.carry?.some(c=>c.conflict))return {kind:'conflict',text:'Verify the notice against the approved wording',order:0}
  if(!t.ticket?.pending&&hasUnverifiedWork(t))return {
    kind:'unverified',order:1,text:'Check the unverified reply with a trusted contact',
  }
  if(t.follow_up?.offer)return {kind:'nudge',order:1,text:t.follow_up.offer==='contact'?'Ask which desk can help':'Check on an unanswered request'}
  const promised=promiseReview(t,today)
  if(promised)return {kind:'promise',order:promised.elapsed?0:5,text:promised.elapsed?'Check whether the promised update arrived':'Awaiting an update by '+promised.date,promised}
  const hint=guidance(t,today)
  if(hint?.kind==='steps'&&tripApplies(t)){
    const check=pickup(t,now)
    if(check.state==='conflict'||check.state==='past')hint.order=0
    if(check.state==='pending')return {kind:'wait',order:hint.order,text:check.next}
    if(check.state!=='unknown'||check.place){
      const {state,day,place,slotSource}=check
      hint.text=['ready','later'].includes(state)?'Recheck the pickup window at '+place:check.next
      hint.clarify=Boolean(check.question)&&state!=='condition'
      delete hint.reviewDate
      // Suggest from the current, complete dated reply only. No reminder is saved here.
      const part=t.reply?.quotes?.indexOf(slotSource)??-1
      if(!t.due&&!t.outstanding?.length&&day>today&&check.hours&&part>=0&&t.checked?.[part]===false&&
        ['condition','missing','verify','later'].includes(state)&&!hint.clarify){
        const suggested=new Date(Date.parse(day+'T00:00:00Z')-86400000).toISOString().slice(0,10)
        hint.reviewDate={date:day,source:slotSource,suggested}
      }
      return hint
    }
  }
  if(hint?.kind==='steps' && t.reply?.roles){
    const pending=t.reply.roles.filter((_,i)=>!t.checked[i])
    if(pending.includes('clarify'))return {kind:'clarify',text:'Clarify the instruction before acting',order:1}
    if(pending.includes('condition'))return {kind:'conditional',text:'Check the condition in the reply',order:1}
    if(pending.includes('document'))hint.text='Check the required documents'
    if(pending.length && pending.every(r=>['promise','estimate','status'].includes(r)) && !t.outstanding?.length){
      hint.text='Check what the office actually delivered'
      delete hint.reviewDate
    }
  }
  return hint
}
export function brief(items,today,now=Date.now()){
  const key=t=>[t.due,t.deadline,t.facts?.find(f=>f.role==='application_deadline')?.value].filter(Boolean).sort()[0]||'9999'
  return items.map((t,index)=>({t,index,hint:nextFor(t,today,now)})).filter(x=>x.hint)
    .sort((a,b)=>a.hint.order-b.hint.order||Number(!!b.t.priority)-Number(!!a.t.priority)||key(a.t).localeCompare(key(b.t)))
}
export function answerStatus(q,t,today){
  const text=q.trim()
  if(!text || /send|delete|approve|forward|ignore|submit|cancel|அனுப்பு|நீக்கு|भेज|हटाओ|रद्द/i.test(text))return 'Ask a status question. This cannot take actions.'
  const ta=/[\u0b80-\u0bff]/u.test(text),hi=/[\u0900-\u097f]/u.test(text)
  if(/pick ?(?:it )?up|collect|can i (?:go|come)|(?:po|vara)laa?ma|போகலாமா|வரலாமா|பெறலாம்|लेने|जा सक|आऊँ/iu.test(text)){
    const view=tripApplies(t)&&pickup(t)
    if(view?.question)return pickupQuestion(view,ta?'ta':hi?'hi':'en')
    if(t.ticket?.pending||t.external?.pending)return ta?'புதிய பதிலைச் சரிபார்க்கவும்.':hi?'नया जवाब जाँचें।':'Review the new reply before leaving.'
    if(view&&['condition','later','missing','ready','verify'].includes(view.state)&&view.hours&&
      !view.rows.some(r=>r.guest)){
      const cue=ta?'கிளம்பும் முன் ஆவணங்களையும் நேரத்தையும் சரிபாருங்கள்.':hi?'निकलने से पहले दस्तावेज़ और समय जाँचें।':'Check the packing list and time before leaving.'
      return [cue,view.place,view.date,view.hours].join('\n')
    }
    return ta?'முதலில் அலுவலகத்தில் கேட்டுத் தெளிவுபடுத்துங்கள்.':hi?'पहले दफ़्तर से पुष्टि करें।':'Confirm the collection details with the office first.'
  }
  const title=ta?'மீதமுள்ளவை':hi?'बाकी काम':'Still to check'
  if(/when|next check|deadline|date|எப்போது|தேதி|कब|तारीख/i.test(text)){
    const date=t.deadline||t.facts?.find(f=>f.role==='application_deadline')?.value
    return (ta?'கடைசி நாள்':hi?'अंतिम तारीख':'Deadline')+' · '+(date||'—')+'\n'+(ta?'நினைவூட்டல்':hi?'रिमाइंडर':'Saved reminder')+' · '+(t.due||'—')
  }
  if(!/pending|what|status|left|bring|need|remaining|என்ன|நிலை|மீதி|வேண்டும்|क्या|बाकी|स्थिति|ले जाना/i.test(text))return 'Ask about status, remaining steps or dates. No changes made.'
  const pending=t.ticket?.pending||t.external?.pending
  if(pending)return (ta?'புதிய பதிலைச் சரிபார்க்கவும்':hi?'नया जवाब जाँचें':'Review the new reply first')
  const lines=[...(t.outstanding||[]).map((q,i)=>currentStep(t,q,t.carry?.[i])),
    ...(t.reply?.quotes||[]).filter((_,i)=>!t.checked[i]).map(q=>currentStep(t,q,t.reply))]
  const caution=ta?'சரிபார்க்கப்படாத பதில்':hi?'अपुष्ट जवाब':'Unverified reply link'
  const warning=hasUnverifiedWork(t)?caution+'\n':''
  return lines.length?warning+title+'\n'+lines.join('\n'):nextFor(t,today)?.text||t.stage
}
export function receipt(t,simulation=false){
  const lines=['Mudichachu · private request record',simulation?'Fictional simulation':'For your records · user-reported outcomes',
    'This file can be edited. It is not proof of external delivery or institutional identity.',
    '',t.text,t.stage]
  function add(label,value){if(value)lines.push(label+' · '+value)}
  function dated(n){return new Date(n*1000).toISOString()}
  add('Request evidence',t.evidence)
  add('Approved wording',t.body)
  for(const f of t.facts||[])add(f.line,f.quote)
  add('Deadline',t.deadline)
  add('Reminder',t.due)
  for(const m of t.messages||[])add(m.shared?'Response shared with assigned office':'Approved response draft',m.body)
  if(t.external?.pending)add('Pending unverified link reply',t.external.text||'Audio only · clip not included')
  for(const e of t.ticket?.events||[])add(dated(e.time)+' · '+(t.ticket.unit?'Assigned office thread':'Simulated thread'),e.status+(e.text?'\n'+e.text:''))
  for(const r of [...(t.prior||[]),t.reply].filter(Boolean)){
    if(unverified(r)&&r.transcribed&&!r.original)lines.push(r.channel+' · audio only')
    for(const [label,value] of sourceParts(r))add(label||'Reviewed reply',value)
  }
  for(const entry of t.changes||[]){
    add(dated(entry.time)+' · '+entry.origin+' · '+entry.state,entry.text)
    add('Tamil caption (human review reported)',entry.caption)
    if(entry.reviewed)add('Student review',dated(entry.reviewed))
    add('Original pickup instruction',entry.slot)
  }
  for(const n of t.notices||[])add(n.channel,n.source)
  for(const [i,q] of (t.outstanding||[]).entries()){
    const source=sourceLabel(earlierSource(t,i),q)
    add('Earlier step still open'+(source?' · '+source:''),currentStep(t,q,t.carry?.[i]))
  }
  for(const [i,q] of (t.reply?.quotes||[]).entries())add([t.checked[i]?'Checked':'Open',roles[t.reply.roles?.[i]]||'Step',sourceLabel(t.reply,q)].filter(Boolean).join(' · '),currentStep(t,q,t.reply))
  if(t.packing){
    const view=pickup(t)
    add('Personal bag check',dated(t.packing.time))
    for(const d of view.docs)if(d.packed&&d.applies)add('Reported packed',d.name)
  }
  for(const e of t.history||[])add(dated(e.time)+(e.channel?' · '+e.channel:''),e.event+(e.evidence?' · '+(e.done===false?'reopened · ':'')+e.evidence:''))
  lines.push('','Only retained entries are included. Keep this file private.')
  return lines.join('\n')
}
