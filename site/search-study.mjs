// Frozen public excerpts of the four approved fictional searches. No network or generated text.
export const study=[
  {
    "question": "May my sister stand in for me?",
    "lines": [
      "Hand in the completed form by 8 March 2031.",
      "You may send a nominee with written consent from the applicant.",
      "Bring an original ID for collection."
    ],
    "first": 2,
    "tokens": 75,
    "providerMs": 470,
    "requestMs": 476
  },
  {
    "question": "பணம் எப்போ திரும்ப வரும்?",
    "lines": [
      "Travel allowance applications are due on 11 April 2030.",
      "Keep the signed copy until processing ends.",
      "We expect to credit eligible expenses within ten working days of approval."
    ],
    "first": 3,
    "tokens": 76,
    "providerMs": 98,
    "requestMs": 104
  },
  {
    "question": "Why did the finance team send it back?",
    "lines": [
      "We could not process the submission because the manager's signature is missing.",
      "New submissions go to Accounts.",
      "Keep a copy for your records."
    ],
    "first": 1,
    "tokens": 70,
    "providerMs": 123,
    "requestMs": 129
  },
  {
    "question": "क्या फोन में फोटो दिखा सकता हूँ?",
    "lines": [
      "The library closes at 4 PM.",
      "Only the physical identity card is accepted. Digital images cannot be used.",
      "Your certificate request remains pending."
    ],
    "first": 2,
    "tokens": 69,
    "providerMs": 66,
    "requestMs": 72
  }
]
export function mountStudy(root,el,localMatches){
  const examples=[
    ['Collect for me','en','A nominee still needs written consent.'],
    ['Travel refund','ta','The ten working days start after approval. This is an estimate.'],
    ['Returned form','en','The missing signature belongs to the manager.'],
    ['Photo or card','hi','A digital image does not meet the stated requirement.'],
  ]
  const picker=root.querySelector('.study-options')
  const question=root.querySelector('.study-question')
  const document=root.querySelector('.study-lines')
  const note=root.querySelector('.study-detail')
  const step=root.querySelector('.study-step')
  const status=root.querySelector('.study-result')
  const buttons=examples.map(([title],i)=>{
    const b=el(picker,'button',title,{type:'button'})
    b.onclick=()=>select(i)
    return b
  })
  let current
  function select(i){
    current=i
    buttons.forEach((b,j)=>b.setAttribute('aria-pressed',String(i===j)))
    const row=study[i]
    question.textContent=row.question
    question.lang=examples[i][1]
    document.replaceChildren()
    row.lines.forEach(line=>el(document,'li',line))
    note.textContent='Which line would you check?'
    step.textContent='Reveal the recorded match'
    step.setAttribute('aria-expanded','false')
    status.textContent=''
  }
  step.onclick=()=>{
    if(step.getAttribute('aria-expanded')==='true'){select(current);return}
    const row=study[current]
    const line=document.children[row.first-1]
    line.classList.add('matched')
    note.textContent='Reading note · '+examples[current][2]
    step.setAttribute('aria-expanded','true')
    step.textContent='Hide the match'
    const [local]=localMatches(row.lines,row.question)
    status.replaceChildren()
    el(status,'div','Token Factory · Line '+row.first+' of 3 · '+row.providerMs+' ms in the pilot')
    el(status,'div','Local search · '+(local===undefined?'No clear word match':'Line '+(local+1)+' of 3'))
  }
  select(1)
}
