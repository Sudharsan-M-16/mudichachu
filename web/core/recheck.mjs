// A comparison sheet. No change to the task or to the original evidence.
import {earlierSource,unverified} from './next.mjs'

const cases=[
  [/^(?:please )?(?:bring|attach|submit|include|provide) (?:an?|the|your) original (?:travel )?receipt\.?$/i,
    'receipt','Check the original receipt','Does the office need the physical receipt or a scan of the original?'],
  [/^(?:please )?(?:bring|attach|submit|include|provide) (?:a |the )?(?:photo)?copy of (?:the |your )?receipt\.?$/i,
    'copy','Check the receipt copy','What kind of receipt copy is accepted?'],
  [/^(?:please )?sign and resubmit (?:your |the )?claim form\.?$/i,
    'signature','Check your signature on the claim form','Where should I resubmit the signed claim form?'],
  [/^(?:please )?(?:send|attach|submit|bring|include|provide) (?:a |the |your )?signed (claim|leave|application) form\.?$/i,
    'signature','Check the signed form','Whose signature is needed on this form?'],
  [/^(?:please )?provide a signed copy of the application\.?$/i,
    'signature','Check the signature on the application copy','Who should sign the application copy?'],
  [/^if (?:your |the )?dates have changed, (?:please )?attach (?:the |your )?updated schedule\.?$/i,
    'schedule','If your dates changed, check the updated schedule','Do you need an updated schedule in my case?',true],
  [/^(?:please )?(?:add|obtain|include) (?:your |the )?manager['’]s signature\.?$/i,
    'manager','Check the manager’s signature','Who can sign if my manager is away?'],
  [/^(?:please )?confirm (?:your |the )?first and last day of leave\.?$/i,
    'leave','Check both leave dates','Which dates should I confirm?'],
  [/^(?:please )?provide the name of your handover contact\.?$/i,
    'contact','Check the handover contact','Who can be my handover contact?'],
]
const returned=/^(?:your |the )?(?:claim|form|application) (?:was |has been )?(?:returned|rejected|declined|sent back)\.?$/i
export const singleReason=/^(?:your |the )?(?:claim|form|application) (?:was |has been )?returned because (?:the |your )?(?:receipt|signature|manager['’]s signature|invoice) is missing\.?$/i
const docs=/\b(?:resubmit|form|receipt|signature|reimbursement|signed copy|schedule|handover contact|leave dates)\b|கையொப்ப|படிவ|ரசீது|फ़ॉर्म|रसीद|हस्ताक्षर/iu
const split=s=>(s||'').split(/\r\n|[\r\n\u0085\u2028\u2029]/u).map(v=>v.trim()).filter(Boolean)

export function requirements(t){
  if(['Cancelled','Completed'].includes(t.stage)||t.ticket?.pending||t.external||['seen','received'].includes(t.ticket?.status))return null
  const receipt=t.reply
  const rejected=t.ticket?.status==='rejected'||receipt?.kind==='rejected'
  const open=[]
  receipt?.quotes?.forEach((line,i)=>{
    if(!t.checked?.[i])open.push({r:receipt,line,channel:receipt.channel||'Reviewed reply'})
  })
  t.outstanding?.forEach((line,i)=>{
    const r=earlierSource(t,i)
    open.push({r,line,channel:r?.channel||'Previous instruction'})
  })
  const reason=split(receipt?.source).find(s=>singleReason.test(s)||returned.test(s))||''
  if(!open.length||(!reason&&!rejected&&!open.some(row=>docs.test(row.line))))return null
  const items=[]
  const sources=[]
  let hold=t.ticket?.events&&(receipt?.ticket_version!==t.ticket.version||t.ticket.events.at(-1)?.text!==receipt?.source)
    ?'Check the latest office reply before preparing this form.':''
  for(const {r,line,channel} of open){
    const source=r?.source||line
    if(!sources.some(s=>s.channel===channel&&s.text===source))sources.push({channel,text:source})
    if(!r||unverified(r)||r.conflict||!r.source||r.transcribed||r.kind==='unclear'||!split(source).includes(line)){
      hold='Verify the sender and any conflicting words with the office before acting.'
      continue
    }
    const match=cases.find(([pattern])=>pattern.test(line))
    if(match){
      const [,key,label,question,conditional=false]=match
      items.push({key,label,question,conditional,line,channel})
    }
  }
  // Do not rely on a selected excerpt if an omitted line restricts it.
  for(const {text,channel} of sources){
    const selected=open.filter(o=>o.r?.source===text&&o.channel===channel).map(o=>o.line)
    if(text===receipt?.source&&channel===(receipt.channel||'Reviewed reply'))
      selected.push(...receipt.quotes.filter((_,i)=>t.checked?.[i]))
    for(const sentence of split(text)){
      if(!singleReason.test(sentence)&&(!selected.includes(sentence)||!cases.some(([pattern])=>pattern.test(sentence))))
        hold||='Check the complete instructions. Some wording needs a person to interpret it.'
    }
  }
  if(!items.length)hold||='Check what needs fixing and whether a correction is allowed.'
  if(items.some(x=>x.key==='receipt')&&items.some(x=>x.key==='copy'))
    hold='Both an original and a copy are mentioned. Check which to provide, or whether both are needed.'
  if(rejected)hold='The office recorded a rejection. Check whether it will consider a correction.'
  const fallback='Could you confirm the reason, what needs changing and whether I can resubmit?'
  return {items,sources,hold,reason,returned:Boolean(rejected||reason),question:hold?fallback:items[0].question}
}

const labels={
  receipt:/^(?:original )?receipt(?: no\.?| number)?$/i,
  copy:/^(?:receipt copy|copy of receipt)$/i,
  signature:/^(?:applicant |student |employee )?signature$/i,
  manager:/^manager(?:['’]s)? signature$/i,
  amount:/^(?:claim amount|amount claimed|reimbursement requested)$/i,
  schedule:/^(?:updated|revised) schedule$/i,
  contact:/^handover contact$/i,
  leave:/^leave dates$/i,
}
function paise(text){
  const currency=/^(?:₹\s*|INR\s+)(0|[1-9]\d{0,10}|[1-9]\d?(?:,\d{2})*,\d{3}|[1-9]\d{2},\d{3})(?:\.(\d{1,2}))?$/i.exec(text)
  if(!currency)return null
  const sum=Number(currency[1].replaceAll(',',''))*100+Number((currency[2]||'').padEnd(2,'0'))
  return Number.isSafeInteger(sum)&&sum<=1e12?sum:null
}
const missing=/^(?:[-_.–—\s]+|n\/?a|none|missing|pending|no|false|unsigned|not .+|to be .+|nil|இல்லை|नहीं)$/iu
export function inspect(key,text,expected){
  const values=[]
  for(const row of split(text)){
    const at=row.indexOf(':')
    if(at>0&&labels[key]?.test(row.slice(0,at).trim()))values.push(row.slice(at+1).trim())
  }
  if(values.length>1)return {state:'multiple'}
  if(!values.length)return {state:'absent'}
  const value=values[0]
  if(!value||missing.test(value))return {state:'blank'}
  if(key==='amount'){
    const found=paise(value)
    if(found===null)return {state:'unclear'}
    if(Number.isSafeInteger(expected))return {state:found===expected?'same':'different'}
  }
  return {state:'possible'}
}

export function reviewState(view,answers,text='',expected=null){
  const fields=view.items.map(row=>inspect(row.key,text).state)
  const amount=inspect('amount',text,expected).state
  const discrepancy=fields.findIndex((s,i)=>(s==='blank'||s==='multiple')&&
    !(view.items[i].conditional&&answers[i]==='outside'))
  const pending=view.items.filter((row,index)=>answers[index]!=='checked'&&!(row.conditional&&answers[index]==='outside'))
  const gap=pending[0]
  const amountIssue=['different','unclear','multiple','blank'].includes(amount)
  const issue=discrepancy>=0?view.items[discrepancy]:null
  const title=view.hold?'Ask before acting':amountIssue?'Check the claim amount':
    issue?'Check the flagged field':gap?gap.label:'Personal checks recorded'
  const question=view.hold?view.question:amountIssue?'Could you confirm which claim amount to enter?':
    (issue||gap)?.question
  return {title,pending,question,fields,amount}
}

// Use only the queue projection, never the requester's desk.
const months='january february march april may june july august september october november december'.split(' ')
export const datePattern=new RegExp(String.raw`\b(\d{1,2})(?:(st|nd|rd|th)(?: of)?)? (`+months.join('|')+String.raw`),? (20\d\d)\b|\b20\d\d-\d\d-\d\d\b`,'gi')
function ordinal(n){
  if(n>=11&&n<=13)return 'th'
  return ({1:'st',2:'nd',3:'rd'})[n%10]||'th'
}
export function promiseDate(q){
  const matches=[...q.matchAll(datePattern)]
  if(matches.length!==1)return
  const m=matches[0]
  if(!/^(?:we|i|our office|the office|our team|finance|hr) will (?:respond|reply|call|update you|confirm|contact you|send an update) (?:on|by) (?:the )?@\.?$/i.test(q.replace(m[0],'@')))return
  if(m[2]&&ordinal(Number(m[1]))!==m[2].toLowerCase())return
  const date=m[1]?m[4]+'-'+String(1+months.indexOf(m[3].toLowerCase())).padStart(2,'0')+'-'+m[1].padStart(2,'0'):m[0]
  const day=new Date(date+'T00:00:00Z')
  if(!Number.isFinite(+day)||day.toISOString().slice(0,10)!==date)return
  return date
}

export function handover(tickets,today){
  const rank={Office:0,Requester:1,Decided:2}
  return tickets.map(t=>{
    const last=t.events.at(-1)
    const incoming=last?.status==='seen'?t.events.at(-2):last
    let who='Office',next='Read the shared request'
    // A decision label alone cannot settle an explicit office commitment.
    const promise=last?.status==='resolved'?promiseDate(last.text||''):undefined
    const update=last?.status==='pickup update'
    if(promise){
      const when=promise<today?'date past':promise===today?'due today':'upcoming'
      next='Check promised reply · '+promise+' · '+when
    }
    else if(update){who='Requester';next='Check revised pickup instructions'}
    else if(t.awaiting_review){who='Requester';next='Awaiting review of the office reply'}
    else if(['resolved','rejected'].includes(t.status)){who='Decided';next='Office decision recorded'}
    else if(t.status==='needs information'){who='Requester';next='Waiting for requested details'}
    else if(incoming?.status==='question')next='Answer the latest question'
    else if(incoming?.status==='student response')next='Check the new response'
    else if(t.status==='seen')next='Prepare a reply'
    const due=t.deadline
    const when=!due?'No shared deadline':due<today?'Deadline past':due===today?'Due today':'Due '+due
    const evidence=promise||update?last.text:
      who==='Office'&&['question','student response'].includes(incoming?.status)?incoming.text:''
    const priority=[due,promise].filter(Boolean).sort()[0]||'9999'
    return {id:t.id,who,next,when,evidence,promise,priority,deadline:due||'',review:!!t.awaiting_review}
  }).sort((a,b)=>rank[a.who]-rank[b.who]||a.priority.localeCompare(b.priority)||
    Number(a.review)-Number(b.review)||Number(!!b.evidence)-Number(!!a.evidence))
}
