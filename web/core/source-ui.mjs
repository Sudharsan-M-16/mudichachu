import {actionButton,el} from './model.mjs'
import {books,matches} from './source-find.mjs'

async function digest(text){
  const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text))
  return Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('')
}

function original(parent,book,indices,byMeaning=false){
  const section=el(parent,'section','',{className:'mc-citation','aria-label':book.label})
  el(section,'strong',book.label)
  if(book.label.includes('Earlier'))el(section,'small','This may have changed. Compare the latest instructions.')
  if(book.label.includes('Unverified'))el(section,'small','Check the sender independently before relying on this.')
  const quote=el(section,'blockquote','',{dir:'auto'})
  book.lines.forEach((text,i)=>{
    const hit=indices.includes(i)
    const row=el(quote,hit?'mark':'span','',{dir:'auto'})
    if(hit)el(row,'small',(byMeaning?'Possible match':'Match')+' · Line '+(i+1))
    el(row,'span',text)
  })
  // Keep spacing and blank lines available for literal comparison.
  if(book.lines.join('\n')!==book.text){
    const raw=el(section,'details')
    el(raw,'summary','Show original spacing')
    el(raw,'p',book.text,{dir:'auto'})
  }
}

export function sourcePanel(parent,task,{ask,command}){
  const library=books(task)
  if(!library.length)return
  const panel=el(parent,'details','',{className:'mc-find mc-disclosure'})
  el(panel,'summary','Find a line in my paperwork')
  const intro=el(panel,'small','Search this task’s reviewed replies and notices here on your device. Check nearby lines for conditions.')
  if(task.ticket?.pending||task.external)intro.append(' A new reply still needs review.')
  const query=el(el(panel,'label','Question or phrase'),'input','',{
    maxlength:240,autocomplete:'off',dir:'auto',placeholder:'e.g. Original ID venuma?',type:'search'
  })
  const find=actionButton(panel,'Find wording',run)
  const status=el(panel,'p','',{role:'status'})
  const result=el(panel,'div')
  let revision=0
  const reset=()=>{
    revision++
    status.textContent=''
    result.replaceChildren()
    find.disabled=!query.value.trim()
  }
  reset()
  query.oninput=reset
  query.onkeydown=e=>{
    if(e.key==='Enter'&&!e.isComposing){
      e.preventDefault()
      if(!find.disabled)run()
    }
  }
  panel.ontoggle=()=>{if(!panel.open){query.value='';reset()}}
  function run(){
    reset()
    const text=query.value.trim()
    if(!text)return
    const hits=library.map(book=>({book,indices:matches(book.lines,text)}))
    const matched=hits.filter(row=>row.indices.length)
    status.textContent=matched.length?
      'Related wording in '+matched.length+' of '+hits.length+' sources. Check what applies.':
      'No clear word match. Try a shorter phrase or check the full source.'
    if(ask)actionButton(result,'Edit as an office question',()=>ask(text),'light')
    if(command)optional(result,text,hits)
    for(const {book,indices} of matched)original(result,book,indices)
    if(hits.length>matched.length){
      const more=el(result,'details')
      el(more,'summary',matched.length?'Check the other sources':'Read the originals')
      for(const {book,indices} of hits)if(!indices.length)original(more,book,[])
    }
  }
  function optional(parent,text,hits){
    const offered=hits.filter(({book:b})=>b.part!==null&&b.lines.length>=2&&b.lines.length<=12)
    if(!offered.length)return
    const more=el(parent,'details')
    el(more,'summary','Compare by meaning with Sarvam')
    el(more,'small','Experimental · Choose one source. Preview what would leave the device. No other tasks or drafts are included.')
    const source=el(el(more,'label','Source to compare'),'select')
    offered.forEach(({book},i)=>el(source,'option',book.label,{value:String(i)}))
    const preview=actionButton(more,'Preview sharing',review,'light')
    const output=el(more,'div','',{'aria-live':'polite'})
    const clear=()=>{revision++;output.replaceChildren();preview.disabled=false}
    source.onchange=clear
    more.ontoggle=()=>{if(!more.open)clear()}
    async function review(){
      clear()
      const stamp=revision
      const {book}=offered[Number(source.value)]
      const fresh=()=>stamp===revision&&panel.isConnected&&panel.open&&more.open&&text===query.value.trim()
      preview.disabled=true
      el(output,'small','Checking the saved original with your desk…')
      try{
        // The task command reserves non-negative positions for notices.
        const part=book.part===-1?null:book.part
        const params={part,text,digest:await digest(book.text)}
        if(!fresh())return
        const proof=await command('find_preview',params)
        if(!fresh())return
        if(proof.question!==text||JSON.stringify(proof.lines)!==JSON.stringify(book.lines)||!proof.preview)throw Error()
        output.replaceChildren()
        el(output,'strong','One question and these lines')
        el(output,'p',text,{dir:'auto'})
        el(output,'blockquote',proof.lines.join('\n'),{dir:'auto'})
        el(output,'small','Sarvam Token Factory compares the wording using EmbeddingGemma 2. This uses one request. Remove personal details before proceeding.')
        const consent=el(output,'label','',{className:'mc-search-consent'})
        const allow=el(consent,'input','',{type:'checkbox'})
        el(consent,'span','I have permission to share this question and all these lines with Sarvam.')
        const submit=actionButton(output,'Share once and compare',async()=>{
          if(!fresh()||submit.disabled||!allow.checked)return
          submit.disabled=allow.disabled=true
          output.replaceChildren()
          el(output,'small','Comparing the lines…')
          try{
            const {line}=await command('find_source',{...params,ai:true,preview:proof.preview})
            if(!fresh())return
            output.replaceChildren()
            if(!Number.isInteger(line)||line<0||line>=book.lines.length){
              el(output,'p','No unique match. Check the original or ask the office.')
            }else{
              el(output,'p','Sarvam · Read the highlighted line in context. Similarity does not confirm an answer.')
              original(output,book,[line],true)
            }
          }catch{failed('Comparison unavailable. The request may have counted.')}
        })
        submit.disabled=true
        allow.onchange=()=>{submit.disabled=!allow.checked}
        actionButton(output,'Cancel sharing',()=>{clear();preview.focus()},'light')
        allow.focus()
      }catch{failed('Cannot prepare this source for sharing.')}
      function failed(message){
        if(!fresh())return
        output.replaceChildren()
        el(output,'p',message+' Keep using the local results or refresh My Desk.')
      }
    }
  }
}
