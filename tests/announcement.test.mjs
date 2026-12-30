import test from 'node:test'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {createDemoAdapter} from '../web/core/demo-adapter.mjs'
import {pickup} from '../web/core/pickup.mjs'
import {nextFor,receipt,answerStatus} from '../web/core/thread.mjs'
import {checklist} from '../web/core/next.mjs'

const at=Date.parse('2032-04-10T11:15:00+05:30')
const slot='Collect your certificate at Window 3 on 10 April 2032 from 10 AM to 1 PM.'
const source='Bring your original student ID.\n'+slot
const text='Certificate pickup has moved from Window 3 to Window 5.'
const packing={current:true,person:'self',packed:[0]}
function setup(){
  const task={category:'academic',text:'Collect my certificate',stage:'Action required',history:[],
    reply:{source,quotes:source.split('\n'),roles:['document','action']},
    packing:{...packing,time:at/1000},checked:[false,false]}
  let data=JSON.stringify({version:5,items:[task]})
  const storage={getItem:()=>data,setItem:(k,v)=>{data=v}}
  const reload=()=>createDemoAdapter({storage}).taskCommand
  const action=reload()
  const command=async(op,args={})=>(await action(op,{index:0,...args})).items[0]
  return {command,reload,task}
}
test('a later clip pauses a ready trip across reload and requires an explicit decision and new bag check',async()=>{
  const {command,reload,task}=setup()
  assert.equal(pickup(task,at).state,'ready')
  const hold=await command('record_update',{text,decision:'reviewed'})
  assert.equal(hold.packing,undefined)
  assert.equal(pickup(hold,at).state,'conflict')
  assert.equal(pickup(hold,at).place,undefined)
  assert.equal(pickup(hold,at).hours,undefined)
  assert.match(nextFor(hold,'2032-04-10',at).text,/Window 3.*Window 5/)
  assert.match(answerStatus('Can I go now?',hold,'2032-04-10'),/confirm/i)
  assert.doesNotMatch(checklist(hold).join(' '),/at Window 3/)
  const second=reload()
  const view=await second('list')
  assert.equal(view.items[0].changes[0].text,text)
  await assert.rejects(command('packing',{packing}))
  await assert.rejects(command('decide_update',{decision:'apply',text:'Window 5'}))
  const result=await command('decide_update',{decision:'apply',text:slot})
  assert.equal(pickup(result,at).place,'Window 5')
  assert.equal(pickup(result,at).state,'missing')
  assert.equal(result.reply.source,source)
  assert.deepEqual(result.checked,[false,false])
  assert.match(checklist(result)[1],/at Window 5 on 10 April/)
  assert.match(receipt(result),/Window 3 to Window 5/)
  assert.equal(pickup(result,at,packing).state,'ready')
  await assert.rejects(second('decide_update',{index:0,decision:'unrelated'},view.version))
  const next=await command('record_update',{text:'Collect your certificate at Window 6.',decision:'reviewed'})
  assert.equal(pickup(next,at).place,undefined)
  const changed=await command('decide_update',{decision:'unrelated'})
  assert.equal(pickup(changed,at).place,'Window 5')
  assert.equal(changed.changes.length,2)
})
test('no silent supersession for uncertain, conflicting, wrong or incomplete move reports',async()=>{
  for(const line of [text+' Only after noon.',text.replace('has moved','has not moved'),text.replace('3','8'),
    text.replace('5','3'),'If you have paid, '+text,'Window 5.','Go to Window 5 tomorrow.',
    'Collection has moved from Window 3 to Window 5.']){
    const {command}=setup()
    const t=await command('record_update',{text:line,decision:'reviewed'})
    assert.equal(pickup(t,at).state,'conflict')
    await assert.rejects(command('decide_update',{decision:'apply',text:slot}))
  }
})
test('a transcript is a hold even when the last checklist box was already selected',async()=>{
  const {command}=setup()
  await command('check',{part:0})
  await command('check',{part:1})
  await assert.rejects(command('record_update',{text}))
  await assert.rejects(command('record_update',{text:'Share OTP now.',decision:'reviewed'}))
  await command('record_update',{text,decision:'reviewed'})
  await assert.rejects(command('complete'))
  await assert.rejects(command('waiting'))
  const t=await command('decide_update',{decision:'apply',text:slot})
  assert.deepEqual(t.checked,[true,false])
  await assert.rejects(command('complete'))
  await command('check',{part:1})
  assert.equal((await command('complete')).stage,'Completed')
})
test('successive corrections stay tied to a single line and leave private search on-device',async()=>{
  const {books}=await import('../web/core/source-find.mjs')
  const {command}=setup()
  await command('record_update',{text,decision:'reviewed'})
  await command('decide_update',{text:slot,decision:'apply'})
  const next=text.replace('Window 5','Window 8').replace('Window 3','Window 5')
  const hold=await command('record_update',{text:next,decision:'reviewed'})
  assert.equal(nextFor(hold,'2032-04-10',at).order,0)
  assert.match(pickup(hold,at).next,/Window 5 to Window 8/)
  const t=await command('decide_update',{text:slot,decision:'apply'})
  assert.equal(pickup(t,at).place,'Window 8')
  const library=books(t)
  assert.deepEqual(library.slice(0,2).map(book=>[book.text,book.part]),[[next,null],[text,null]])
  assert.equal(library[2].text,source)
  const later={...t,reply:{source,quotes:source.split('\n')}}
  assert.equal(pickup(later,at).place,'Window 3')
})

test('an announcement can never wipe out an intervening office reply or a changed ticket revision',async()=>{
  const {task}=setup()
  const change={text,origin:'Assigned office',state:'applied',slot,to:'Window 5'}
  const events=[{status:'resolved',text:source},{status:'pickup update',text}]
  const t={...task,ticket:{status:'resolved',version:2,pending:'',events},changes:[change]}
  t.reply.ticket_version=1
  t.reply.move={slot,to:'Window 5'}
  assert.equal(pickup(t,at).state,'ready')
  t.ticket.version++
  assert.equal(pickup(t,at).state,'verify')
  t.ticket.events.push({status:'resolved',text:'I need to check this.'})
  assert.equal(pickup(t,at).state,'verify')
})
test('a spoken window number can only change the matching pickup line after review',async()=>{
  const fs=await import('node:fs')
  const samples=JSON.parse(fs.readFileSync(new URL('../eval/counter-words.json',import.meta.url),'utf8'))
  for(const [words,expected] of samples){
    const {command}=setup()
    const held=await command('record_update',{text:words,decision:'reviewed'})
    assert.equal(pickup(held,at).state,'conflict')
    const apply=()=>command('decide_update',{decision:'apply',text:slot})
    if(!expected){await assert.rejects(apply,words);continue}
    const item=await apply()
    assert.equal(pickup(item,at).place,expected,words)
    assert.equal(pickup(item,at).state,'missing')
    assert.equal(item.reply.source,source)
    assert.equal(item.changes.at(-1).text,words)
  }
})
test('reviewing Tamil against English number words still checks digit order',async()=>{
  const {validCaption}=await import('../web/core/changes.mjs')
  const move=text.replace('3','three').replace('5','five')
  for(const wrong of ['சாளரம்','சாளரம் 5 3','சாளரம் 3 8'])assert.equal(validCaption(move,wrong),false)
  assert.equal(validCaption(move,'சாளரம் 3 இலிருந்து சாளரம் 5'),true)
})
test('a Tamil caption must describe the same unconditional counter change',async()=>{
  const {validCaption}=await import('../web/core/changes.mjs')
  const {development}=JSON.parse(readFileSync(new URL('../eval/office-precision.json',import.meta.url)))
  for(const [words,expected] of development.captions)
    assert.equal(validCaption(development.move,words),expected,words)
  const ta='சாளரம் 3 இலிருந்து சாளரம் 5 க்கு மாறியது.'
  assert.equal(validCaption(text+' Only if the office is open.',ta),false)
  assert.equal(validCaption(text,ta),true)
  assert.equal(validCaption(text,ta+'\u202E'),false)
})
