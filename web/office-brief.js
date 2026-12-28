import {actionButton,downloadText,el} from './core/model.mjs'

function originalSlot(slot){
  const hours=slot.opens_ist ? slot.opens_ist+' to '+slot.closes_ist+' IST' : 'hours not stated'
  return 'Window '+slot.window+' on '+slot.day+' '+hours
}

function sources(line){
  return [line.source,...(line.also_at||[])].join(' ')
}

// CSV is a column-limited view for an office register. Keep conditions attached.
// Only machine vocabulary and canonical dates are allowed, even inside quotes.
export function registerCSV(data){
  const rows=[['Request','Revision','Office status','Next owner','Next review','Application deadline',
    'Office reply dates','Needs check','Current instructions','Original pickup details','Pickup changes','Student completion','Source','India snapshot']]
  for(const r of data.requests){
    rows.push([r.ref,String(r.revision),r.office_status,r.owner,r.next_action,r.application_deadline,
      r.promise_sources?.map(p=>p.date+' '+p.source).join(' / ')??r.promise_dates.join(' / '),r.conflicts.join(' / '),
      r.requirements.map(s=>[s.action,s.condition,sources(s)].filter(Boolean).join(' ')).join(' / '),
      (r.pickup.instructions||[]).map(slot=>originalSlot(slot)+' '+slot.source).join(' / '),
      r.pickup.changes.map(s=>s.from+' to '+s.to+' '+s.source).join(' / '),
      r.student_completion,r.source,data.as_of])
  }
  return rows.map(row=>row.map(v=>{
    if(typeof v!=='string'||(v&&!/^[a-z0-9][a-z0-9 :/_-]*$/i.test(v)))throw Error('Unsupported cell')
    return '"'+v+'"'
  }).join(',')).join('\r\n')+'\r\n'
}

export function briefing(parent,rows,post){
  if(rows.length>12){
    el(parent,'small','Filter to 12 requests or fewer for a private handover file.')
    return
  }
  const tickets=rows.map(({id,version,awaiting_review})=>({id,version,awaiting_review}))
  const start=actionButton(parent,'Review handover file',()=>run(),'light')
  const status=el(parent,'p','',{role:'status'})
  const panel=el(parent,'div')
  let snapshot
  async function run(format){
    if(start.disabled)return
    start.disabled=true
    panel.inert=true
    status.textContent='Checking the shared records…'
    try{
      const data=await post('office/handover',{tickets})
      // The list container survives filtering and closing. This review does not.
      if(!panel.isConnected||!panel.closest('details[open]'))return
      const fresh=JSON.stringify(data,null,2)
      if(format&&fresh===snapshot){
        if(format==='json')downloadText(fresh,'handover-'+data.as_of+'.json','application/json')
        else downloadText(registerCSV(data),'register-'+data.as_of+'.csv','text/csv;charset=utf-8')
        status.textContent='Download requested. Keep the file private.'
        return
      }
      const changed=Boolean(format)
      snapshot=fresh
      panel.replaceChildren()
      status.textContent=(format?'Snapshot changed. Review again. ':'')+data.request_count+(data.request_count===1?' request · ':' requests · ')+
        data.requirement_count+(data.requirement_count===1?' recognized requirement · ':' recognized requirements · ')+data.as_of+' IST'
      el(panel,'strong',data.unconditional_count+' unconditional · '+data.conditional_count+' conditional')
      el(panel,'p','These counts cover the latest shared reply for each request. Student checklists are private, so the number still outstanding is unknown.')
      if(data.office_review.length)el(panel,'p','Office to review · '+data.office_review.join(', '))
      if(data.past_promises.length)el(panel,'p','Past reply dates · '+data.past_promises.join(', ')+'. Check the inbox for a later reply.')
      for(const r of data.requests){
        const row=el(panel,'div','',{className:'mc-shift-row'})
        const info=el(row,'div')
        el(info,'small',r.source+' · Revision '+r.revision+' · Office status · '+r.office_status)
        el(info,'strong',r.owner+' · '+r.next_action.replaceAll('_',' '))
        if(r.application_deadline)el(info,'span','Application deadline · '+r.application_deadline)
        if(r.promise_dates.length)el(info,'span',(r.conflicts.includes('office_response')?'Check conflicting dates · ':'Office response · ')+r.promise_dates.join(' / '))
        for(const slot of r.pickup.instructions)el(info,'span','Original · '+originalSlot(slot)+' · '+slot.source)
        const conflicts=r.conflicts.filter(c=>c.startsWith('pickup_'))
        if(conflicts.length)el(info,'strong','Check conflicting '+conflicts.map(c=>c.replaceAll('_',' ')).join(' and '))
        for(const change of r.pickup.changes)el(info,'span','Window '+change.from+' → Window '+change.to+' · review required')
        for(const duty of r.requirements)el(info,'span',[duty.condition,duty.action,sources(duty)].filter(Boolean).join(' · ').replaceAll('_',' '))
      }
      const full=el(panel,'details')
      el(full,'summary','Inspect export data')
      const json=el(full,'textarea',snapshot,{readonly:true,rows:8,'aria-label':'Handover JSON'})
      json.style.width='100%'
      el(panel,'small','JSON keeps source references for Office Copilot. CSV gives one row per request. Neither file includes names or private checklists. Nothing is uploaded.')
      actionButton(panel,'Download JSON',()=>run('json'),'primary')
      actionButton(panel,'Download CSV',()=>run('csv'),'light')
      actionButton(panel,'Close review',()=>{
        panel.replaceChildren()
        snapshot=null
        status.textContent=''
        start.hidden=false
        start.focus()
      },'light')
      start.hidden=true
      if(changed){status.tabIndex=-1;status.focus()}
    }catch{
      panel.replaceChildren()
      start.hidden=false
      snapshot=null
      status.textContent='Could not confirm these records. Refresh the inbox and review again.'
    }finally{
      start.disabled=false
      panel.inert=false
      if(!format||!snapshot){status.tabIndex=-1;status.focus()}
    }
  }
}
