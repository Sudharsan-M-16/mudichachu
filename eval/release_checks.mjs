// Paired with release_checks.py. Cases start at one, line zero means abstain.
import {readFileSync} from 'node:fs'
import {roleOf} from '../web/core/thread.mjs'
import {matches} from '../web/core/source-find.mjs'

const {roles,search,passages}=JSON.parse(readFileSync(0,'utf8'))

function score(rows,classify){
  const missed=[]
  rows.forEach(([input,expected],index)=>{
    const actual=classify(input)
    if(actual!==expected)missed.push({case:index+1,expected,actual})
  })
  return {total:rows.length,missed}
}

console.log(JSON.stringify({
  roles:score(roles,roleOf),
  lookup:score(search,q=>(matches(passages,q)[0]??-1)+1),
}))
