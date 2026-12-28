import {el,actionButton} from './model.mjs'
import {handover,requirements,reviewState} from './recheck.mjs'
import {handout} from './staff-check.mjs'
import {pickupDay} from './pickup.mjs'

const hints={
  absent:'No matching label. Check the form yourself.',
  multiple:'Several matching lines. Check which applies.',
  blank:'This field looks empty or unfinished.',
  possible:'There’s text in this field. Check it against the original.',
  same:'Matches the approved request amount.',
  different:'Differs from the approved request amount.',
  unclear:'Check the currency and number format.',
}

function compareSources(box,view){
  const sources=el(box,'details')
  el(sources,'summary','Read the full instructions')
  for(const source of view.sources){
    el(sources,'small',source.channel)
    el(sources,'blockquote',source.text,{dir:'auto'})
    if(view.hold)continue
    for(const [lang,name] of [['ta','தமிழ்'],['hi','हिन्दी']]){
      const {guide}=handout(source.text,lang)
      if(!guide)continue
      const panel=el(sources,'details')
      el(panel,'summary',name+' · Compare with the original')
      el(panel,'p',guide,{lang})
    }
  }
}

// The worksheet is deliberately ephemeral. Its values never enter desk commands, storage or prompts.
export function returnPanel(parent,t,ask){
  const view=requirements(t)
  if(!view)return
  const panel=el(parent,'details','',{className:'mc-disclosure mc-recheck'})
  el(panel,'summary',view.returned?'What came back? Check the form':'Check my paperwork')
  const body=el(panel,'div')
  panel.ontoggle=()=>{
    body.replaceChildren()
    if(!panel.open)return
    if(view.reason)el(body,'blockquote',view.reason,{dir:'auto'})
    if(view.hold)el(body,'p',view.hold,{className:'mc-gap'})
    compareSources(body,view)
    const next=el(body,'div','',{className:'mc-recheck-next',role:'status'})
    const fields=[]
    const answers={}
    let input,amountLabel,expected=null
    if(view.items.length&&!view.hold){
      el(body,'small','A private check before you reply. Closing or updating the task clears this sheet. It won’t change your checklist.')
      const compare=el(body,'details')
      el(compare,'summary','Compare redacted form lines')
      el(compare,'small','Use field labels and sample values only. Leave names, real IDs and signatures out. Checks run on this device.')
      input=el(el(compare,'label','Form lines'),'textarea','',{rows:3,maxlength:2000,autocomplete:'off',
        spellcheck:'false',dir:'auto',placeholder:'Receipt number: ____\nSignature: unsigned'})
      const amounts=t.facts?.filter(f=>f.role==='amount'&&Number.isSafeInteger(f.value))||[]
      if(amounts.length===1&&t.body&&t.category==='finance'){
        expected=amounts[0].value
        el(compare,'small','From your approved request · '+amounts[0].line,{dir:'auto'})
      }
      if(view.items.some(r=>r.key==='receipt')){
        actionButton(compare,'Try an incomplete claim',()=>{
          if(input.value&&!confirm('Replace these lines with the example?'))return
          input.value='Claim amount: ₹2,540\nReceipt number: ____\nSignature: unsigned'
          input.oninput()
          input.focus()
        },'light')
      }
      actionButton(compare,'Clear form lines',()=>{input.value='';input.oninput();input.focus()},'light')
      amountLabel=el(body,'p')
      for(const [i,row] of view.items.entries()){
        const line=el(body,'div','',{className:'mc-form-row'})
        el(line,'small',row.channel)
        el(line,'blockquote',row.line,{dir:'auto'})
        const hint=el(line,'p')
        const select=el(el(line,'label',row.label),'select')
        el(select,'option','Still to check',{value:''})
        el(select,'option','I checked it myself',{value:'checked'})
        if(row.conditional)el(select,'option','Doesn’t apply to me',{value:'outside'})
        select.onchange=()=>{answers[i]=select.value;update()}
        fields.push({hint,select})
      }
      input.oninput=()=>{
        fields.forEach(({select},i)=>{select.value='';delete answers[i]})
        update()
      }
      el(body,'small','You decide what you have. Text can’t verify a signature, original receipt, payment or delivery.')
    }
    const recovery=el(body,'div')
    function hint(node,key,state,show){
      node.hidden=!show
      node.className=['absent','possible','same'].includes(state)?'':'mc-gap'
      node.textContent=show?key+hints[state]:''
    }
    function update(){
      const text=input?.value.trim()||''
      const result=reviewState(view,answers,text,expected)
      next.textContent=result.title
      fields.forEach(({hint:node},i)=>hint(node,'',result.fields[i],!!text))
      if(amountLabel)hint(amountLabel,'Claim amount · ',result.amount,!!text&&(expected!==null||result.amount!=='absent'))
      recovery.replaceChildren()
      if(result.question){
        el(recovery,'p',result.question)
        if(ask)actionButton(recovery,'Edit question for the office',()=>ask(result.question),'light')
      }else el(recovery,'p','Review your response and follow the office instructions. Nothing was sent.')
    }
    update()
  }
}

export function shiftPanel(parent,open,exportView){
  const box=el(parent,'details','',{className:'mc-shift',hidden:true})
  const title=el(box,'summary')
  const list=el(box,'div')
  let tickets=[]
  box.ontoggle=draw
  function draw(){
    list.replaceChildren()
    if(!box.open||!tickets.length)return
    const today=pickupDay()
    const queue=handover(tickets,today)
    const count=queue.filter(r=>r.who==='Office').length
    const overdue=queue.filter(r=>r.promise&&r.promise<today).length
    el(list,'p',count+' for the office · '+queue.length+' in this view. '+
      (overdue?overdue+' past the promised reply date. ':'')+'Dates use India time. Refresh the inbox for changes.')
    const byId=new Map(tickets.map(t=>[t.id,t]))
    exportView?.(list,queue.map(item=>byId.get(item.id)))
    for(const item of queue){
      const t=byId.get(item.id)
      const row=el(list,'div','',{className:'mc-shift-row'})
      const copy=el(row,'div')
      el(copy,'small',item.who+' · '+item.when+(item.deadline&&!item.when.includes(item.deadline)?' · '+item.deadline:''))
      el(copy,'strong',item.next)
      el(copy,'span',t.subject+' · '+t.student,{dir:'auto'})
      if(item.evidence)el(copy,'blockquote',item.evidence,{dir:'auto'})
      actionButton(row,'Open request',()=>{box.open=false;open(t,true)},'light')
        .setAttribute('aria-label','Open request · '+t.subject+' · '+t.student)
    }
  }
  return visible=>{
    tickets=visible
    title.textContent='Shift handover ('+visible.length+')'
    box.hidden=!visible.length
    draw()
  }
}
