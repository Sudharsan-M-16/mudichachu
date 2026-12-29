// The note and on-device voice tools can work while the rest of the desk
// loads. Mount once, so the desk never resets a recording or a correction.
import {mountVoice} from './voice.mjs'
import {firstDraft,relativeDatePhrase} from './core/first-draft.mjs'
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
const notes={
  pickup:choices.map(button=>button.dataset.note),
  follow:[
    'நான் 12 டிசம்பர் 2026 அன்று போனஃபைடு சான்றிதழ் கேட்டேன். இன்டர்ன்ஷிப் விண்ணப்பக் கடைசி தேதி 15 ஜனவரி 2027. இன்னும் பதில் வரவில்லை.',
    'Naan 12 December 2026 bonafide certificate ketten. Internship application deadline 15 January 2027. Innum reply varala.',
    'मैंने १२ दिसंबर २०२६ को बोनाफाइड प्रमाणपत्र के लिए आवेदन किया था। इंटर्नशिप के आवेदन की अंतिम तारीख १५ जनवरी २०२७ है। अभी तक जवाब नहीं आया।',
  ],
  copies:[
    'எனக்கு போனஃபைடு சான்றிதழின் ௨ பிரதிகள் வேண்டும்.',
    'Enakku bonafide certificate 2 copies venum.',
    'मुझे बोनाफाइड प्रमाणपत्र की २ प्रतियाँ चाहिए।',
  ],
}
for(const [index,choice] of choices.entries()){
  choice.onclick=()=>{
    const untouched=Object.values(notes).some(group=>group.includes(note.value))
    if(note.value.trim()&&!untouched&&!confirm('Replace your note with this example?'))return
    note.value=notes[$('exampleType').value][index]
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
  const phrase=relativeDatePhrase(draft.body)
  $('earlyDate').hidden=!phrase
  if(phrase)$('earlyDate').textContent='Choose an exact date for “'+phrase+'” when you edit.'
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
