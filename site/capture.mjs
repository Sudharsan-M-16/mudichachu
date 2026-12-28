// The note and on-device voice tools can work while the rest of the desk
// loads. Mount once, so the desk never resets a recording or a correction.
import {mountVoice} from './voice.mjs'
import {firstDraft,hasTomorrow} from './core/first-draft.mjs'
const $=id=>document.getElementById(id)
export const voice=mountVoice($('voiceNote'),$('capture'))
$('voiceNote').inert=false

// Mirror the level of a local recording. No waveform data is stored.
const waves=document.querySelectorAll('#voiceNote .wave')
for(const [side,wave] of waves.entries()){
 for(let i=0;i<52;i++){
   const bar=document.createElementNS('http://www.w3.org/2000/svg','line')
   const x=5+i*6
   const energy=(i+1)/52
   const half=1+energy*(7+34*Math.sin(i*.19+side)**4)*(.58+.48*Math.sin(i*1.69+side)**2)
   bar.setAttribute('x1',x)
   bar.setAttribute('x2',x)
   bar.setAttribute('y1',55-half)
   bar.setAttribute('y2',55+half)
   bar.setAttribute('opacity',.15+.8*energy)
   wave.append(bar)
 }
}
$('voiceNote').addEventListener('mic-level',({detail})=>{
 for(const wave of waves)wave.style.transform='scaleY('+Math.min(1.55,1+detail*8)+')'
})

// Offer the same local wording while the rest of the desk is in flight.
// No storage or queued actions. Only the normal editor can create a task.
const note=$('capture'),preview=$('quickDraft'),early=$('earlyDraft')
const edit=$('earlyEdit'),copy=preview.querySelector('blockquote')
const examples=$('noteExamples')
const choices=[...examples.querySelectorAll('button[data-note]')]
for(const choice of choices){
  choice.onclick=()=>{
    const untouched=choices.some(button=>button.dataset.note===note.value)
    if(note.value.trim()&&!untouched&&!confirm('Replace your note with this example?'))return
    note.value=choice.dataset.note
    note.dispatchEvent(new Event('input',{bubbles:true}))
    note.focus()
  }
}
examples.inert=false
let original
function refresh(){
  if(preview.open&&original!==note.value)preview.close()
  early.hidden=firstDraft(note.value).kind==='manual'
}
note.addEventListener('input',refresh)
refresh()
early.onclick=()=>{
  const draft=firstDraft(note.value)
  if(draft.kind==='manual')return
  original=note.value
  copy.textContent=draft.body
  $('earlyDate').hidden=!hasTomorrow(draft.body)
  preview.showModal()
}
preview.onclose=()=>{
  original=undefined
  copy.textContent=''
  if(!early.isConnected&&document.activeElement===document.body)note.focus()
}
export function editorReady(){
  note.removeEventListener('input',refresh)
  if(!preview.open)return
  preview.querySelector('p[role=status]').textContent='Editor ready. Nothing saved.'
  edit.hidden=false
  edit.onclick=()=>{
    const matches=original===note.value
    preview.close()
    if(matches)$('taskDraft').click()
    else note.focus()
  }
}
