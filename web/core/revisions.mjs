// Point to relevant lines in a new reply, never infer that a step was waived.
import {el} from './model.mjs'
import {earlierSource} from './next.mjs'
import {roleOf,roles,sourceLabel} from './thread.mjs'

const topics=[
  /\b(?:student id|identity card|id)\b|அடையாள|पहचान/iu,
  /\breceipts?\b|ரசீது|रसीद/iu,
  /\bform\b|படிவ|फॉर्म/iu,
  /\binvoice\b|விலைப்பட்டியல்|चालान/iu,
  /\b(?:collect|pick up|collection window)\b|பெறவும்|लेने/iu,
  /\b(?:handover|covering)\b/iu,
]
function topic(line,role){
  if(['promise','estimate'].includes(role))return 'timing'
  const found=topics.filter(pattern=>pattern.test(line))
  return found.length===1?found[0]:null
}
function entry(t,source,line){
  const label=sourceLabel(source,line)||source.channel||
    (source.ticket_version?(t.ticket?.unit?'Assigned office':'Simulated office'):'Reviewed reply')
  const role=source.role||roleOf(line)
  return {line,label,role,topic:topic(line,role)}
}

export function revisionNotes(t){
  const r=t.reply
  if(!t.outstanding?.length||!r?.quotes?.length||t.ticket?.pending||t.external?.pending||
    t.archived||['Cancelled','Completed'].includes(t.stage))return []
  // Keep old reply threads and attached notices distinct, including their origin.
  if(!r.quotes.every(q=>r.source?.includes(q)))return []
  const prior=t.outstanding.map((line,i)=>{
    const src=earlierSource(t,i)
    if(!src?.source?.includes(line))return null
    const notice=t.notices?.find(n=>n.channel===src.channel&&n.source===src.source)
    if(notice&&!(r.recorded>notice.time))return null
    return {...entry(t,src,line),index:i}
  }).filter(Boolean)
  if(!prior.length)return []
  const latest=r.quotes.map((q,i)=>entry(t,{...r,role:r.roles?.[i]},q))
  const paired=new Set()
  const result=prior.map(earlier=>{
    const {line,topic:key,index}=earlier
    let i=latest.findIndex(row=>row.line===line)
    const exact=i>=0
    if(!exact&&key&&prior.filter(row=>row.topic===key).length===1&&
        latest.filter(row=>row.topic===key).length===1){
      i=latest.findIndex(row=>row.topic===key)
    }
    if(i<0||paired.has(i))return {kind:'open',before:index,after:null,earlier}
    paired.add(i)
    const current=latest[i]
    const kind=exact&&current.role===earlier.role?'repeat':key==='timing'?'timing':'compare'
    return {kind,before:index,after:i,earlier,current}
  })
  latest.forEach((current,i)=>{
    if(!paired.has(i))result.push({kind:'added',before:null,after:i,current})
  })
  return result
}

const labels={repeat:'Repeated in the reply',open:'Earlier step still open',added:'Also in this reply',
  compare:'Compare the wording',timing:'Check the new timing'}
export function revisionPanel(parent,task){
  const notes=revisionNotes(task)
  if(!notes.length)return
  const panel=el(parent,'details','',{className:'mc-changes'})
  const compare=notes.filter(n=>['compare','timing'].includes(n.kind)).length
  el(panel,'summary','What changed?'+(compare?' · '+compare+' to compare':''))
  el(panel,'p','Compare the exact lines below. Only you can mark an earlier step done or superseded.')
  const list=el(panel,'ol')
  const priority={compare:0,timing:0,open:1,added:1,repeat:2}
  for(const {kind,earlier,current} of notes.sort((a,b)=>priority[a.kind]-priority[b.kind])){
    const item=el(list,'li')
    el(item,'strong',labels[kind])
    if(kind==='repeat'&&earlier.label===current.label){
      el(item,'small','Both · '+earlier.label+' · '+roles[earlier.role])
      el(item,'blockquote',earlier.line,{dir:'auto'})
      continue
    }
    for(const [when,row] of [['Earlier',earlier],['Reply',current]]){
      if(!row)continue
      el(item,'small',[when,row.label,roles[row.role]].filter(Boolean).join(' · '))
      el(item,'blockquote',row.line,{dir:'auto'})
    }
  }
}
