import {test} from 'node:test'
import assert from 'node:assert/strict'
import {compose, destination} from '../web/core/handoff.mjs'

const subject="உதவி & कर्मचारी? + #01"
const body="Please bring 2 copies.\n\nதயவுசெய்து உறுதி செய்யவும்.\nकृपया बताइए।\n%0A&to=elsewhere@example.org"
const draft={approved:true,subject,body,copy:'Subject: '+subject+'\n\n'+body}
const email='Desk.Test+student@example.org'
test('single recipient, literal punctuation and blank lines survive a draft round trip',()=>{
  const gmail=new URL(compose('gmail',draft,email))
  assert.deepEqual([...gmail.searchParams.keys()],['view','fs','to','su','body'])
  assert.equal(gmail.searchParams.get('to'),email)
  assert.equal(gmail.searchParams.get('su'),subject)
  assert.equal(gmail.searchParams.get('body'),body)
  const mail=new URL(compose('mail',draft,email))
  assert.equal(decodeURIComponent(mail.pathname),email)
  assert.equal(mail.searchParams.get('subject'),subject)
  assert.equal(mail.searchParams.get('body'),body.replaceAll('\n','\r\n'))
  assert.match(mail.href,/%0D%0A%0D%0A/)
  assert.match(mail.href,/Test%2Bstudent@/)
  const wa=new URL(compose('whatsapp',draft,'+1 202-555-0179'))
  assert.equal(wa.pathname,'/12025550179')
  assert.equal(wa.searchParams.get('text'),draft.copy)
  assert.equal(wa.searchParams.size,1)
})
test('blank destinations leave the recipient picker to the selected app',()=>{
  assert.equal(new URL(compose('gmail',draft,'')).searchParams.has('to'),false)
  assert.ok(compose('mail',draft,'').startsWith('mailto:?subject='))
  assert.ok(compose('whatsapp',draft,'').startsWith('https://wa.me/?text='))
})
test('ambiguous addresses and injected headers never launch a draft',()=>{
  for(const raw of ['a@b.co,b@c.in','x@a.org?bcc=user','x@a.org\r\nCc:b@c.com','x%0A@example.org',
    'x@.com','x@@b.org','#test@example.org','a..b@example.org','x@-a.com','a b@c.in','a@b.org\n','a@b.org&cc=z','\u202etest@example.org']){
    assert.throws(()=>compose('mail',draft,raw))
    assert.throws(()=>compose('gmail',draft,raw))
  }
  for(const raw of ['+01 2025550179','2025550179','+1','+1+20','+1 20?25550179','+1 20/25550179','+1234567890123456','+1 800 CALLNOW','+1 202-555-0179\n'])
    assert.throws(()=>destination('whatsapp',raw))
  assert.throws(()=>compose('sms',draft,''))
})
test('an approval cannot be reused for a changed subject, body or copy',()=>{
  for(const change of [{approved:false},{copy:''},{body:'replacement'},{subject:'replacement'},
    {subject:'a\nCc: somebody',copy:'Subject: a\nCc: somebody\n\n'+body}]){
    for(const channel of ['gmail','mail','whatsapp'])
      assert.throws(()=>compose(channel,{...draft,...change},''))
  }
})
