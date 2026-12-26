import test from 'node:test'
import assert from 'node:assert/strict'
import {revisionNotes} from '../web/core/revisions.mjs'
import {roleOf} from '../web/core/thread.mjs'

function pair(before,after){
  const reply={source:after.join('\n'),quotes:after,roles:after.map(roleOf)}
  return {outstanding:before,carry:before.map(q=>({source:before.join('\n'),role:roleOf(q)})),reply,checked:after.map(()=>false)}
}
test('match exact repetitions and conservatively flag changes with original dates and actors',()=>{
  const t=pair(['Bring your original student ID.','We will reply by 8 May 2033.','Bring the fee receipt.'],
     ['Bring your original student ID.','We expect to reply on 11 May 2033.','Bring the signed letter.'])
  const snapshot=structuredClone(t)
  const notes=revisionNotes(t)
  assert.deepEqual(notes.map(x=>[x.kind,x.before,x.after]),[
    ['repeat',0,0],['timing',1,1],['open',2,null],['added',null,2],
  ])
  assert.equal(notes[1].earlier.line,t.outstanding[1])
  assert.equal(notes[1].current.role,'estimate')
  assert.deepEqual(t,snapshot)
})
test('the comparison never treats a permission, a negated copy, a promise or a guest as approval',()=>{
  const t=pair(['Bring a photocopy of your student ID.','Bring the original receipt.'],
    ['You no longer need a photocopy of the ID.','Please bring the original receipt.'])
  t.carry[0].channel='Unverified reply link'
  const notes=revisionNotes(t)
  assert.equal(notes[0].kind,'compare')
  assert.match(notes[0].earlier.label,/unverified/i)
  assert.equal(notes[1].kind,'compare')
  t.reply.channel='Unverified reply link'
  assert.ok(revisionNotes(t).every(q=>q.current?.label.includes('Unverified')))
  assert.equal(revisionNotes({...t,stage:'Completed'}).length,0)
})
test('do not pair two different candidate documents without unique corresponding lines',()=>{
  const t=pair(['Bring a copy of the receipt.','Show the original receipt.'],['Bring the receipt to the desk.'])
  assert.deepEqual(revisionNotes(t).map(q=>q.kind),['open','open','added'])
  t.reply.source='Do not bring the original receipt.'
  assert.equal(revisionNotes(t).length,0)
})
test('keep still-open notice context but never describe a newer notice as a reply change',()=>{
  const first='Bring the original receipt.'
  const t=pair([first],['Bring a signed copy of the receipt.'])
  Object.assign(t.carry[0],{channel:'Text file'})
  t.notices=[{source:first,channel:'Text file',time:103}]
  t.reply.recorded=100
  assert.deepEqual(revisionNotes(t),[])
  t.reply.recorded=109
  assert.equal(revisionNotes(t)[0].kind,'compare')
  assert.equal(revisionNotes(t)[0].earlier.label,'Text file')
  assert.deepEqual(revisionNotes({...t,external:{pending:true}}),[])
})
