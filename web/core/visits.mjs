// Compare remaining time in stated windows only. No assumption about travel, identity or opening days.
import {clock,parseWindow,pickup,tripApplies} from './pickup.mjs'

export function eligibleVisit(t){
  if(!tripApplies(t))return false
  return !!t.outstanding?.some(parseWindow)||
    !!t.reply?.quotes?.some((line,i)=>!t.checked?.[i]&&parseWindow(line))
}

export function sharedWindow(tasks,minimum,sameSite,now=Date.now()){
  if(tasks.length<2||new Set(tasks).size!==tasks.length)
    return {state:'choose',text:'Select at least two different requests.'}
  if(!Number.isInteger(minimum)||minimum<1||minimum>720)
    return {state:'duration',text:'Enter 1 to 720 whole minutes including waits and travel between desks.'}
  const visits=tasks.map(t=>pickup(t,now))
  for(const [i,t] of tasks.entries()){
    if(!eligibleVisit(t)||t.follow_up?.offer||!['later','ready'].includes(visits[i].state))
      return {state:'check',text:'Recheck this request first.',index:i}
  }
  if(!sameSite)return {state:'location',text:'Check that all the counters are at the same site.'}
  const {day,date}=visits[0]
  if(visits.some(v=>v.day!==day))
    return {state:'days',text:'These dates differ. Ask the offices about a common day.'}
  const midnight=Date.parse(day+'T00:00:00+05:30')
  const start=Math.max(Math.ceil((now-midnight)/60000),...visits.map(v=>v.start))
  const end=Math.min(...visits.map(v=>v.end))
  if(end<=start)return {state:'separate',text:'No shared window remains. Check each visit separately.'}
  const minutes=end-start
  if(minutes<minimum)return {state:'short',minutes,text:'Only '+minutes+' whole minutes overlap. Check each visit separately.'}
  return {state:'overlap',day,date,minutes,hours:clock(start)+' – '+clock(end)+' IST',
    stops:visits.map(v=>({place:v.place,source:v.slotSource,documents:v.docs.filter(d=>d.applies).map(d=>d.line)}))}
}
