import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {guidance,checklist,cardWords,localizedFacts,counterLanguages} from '../web/core/next.mjs'

const today='2031-01-29'
const request={
  stage:'Open',text:'Personal email subject',body:'private body',
  facts:[{role:'request_date',value:'2031-01-07'},{role:'application_deadline',value:'2031-02-05'}],
}
test('reply and unresolved steps take priority and never cause implicit completion',()=>{
  assert.equal(guidance({...request,ticket:{pending:'A note'},priority:true},today).kind,'reply')
  const ticket={unit:'north',status:'resolved',pending:''}
  const task={...request,ticket,reply:{source:'Bring a form',quotes:['Bring a form']},checked:[true],outstanding:['Submit photo']}
  assert.equal(guidance(task,today).kind,'steps')
  assert.equal(guidance({...task,outstanding:[]},today).kind,'review')
  assert.equal(guidance({...task,stage:'Cancelled'},today),null)
  assert.equal(guidance({...task,stage:'Completed'},today),null)
  assert.equal(guidance({...task,ticket:{unit:'north',status:'needs information'},outstanding:[]},today).kind,'respond')
  assert.equal(guidance({text:'Send it',stage:'Clarify'},today).kind,'clarify')
})
test('only propose a check before one explicit, qualified and valid future date',()=>{
  const t={...request,stage:'Waiting'}
  assert.equal(guidance(t,today).suggested,'2031-02-04')
  assert.equal(guidance({...t,due:'2031-02-01'},today).suggested,undefined)
  assert.equal(guidance({...t,due:today},today).kind,'due')
  assert.equal(guidance({...t,deadline:'2031-02-02'},today).suggested,undefined)
  assert.equal(guidance({...t,deadline:'2031-01-15'},today).kind,'late')
  assert.equal(guidance({...t,deadline:'2031-02-30',facts:[]},today).suggested,undefined)
  assert.equal(guidance({...t,follow_up:{state:'recently_sent'}},today).kind,'wait')
  assert.equal(guidance({...t,facts:[]},today).suggested,undefined)
  assert.equal(guidance({...t,deadline:'2032-03-01',facts:[]},today).suggested,'2032-02-29')
  assert.equal(guidance({...t,facts:[request.facts[0]]},today).suggested,undefined)
})
test('a take-along list includes only uncompleted evidence, never a message, secret or date inferred from unrelated facts',()=>{
  const t={...request,reply:{source:'Private original',quotes:['done','Bring receipt by noon']},checked:[true,false],outstanding:['Do not pay again'],messages:[{body:'secret'}]}
  assert.deepEqual(checklist(t),['Do not pay again','Bring receipt by noon'])
  assert.deepEqual(checklist({...t,ticket:{pending:'Revised instructions'}}),[])
  assert.deepEqual(checklist({...t,stage:'Closed',outstanding:[],checked:[true,true]}),[])
  assert.deepEqual(checklist({...t,stage:'Cancelled'}),[])
  assert.deepEqual(checklist({...t,reply:{quotes:['Collect form\u202e']}}),[])
})
test('fixed script cards preserve role, year and precise rupee amounts in each supported rendering',()=>{
  const fields=[...request.facts,{role:'amount',value:543219},{role:'other',value:'secret'}]
  assert.equal(counterLanguages.length,10)
  for(const lang of counterLanguages){
    const values=localizedFacts(fields,lang)
    const text=cardWords(lang)
    assert.ok(text.ask.length>5 && text.next.length>5)
    assert.equal(values.length,3)
    assert.equal(new Set(values.map(f=>f.title)).size,3)
    assert.deepEqual(values.map(f=>f.value),['2031-01-07','2031-02-05','₹5,432.19'])
  }
  assert.deepEqual(localizedFacts([{role:'amount',value:-1},{role:'request_date',value:'2031-13-84'}],'hi'),[])
  assert.deepEqual(localizedFacts([{role:'amount',value:30}],'ta')[0].value,'₹0.30')
  assert.throws(()=>cardWords('constructor'))
  assert.ok(!readFileSync(new URL('../web/core/next.mjs',import.meta.url),'utf8').includes('innerHTML'))
})
