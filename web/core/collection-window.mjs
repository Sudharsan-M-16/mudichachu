// Both new instructions and revisions must name a possible day and time.
const months='January February March April May June July August September October November December'.split(' ')
export const placePattern=/^(?:(?:window|counter|desk|room) [a-z]?\d{1,4}[a-z]?|(?:academic|administration|college|registrar’s|registrar's|accounts|exam) office)$/i
const slot=/^(?:please )?(?:collect|pick up) (?:your |the )?(?:bonafide |bonafide student )?certificate (?:at|from) (?:the )?(.{1,40}?) on (\d{1,2} [a-z]+ 20\d\d|20\d\d-\d\d-\d\d)(?: from (\d{1,2}(?::\d\d)? ?[ap]m) to (\d{1,2}(?::\d\d)? ?[ap]m)(?: IST)?)?\.?$/i
const two=n=>String(n).padStart(2,'0')
export function validDate(s){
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
export function label(day){
  const [y,m,d]=day.split('-')
  return Number(d)+' '+months[Number(m)-1]+' '+y
}
export function collectionDay(day){
  if(day.includes(' ')){
    if(!/^\d{1,2} [a-z]+ 20\d\d$/i.test(day))return
    const [d,m,y]=day.split(' ')
    day=y+'-'+two(months.findIndex(v=>v.toLowerCase()===m.toLowerCase())+1)+'-'+two(d)
  }
  if(validDate(day))return day
}
export function parseWindow(q){
  const match=slot.exec(q)
  if(!match||!placePattern.test(match[1]))return
  const day=collectionDay(match[2])
  if(!day)return
  const start=minutes(match[3]),end=minutes(match[4])
  if(match[3]&&(start===null||end===null||start>=end))return
  return {place:match[1],day,date:label(day),start,end,hours:start===null?'':clock(start)+' – '+clock(end)+' IST'}
}
