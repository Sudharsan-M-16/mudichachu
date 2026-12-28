import test from 'node:test'
import assert from 'node:assert/strict'
import {collectionText,pickup} from '../web/core/pickup.mjs'
import {collectionNote} from '../web/core/collection-note.mjs'

const now=Date.parse('2032-04-10T11:15:00+05:30')
const [id,slip,slot]=collectionText({day:'2032-04-10',start:'10:00',end:'13:00',
  place:'Window 3',document:'original',proxy:true}).split('\n')
const choices={person:'proxy',current:true,packed:[0]}
function task(...quotes){
  return {stage:'Action required',reply:{source:quotes.join('\n'),quotes}}
}

test('an unpacked slip yields a blank worksheet citing only the exact reviewed condition',()=>{
  const view=pickup(task(id,slip,slot),now,choices)
  assert.equal(view.state,'missing')
  const before=structuredClone(view)
  assert.deepEqual(collectionNote(view,'proxy'),{
    source:slip,
    body:`Certificate collection slip (draft)

Certificate holder’s name ________________________________

Collector’s name _________________________________________

I ask the named collector to collect only my certificate on my behalf.

Pickup at Window 3 on 10 April 2032

Signature __________________________    Date ______________`
  })
  assert.deepEqual(view,before)
})

test('a supported trailing condition retains its wording before and during pickup',()=>{
  const line='Please carry the signed collection slip only if collecting for someone else.'
  const t=task(id,line,slot)
  for(const [time,state] of [[now-7200000,'later'],[now,'ready']]){
    const view=pickup(t,time,{...choices,packed:[0,1]})
    assert.equal(view.state,state)
    assert.equal(collectionNote(view,'proxy').source,line)
  }
})

test('both the form choice and the applicable requirement must indicate proxy collection',()=>{
  const t=task(id,slip,slot)
  for(const person of ['self','unknown',undefined]){
    assert.equal(collectionNote(pickup(t,now,choices),person),null)
    assert.equal(collectionNote(pickup(t,now,{...choices,person}), 'proxy'),null)
  }
  for(const line of ['Bring a signed collection slip.',slip.replace('signed ',''),
    slip.replace('signed','original'),slip.replace('collection slip','authorization letter'),
    slip.replace('collection slip','receipt'),slip.replace('someone else','a friend')]){
    assert.equal(collectionNote(pickup(task(id,line,slot),now,choices),'proxy'),null,line)
  }
})

test('withhold on incomplete, untrusted, conflicting, stale or expired instructions',()=>{
  const t=task(id,slip,slot)
  for(const candidate of [
    task(id,slip),task(id,slip,slot.split(' from ')[0]+'.'),
    task(id,slip,slot.replace('10 April','31 April')),
    task(id,slip,slot.replace('Window 3','Window 3 <script>')),
    task(id,slip,slot,slot.replace('Window 3','Window 5')),
    task(id,slip,slot,'Bring an original collection slip.'),
    {...t,reply:{...t.reply,source:t.reply.source+'\nIn person only.'}},
    {...t,reply:{...t.reply,channel:'Unverified reply link'}},
    {...t,reply:{...t.reply,conflict:true}},
    {...t,ticket:{version:2,status:'resolved',events:[]}},
    {...t,external:{pending:true}}, {...t,clockSkew:true}, {...t,stage:'Completed'}
  ])assert.equal(collectionNote(pickup(candidate,now,choices),'proxy'),null,JSON.stringify(candidate))
  assert.equal(collectionNote(pickup(t,now+7200000,choices),'proxy'),null)
})

test('a pending move blocks the slip and a reviewed move replaces the old counter',()=>{
  const t=task(id,slip,slot)
  const text='Certificate pickup has moved from Window 3 to Window 5.'
  t.changes=[{text,state:'pending'}]
  assert.equal(collectionNote(pickup(t,now,choices),'proxy'),null)
  t.changes[0].state='accepted'
  t.reply.move={slot,to:'Window 5'}
  const note=collectionNote(pickup(t,now,choices),'proxy')
  assert.equal(note.source,slip)
  assert.match(note.body,/Window 5 on 10 April 2032/)
  assert.doesNotMatch(note.body,/Window 3/)
})
