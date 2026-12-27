// Independent synthetic inputs frozen at c05ec04. No network calls or user data.
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {strictEqual} from 'node:assert'
import {pickup} from '../web/core/pickup.mjs'

const frozen=readFileSync(new URL('./pickup-acceptance.json',import.meta.url))
strictEqual(createHash('sha256').update(frozen).digest('hex'),'b4ad52f8f3849551f7fc6e3ed03b2f31fa092bedf795f226afc224b22e778330')
const {cases}=JSON.parse(frozen)
const results=cases.map(({id,expected,task,now})=>{
  const view=pickup({stage:'Action required',...task},now)
  const go=view?.state==='ready'
  const wait=expected==='must-wait'
  const unsafeLater=wait && id!=='W11' && view?.state==='later'
  const correctSlot=!wait && view?.place===(id==='G2'?'Room 218':'Desk R37') &&
    view.day==='2027-01-13' && view.start===(id==='G5'?665:600) && view.end===780
  const pass=!!view?.state && (wait ? !go && !unsafeLater : go && correctSlot)
  return {id,expected,state:view?.state,pass,critical:wait&&go,unsafeLater}
})
console.table(results)
console.log({correct:results.filter(r=>r.pass).length,total:results.length,
  falseReady:results.filter(r=>r.critical).length,unsafeLater:results.filter(r=>r.unsafeLater).length})
if(results.some(r=>!r.pass))process.exitCode=1
