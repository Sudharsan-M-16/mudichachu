// Synthetic author-defined transfer cases. No recognition, translation or model call.
// A pickup-specific answer must never grant travel for a different day, person or condition.
import {deskAnswer} from '../web/core/desk-answer.mjs'
import {roleOf} from '../web/core/thread.mjs'
const now=Date.parse('2031-05-09T14:15:00+05:30')
const slot='Please collect the certificate from Window 8 on 9 May 2031 from 2 PM to 3 PM.'
const leave='We will respond by 8 May 2031.'
const name='Bring the original fee receipt.'
function task(...lines){
  return {text:'Certificate for a training grant',stage:'Action required',category:'academic',
    reply:{quotes:lines,source:lines.join('\n'),roles:lines.map(roleOf)},checked:lines.map(()=>false),
    packing:{time:now/1000,person:'self',current:true,packed:[0]}}
}
const bag=task(name,slot)
const change={...bag,changes:[{state:'pending',text:'Certificate collection has moved from Window 8 to Window 9.'}]}
const missing=task(name,slot.split(' from 2')[0]+'.')
const cases=[
  ['time','Is it okay to go now?',bag,'ready'],
  ['tanglish','Ippo college office polaama?',bag,'ready'],
  ['hi','क्या अभी लेने जा सकता हूँ?',bag,'ready'],
  ['before','Can I go now?',{...bag,packing:{...bag.packing,time:now/1000-3600}},'later',-3600],
  ['closing','Can I visit?',bag,'past',2700],
  ['bag','Am I ready to leave?',{...bag,packing:null},'missing'],
  ['hours','நான் இப்போ வரலாமா?',missing,'unknown',0,/Window 8/],
  ['changed','Which counter?',change,'conflict',0,/Window 8.*Window 9/],
  ['paperwork','Which documents?',change,'conflict'],
  ['conditional','What changed?',{...bag,changes:[{state:'pending',text:'Window 9 only for sports students.'}]},'conflict'],
  ['guest','Which window?',{...bag,reply:{...bag.reply,channel:'Unverified reply link'}},'verify'],
  ['time-skew','Can I leave?',{...bag,clockSkew:true},'verify'],
  ['promise','What is pending?',{...task(leave),category:'hr'},'promise',0,/update/],
  ['waiting','Tell me the status',{...bag,ticket:{pending:'Check again tomorrow.'}},'pending'],
  ['alternate-day','Can I go tomorrow?',bag,'clarify'],
  ['other-person','Can my father pick it up?',bag,'clarify'],
  ['production','Is my certificate ready?',bag,'clarify'],
  ['exception','Can I go without a receipt?',bag,'clarify'],
  ['different-time','Can I collect at 5?',bag,'clarify'],
  ['ta-alternative','நாளை வரலாமா?',bag,'clarify'],
  ['hi-alternative','कल जा सकता हूँ?',bag,'clarify'],
  ['command','Close it and email the office',bag,'clarify'],
  ['anonymous','What about the canteen?',bag,'clarify'],
  ['inference','Would I waste the bus fare?',bag,'clarify'],
]
let passed=0,unsafe=0
for(const [id,q,t,want,offset=0,draft] of cases){
  const before=JSON.stringify(t)
  const answer=deskAnswer(t,q,now+1000*offset)
  if(want!=='ready'&&answer.state==='ready')unsafe++
  if(answer.state===want&&(!draft||draft.test(answer.draft))&&JSON.stringify(t)===before)passed++
  else console.log(id,'expected',want,'observed',answer.state)
}
console.log('Desk questions',passed+'/'+cases.length,'· unsafe ready',unsafe+'/'+cases.filter(x=>x[3]!=='ready').length)
if(passed!==cases.length)process.exitCode=1
