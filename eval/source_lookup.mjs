// Synthetic development questions, scored on the first line suggested for inspection.
// Locally run with --baseline before changing the matcher. No service operations.
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
const bytes=readFileSync(new URL('./source-cases.json',import.meta.url))
assert.equal(createHash('sha256').update(bytes).digest('hex'),'c71c36af67c168adba11dab31b54d78592a5e870fd8110db5b8726acfea877b6')
const {documents,development}=JSON.parse(bytes)
const stop=new Set('a are an do does did i can is the have was it of in your for to should they what my if this'.split(' '))
const terms=s=>new Set((s.normalize('NFKC').toLowerCase().match(/[\p{L}\p{M}\p{N}]+/gu)||[]).filter(t=>!stop.has(t)))
function overlap(lines,query){
  const tokens=terms(query)
  return lines.map((s,i)=>({i,score:[...terms(s)].filter(t=>tokens.has(t)).length}))
    .filter(r=>r.score).sort((a,b)=>b.score-a.score).map(r=>r.i)
}
function measure(score){
  let found=0,wrong=0,empty=0,offTopic=0
  for(const [id,q,want] of development){
    const lines=documents[id]
    const ranking=score(lines,q)
    assert.equal(new Set(ranking).size,ranking.length)
    assert.ok(ranking.every(i=>Number.isInteger(i)&&i>=0&&i<lines.length))
    const got=(ranking[0]??-1)+1
    if(got===want){if(want)found++;else empty++}
    else{
      if(!want)offTopic++
      else wrong++
      console.log('Miss',id,q,want,got)
    }
  }
  const report={found,wrong,empty,offTopic,correct:found+empty,total:development.length}
  console.log(report)
  return report
}
const basic=measure(overlap)
if(!process.argv.includes('--baseline')){
  const {matches}=await import('../web/core/source-find.mjs')
  const candidate=measure(matches)
  assert.ok(candidate.found>basic.found&&candidate.offTopic<=basic.offTopic)
}
if(!process.argv.includes('--baseline')){
  const {matches}=await import('../web/core/source-find.mjs')
  const {study}=await import('../site/search-study.mjs')
  const paraphrases=readFileSync(new URL('./source-transfer.json',import.meta.url))
  assert.equal(createHash('sha256').update(paraphrases).digest('hex'),'ccf412869014afbf79c94aa9b7eed3264635a62f177a82388af44728291a7481')
  const {sets}=JSON.parse(paraphrases)
  assert.equal(sets.length,study.length)
  let seen=0,live=0
  for(const [i,row] of sets.entries()){
    const recorded=study[i]
    assert.deepEqual(recorded.lines,row.lines)
    assert.equal(recorded.question,row.question)
    seen+=Number(matches(row.lines,row.question)[0]===row.expected-1)
    live+=Number(recorded.first===row.expected)
  }
  console.log('Four frozen questions · current local and recorded pilot',{seen,live,total:sets.length})
  assert.equal(seen,sets.length)
  assert.equal(live,4)
  assert.equal(study.reduce((v,r)=>v+r.tokens,0),290)
}
