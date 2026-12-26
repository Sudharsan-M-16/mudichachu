// Synthetic, pre-labelled pickup decisions. No network, model, human or speech inference.
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {strictEqual} from 'node:assert'
import {roleOf} from '../web/core/thread.mjs'
import {pickup} from '../web/core/pickup.mjs'

const bytes=readFileSync(new URL('./pickup-cases.json',import.meta.url))
strictEqual(createHash('sha256').update(bytes).digest('hex'),'62c104eebd38b641aad14f0345269ffc7f3fe3f024d05900cb93d74badc414b7')
const now=Date.parse('2033-08-18T11:00:00+05:30')
const results=JSON.parse(bytes).map(([id,source,expected])=>{
  const quotes=source.split('\n')
  const t={stage:'Action required',reply:{source,quotes,roles:quotes.map(roleOf)},
    checked:quotes.map(()=>false),packing:{time:now/1000,person:'self',current:true,packed:quotes.map((_,i)=>i)}}
  const mention=/\bcollect(?:ion)?\b/i.test(source)
  const {state}=pickup(t,now)
  return {id,expected,mention,assessed:state==='ready',state}
})
console.table(results)
for(const method of ['mention','assessed']){
  const wrong=results.filter(r=>r[method]!==r.expected)
  console.log(method,{correct:results.length-wrong.length,total:results.length,
    falseReady:wrong.filter(r=>!r.expected).length,missed:wrong.filter(r=>r.expected).length})
}
if(results.some(r=>r.assessed!==r.expected))process.exitCode=1
