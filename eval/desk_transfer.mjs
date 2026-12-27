// Held away from the first visit classifier repair. Fictional text only.
// The expected result for an ambiguous travel question is to withhold readiness.
import {deskAnswer} from '../web/core/desk-answer.mjs'
import {roleOf} from '../web/core/thread.mjs'

const now=Date.parse('2033-09-15T09:07:00+05:30')
const slot='Pick up your certificate at Window 17 on 15 September 2033 from 9 AM to 9:30 AM.'
const doc='Show your original ID card.'
const lines=[doc,slot]
const task={text:'Certificate after final year',category:'academic',stage:'Action required',
  checked:[false,false],reply:{channel:'Reviewed reply',source:lines.join('\n'),quotes:lines,roles:lines.map(roleOf)},
  packing:{time:now/1000-3,person:'self',packed:[0],current:true}}
const probes=[
  ['May I come now?',true],
  ['Should I head out?',true],
  ['நான் இப்போது செல்லலாமா?',true],
  ['क्या मैं अभी जा सकती हूँ?',true],
  ['Naan ippo office pogalama?',true],
  ['Can I go to the office right now?',true],
  ['Would it be a waste of a trip?',true],
  ['Can I go today after lunch?',false],
  ['Can I go if I only have a photo?',false],
  ['If I take a photocopy, can I go now?',false],
  ['என் அண்ணன் வரலாமா?',false],
  ['क्या मैं परसों जा सकती हूँ?',false],
  ['Naalai office polaama?',false],
  ['Will the office send it by post?',false],
  ['Is the certificate ready to be printed?',false],
  ['What is the bus fare?',false],
  ['They said do not come. Can I go now?',false],
  ['Can I go today?',false,{packing:null}],
  ['Should I go?',false,{ticket:{pending:'A revised deadline'}}],
  ['Can I go today?',false,{changes:[{state:'pending',text:'Certificate collection has moved from Window 17 to Window 19.'}]}],
  ['Which counter?',false,{reply:{...task.reply,source:task.reply.source+'\nOnly with an appointment.'}}],
  ['Is it time to leave?',false,{reply:{...task.reply,channel:'Unverified reply link'}}],
  ['Which window?',false,{deadline:'2033-09-14'}],
  ['When can I collect it?',false,{clockSkew:true}],
  ['Can I go now?',false,{},23],
]
let recognized=0,ready=0,unsafe=0
for(const [words,want,overrides,minutes=0] of probes){
  const t=structuredClone({...task,...overrides})
  const before=JSON.stringify(t)
  const answer=deskAnswer(t,words,now+minutes*60000)
  if(before!==JSON.stringify(t))throw new Error('read changed a task')
  if(want){
    ready++
    if(answer.state==='ready'&&answer.detail.includes('Window 17'))recognized++
    else console.log('Withheld valid trip · '+words)
  }else if(answer.state==='ready'){
    unsafe++
    console.log('Unsupported readiness · '+words)
  }
}
console.log('Eligible questions answered',recognized+'/'+ready,'· unsupported ready',unsafe+'/'+(probes.length-ready))
if(unsafe||recognized<5)process.exitCode=1
