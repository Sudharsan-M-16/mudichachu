import {el,actionButton,parseNoticeLocal} from './model.mjs'
import {roles,roleOf} from './thread.mjs'

export const needsVerification=t=>Boolean(t.carry?.some(row=>row.conflict))

// The public adapter accepts only the most recent text checked in this tab.
// FastAPI performs its own checks against an independently retained source.
export function retainNotice(n,source){
  const lines=n.source_lines
  if(!lines.length||n.invalid_dates.length||n.prompt_injection_warnings.length||n.missing_years.length||
    lines.some(q=>q.length>400||/[\x00-\x08\x0b-\x1f\x7f\u200b\u2028-\u202e\u2066-\u2069]/u.test(q))||
    new Set(lines).size!==lines.length)return null
  return {ref:crypto.randomUUID(),notice:structuredClone(n),source}
}

const labels={
  amount:/^(?:(?:my|your|submitted) )?(?:travel )?(?:reimbursement )?claim(?: amount)?$/i,
  application_deadline:/^(?:the )?internship (?:application )?(?:deadline|last date|due date)$/i,
  request_date:/^(?:bonafide )?certificate (?:request date|requested on)$/i,
}
function labelled(lines){
  const grouped=new Map()
  for(const {quote,line,value} of lines.flatMap(text=>{
    const parsed=parseNoticeLocal(text)
    return [...parsed.amounts,...parsed.deadlines]
  })){
    const left=line.slice(0,line.indexOf(quote)),right=line.slice(left.length+quote.length)
    if(value==null||line.length>=200||!['','.'].includes(right?.trim()))continue
    const title=left.replace(/(?:\s+is)?[\s:\-–—]+$/i,'')
    const role=Object.keys(labels).find(k=>labels[k].test(title))
    if(!role||((role==='amount')!==(typeof value==='number')))continue
    if(!grouped.has(role))grouped.set(role,[])
    grouped.get(role).push({line,value})
  }
  return grouped
}
function conflicts(notice,task){
  const result=[]
  const active=labelled((task.outstanding||[]).filter((q,i)=>task.carry?.[i]?.channel==='Fictional notice'))
  for(const [role,group] of labelled(notice.source_lines)){
    const fact=task.facts?.find(f=>f.role===role)
    const ambiguous=new Set(group.map(row=>row.value)).size>1
    for(const {line,value} of group){
      const previous=active.get(role)?.find(row=>row.value!==value)
      if(fact&&value!==fact.value)result.push({role,line,current:fact.value,from:fact.quote})
      else if(previous)result.push({role,line,current:null,from:previous.line})
      else if(ambiguous)result.push({role,line,current:null,from:'Another line in this notice'})
    }
  }
  return result
}
export function noticeProposal(t,record,index){
  const quotes=record.notice.source_lines
  if(!t||t.ticket?.pending||t.external||t.archived||['Completed','Cancelled'].includes(t.stage)||
    t.notices?.length>=8||t.notices?.some(n=>n.quotes.join('\n')===quotes.join('\n')))throw Error('Choose another active task or review the notice already saved.')
  return {purpose:'notice',ref:record.ref,index,preview:crypto.randomUUID(),channel:'Fictional notice',
    quotes,source:record.source,already_open:quotes.filter(q=>t.outstanding?.includes(q)),conflicts:conflicts(record.notice,t)}
}
export function applyNotice(t,p,data){
  const selected=data.roles,conflict=new Set(p.conflicts.map(c=>c.line))
  if(!Array.isArray(selected)||selected.length!==p.quotes.length||data.preview!==p.preview||
    (conflict.size>0&&data.decision!=='verify'))throw Error('Review the notice and check all conflicts.')
  t.outstanding||=[]
  t.carry||=t.outstanding.map(source=>({role:'action',source}))
  const before=t.outstanding.length
  p.quotes.forEach((quote,i)=>{
    const role=selected[i], blocked=conflict.has(quote)
    if(blocked&&role!=='clarify')throw Error('Verify the conflicting line first.')
    if(role==='skip')return
    if(!Object.hasOwn(roles,role)||t.outstanding.includes(quote))throw Error('An earlier step matches. Check it first.')
    t.outstanding.push(quote)
    t.carry.push({role,source:p.source,conflict:blocked,channel:p.channel})
  })
  if(t.outstanding.length===before||t.outstanding.length>36)throw Error('Choose at least one new step. Resolve older steps if the list is full.')
  const time=Math.floor(Date.now()/1000)
  t.notices||=[]
  t.notices.push({source:p.source,quotes:p.quotes,channel:p.channel,roles:selected,conflicts:p.conflicts,time})
  if(t.reply||t.body)t.stage='Action required'
  t.history=[...t.history,{event:'Added notice requirements',time}].slice(-30)
}

export function pickTask(parent,entries,review){
  const box=el(parent,'div','',{className:'mc-notice-choice'})
  const field=el(el(box,'label','Which saved request is this for?'),'select')
  el(field,'option','Choose a request',{value:''})
  for(const {t,index} of entries)el(field,'option',String(index+1)+' · '+t.text,{value:index})
  const start=actionButton(box,'Compare and review steps',()=>review(Number(field.value)))
  start.disabled=true
  field.onchange=()=>{start.disabled=!field.value}
  field.focus()
  field.scrollIntoView({block:'nearest'})
}
export function noticePreview(box,p,t,call,titleTag='h3'){
  const heading=el(box,titleTag,'Review notice steps',{tabindex:'-1'})
  el(box,'strong','For '+t.text)
  el(box,'small',p.channel+' · Read the full wording before selecting a step. The complete excerpt stays in your private desk.')
  el(box,'blockquote',p.source,{dir:'auto'})
  const conflicts=p.conflicts
  if(conflicts.some(c=>p.already_open?.includes(c.line))){
    el(box,'p','A conflicting line is already open. Check that earlier instruction in My Desk, then review this notice again.',{role:'alert'})
    actionButton(box,'Return to task',()=>call('discard'),'light')
    return heading
  }
  if(conflicts.length){
    const alert=el(box,'div','',{className:'mc-outstanding'})
    el(alert,'strong','These details disagree')
    for(const mismatch of conflicts){
      el(alert,'p',(mismatch.current===null?'Check against ':'Approved wording · ')+mismatch.from)
      el(alert,'p','Notice · '+mismatch.line)
    }
    el(alert,'p','Check which instruction applies. Earlier steps stay open until you resolve or replace them. Any approved wording stays unchanged.')
  }
  el(box,'p','Keep each instruction with its conditions. Leave headings and unrelated lines as context.')
  const list=el(box,'ul')
  const fields=p.quotes.map((q,i)=>{
    const row=el(list,'li')
    el(row,'p',q,{dir:'auto'})
    const field=el(row,'select','',{'aria-label':'Notice line '+(i+1)})
    el(field,'option','Context only',{value:'skip'})
    for(const [key,label] of Object.entries(roles))el(field,'option',label,{value:key})
    const role=roleOf(q)
    const repeated=p.already_open?.includes(q)
    field.disabled=conflicts.some(c=>c.line===q)||repeated
    if(repeated){
      el(row,'small','Already open on this request. You can review the earlier step in My Desk.')
      field.value='skip'
      return field
    }
    const likelyAction=/^(please |kindly )?(bring|collect|submit|confirm|return|send|show|upload|attach|present|sign)\b/i.test(q)
    field.value=field.disabled?'clarify':role!=='action'||likelyAction?role:'skip'
    return field
  })
  let agree
  if(conflicts.length){
    const line=el(box,'label','',{className:'mc-step'})
    agree=el(line,'input','',{type:'checkbox'})
    line.append('Add a step to verify each mismatch. Keep the earlier details until I check them.')
  }
  const feedback=el(box,'p','',{role:'status'})
  const save=actionButton(box,'Save selected steps',()=>{
    const roles=fields.map(f=>f.value)
    if(roles.every(k=>k==='skip')){
      feedback.textContent='Choose at least one step to keep.'
      fields[0].focus()
      return
    }
    call('accept',{preview:p.preview,decision:agree?'verify':'',roles})
  })
  if(agree){
    save.disabled=true
    agree.onchange=()=>{save.disabled=!agree.checked}
  }
  actionButton(box,'Discard proposal',()=>call('discard'),'light')
  return heading
}
