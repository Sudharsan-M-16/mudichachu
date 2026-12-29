import {parseWindow} from './collection-window.mjs'

// Only a complete, unqualified English move can update a numbered window.
// Captions, translation and audio are aids to review. Never parse them as authority.
// Keep the original transcript untouched. Only the comparison sees digits.
const counters='one two three four five six seven eight nine ten eleven twelve'.split(' ')
const numbered=text=>text.replace(/\bWindow ([a-z]+)\b/gi,(label,word)=>{
  const n=counters.indexOf(word.toLowerCase())
  return n<0?label:'Window '+(n+1)
})
const move=/^Certificate (?:pickup|collection) has moved from (Window [1-9][0-9]{0,3}) to (Window [1-9][0-9]{0,3})\.?$/i
const dated=/^(?:Please )?(?:Collect|Pick up) (?:your |the )?(?:bonafide |bonafide student )?certificate (?:at|from) (?:the )?(Window [1-9][0-9]{0,3}) on (?:[0-9]{1,2} [a-z]+ 20[0-9]{2}|20[0-9]{2}-[0-9]{2}-[0-9]{2})(?: from [0-9]{1,2}(?::[0-9]{2})? ?[ap]m to [0-9]{1,2}(?::[0-9]{2})? ?[ap]m(?: IST)?)?\.?$/i
const canonical=s=>'Window '+s.slice(7)
export const sampleMove='Certificate pickup has moved from Window 3 to Window 5.'
export const pendingMove=t=>t.changes?.find(c=>c.state==='pending')
export const hasPickup=t=>t.status==='resolved'&&t.events.some(e=>e.status==='resolved'&&/\bcertificate\b/i.test(e.text))

export function currentStep(t,line,source){
  if(!dated.test(line)||!parseWindow(line))return line
  if(pendingMove(t))return 'Check the pickup update before travelling.'
  const change=source?.move
  if(change?.slot!==line||!/^Window [1-9]\d{0,3}$/.test(change.to))return line
  return line.replace(/Window \d+/i,change.to)
}

export function compareMove(t,change=pendingMove(t)){
  const sources=(t.outstanding||[]).map((line,i)=>({line,source:t.carry?.[i]}))
  for(const [part,line] of (t.reply?.quotes||[]).entries())sources.push({line,part,source:t.reply})
  const rows=sources.filter(r=>dated.test(r.line))
  if(rows.length!==1||!parseWindow(rows[0].line))return {}
  const {line,part,source}=rows[0]
  if(source?.channel==='Unverified reply link'||source?.conflict||!source?.source?.split(/\r?\n/).includes(line))return {}
  const from=source.move?.slot===line?source.move.to:canonical(dated.exec(line)[1])
  const found=move.exec(numbered(typeof change?.text==='string'?change.text:''))
  if(!found||canonical(found[1])!==from||canonical(found[2])===from)return {line,from}
  return {line,part,source,from,to:canonical(found[2])}
}

// Mirror app.announcements. A denial, a room, a range or an extra instruction
// can carry the right digits. Only accept a single, affirmative transfer.
const counter='(?:சாளரம்|கவுண்டர்|கவுன்டர்|விண்டோ) ?([1-9][0-9]{0,3})'
const tamilMove=new RegExp('^(?:சான்றிதழ் (?:வழங்கும்|பெறும்|வாங்கும்) இடம் )?'+
  counter+'(?: ?[-–]? ?(?:இலிருந்து|லிருந்து|இருந்து) | ?→ ?)'+counter+
  '(?: ?[-–]? ?(?:க்கு|ற்கு|இற்கு))?'+
  '(?: (?:மாறியுள்ளது|மாறியது|மாறிவிட்டது|மாற்றப்பட்டது|மாற்றப்பட்டுள்ளது|மாற்றப்பட்டிருக்கிறது|மாறியிருக்கிறது))?\\.?$','u')
export function validCaption(text,caption){
  if(typeof text!=='string'||typeof caption!=='string'||caption.trim()!==caption||caption.length>640)return false
  const source=move.exec(numbered(text))
  if(!source||canonical(source[1])===canonical(source[2]))return false
  const tamil=tamilMove.exec(caption.normalize('NFC').replace(/[ \r\n]+/gu,' '))
  return Boolean(tamil&&tamil[1]===source[1].slice(7)&&tamil[2]===source[2].slice(7))
}

export function recordMove(t,data,office,check,now){
  const {text,decision,caption=''}=data
  check(decision==='reviewed'&&typeof text==='string'&&text.trim()===text&&text.length&&text.length<=480&&!t.ticket?.pending)
  if(office)check(hasPickup(t.ticket)&&t.ticket.version<20)
  else check(t.reply&&!pendingMove(t))
  check(!caption||office&&data.fluent===true&&validCaption(text,caption))
  const origin=office?'Office simulation':'Personal transcript'
  const changes=t.changes||=[]
  check(changes.length<8&&!changes.some(c=>c.state==='pending'&&c.origin===origin&&c.text===text))
  changes.push({text,origin,caption,time:now,state:'pending'})
  if(office){
    t.ticket.version++
    t.ticket.events.push({time:now,status:'pickup update',text,caption})
  }
}

export function decideMove(t,{decision,text},check,now){
  const change=pendingMove(t)
  check(change&&!t.ticket?.pending)
  if(decision==='unrelated'){
    check(!text)
    Object.assign(change,{state:'unrelated',reviewed:now})
    return
  }
  const {line,source,part,to}=compareMove(t,change)
  check(decision==='apply'&&to&&line===text)
  source.move={slot:line,to}
  if(part!==undefined)t.checked[part]=false
  if(t.stage==='Waiting')t.stage='Action required'
  Object.assign(change,{state:'applied',slot:line,to,reviewed:now})
}
