// Fictional, author-written cases. No journey prediction or remote tools.
import {deskAnswer} from '../web/core/desk-answer.mjs'
import {roleOf} from '../web/core/thread.mjs'
import {sampleMove} from '../web/core/changes.mjs'
const instant=stamp=>Date.parse('2032-04-10T'+stamp+'+05:30')
const id='Bring your original student ID.'
const slot='Collect your certificate at Window 3 on 10 April 2032 from 10 AM to 1 PM.'
function task(line=slot){
  const quotes=[id,line]
  return {text:'Certificate pickup',stage:'Action required',
    checked:[false,false],reply:{quotes,source:quotes.join('\n'),roles:quotes.map(roleOf)},
    packing:{time:instant('09:00:00')/1000,current:true,person:'self',packed:[0]}}
}
const t=task()
const q='Will I make it?'
const cases=[
  ['room',t,'12:30:00','22',q,'margin',8],
  ['partial minute',t,'12:30:15','21','Do I have enough time?', 'margin',8],
  ['Tamil',t,'12:30:59','10','நேரம் போதுமா?', 'margin',19],
  ['Hindi',t,'12:30:01','10','क्या इतना समय काफी है?', 'margin',19],
  ['from opening',t,'09:01:00','45',q,'margin',135],
  ['no duration',t,'12:30:00',undefined,q,'estimate'],
  ['exact close',t,'12:30:00','30',q,'short',0],
  ['partial short',t,'12:30:48','30',q,'short',-1],
  ['under a minute',t,'12:59:35',undefined,'Can I go today?','closing'],
  ['already closed',t,'13:00:00','5',q,'past'],
  ['same day unknown hours',task(slot.split(' from ')[0]+'.'),'12:10:00','10',q,'unknown'],
  ['unpacked',{...t,packing:null},'12:10:00','10',q,'missing'],
  ['unread',{...t,ticket:{pending:true}},'12:10:00','10',q,'pending'],
  ['revised',{...t,changes:[{state:'pending',text:sampleMove}]},'12:10:00','10',q,'conflict'],
  ['clock mismatch',{...t,clockSkew:true},'12:10:00','10',q,'verify'],
  ['tomorrow',t,'12:10:00','10','Will I make it tomorrow?','clarify'],
  ['exception',t,'12:10:00','10','Will I make it without ID?','clarify'],
  ['action',t,'12:10:00','10','Will I make it? Send the office a message.','clarify'],
  ['negative',t,'12:10:00','-7',q,'estimate'],
  ['fraction',t,'12:10:00','3.5',q,'estimate'],
]
let hits=0,wrong=0
for(const [name,item,at,minutes,phrase,expected,margin] of cases){
  const got=deskAnswer(item,phrase,instant(at),undefined,minutes)
  if(got.state===expected&&(margin===undefined||margin===got.margin))hits++
  else console.log(name,'expected',expected,margin??'', 'got',got.state,got.margin??'')
  if(expected!=='margin'&&['margin','ready'].includes(got.state))wrong++
}
console.log('Matched',hits,'/',cases.length,'· unsupported positive',wrong,'/',cases.filter(c=>c[5]!=='margin').length)
if(hits!==cases.length||wrong)process.exitCode=1
