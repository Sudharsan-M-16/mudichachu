// Evaluate the browser's deployed comparison and source lookup functions.
import {readFileSync} from 'node:fs'
import {validCaption} from '../web/core/changes.mjs'
import {matches} from '../web/core/source-find.mjs'

const {move, captions, lines, lookup}=JSON.parse(readFileSync(0,'utf8'))
process.stdout.write(JSON.stringify({
  captions: captions.map(([line])=>validCaption(move,line)),
  lookup: lookup.map(([question])=>(matches(lines,question)[0]??-1)+1)
}))
