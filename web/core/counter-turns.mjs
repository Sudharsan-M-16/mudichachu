// Fixed practice questions. No new office decisions, instructions, or speech recognition.
import {localizedFacts} from './next.mjs'
import {el,actionButton} from './model.mjs'
import {readOnDevice,cancelReading} from './spoken.mjs'

const exchanges={
  request_date:[
    ['When did you make your request?','நீங்கள் எப்போது கோரிக்கை வைத்தீர்கள்?','आपने अनुरोध कब किया था?'],
    ['This is the date I made my request.','நான் கோரிக்கை வைத்த தேதி இதுதான்.','मैंने इस तारीख़ को अनुरोध किया था।'],
  ],
  amount:[
    ['How much did you claim?','எவ்வளவு தொகை திரும்பக் கேட்டீர்கள்?','आपने कितनी राशि का दावा किया था?'],
    ['This is the amount I claimed.','நான் திரும்பக் கேட்ட தொகை இதுதான்.','मैंने इस राशि का दावा किया था।'],
  ],
  documents:[
    ['What would you like to check?','எதைப் பற்றி உறுதிப்படுத்த விரும்புகிறீர்கள்?','आप किस बात की पुष्टि करना चाहते हैं?'],
    ['Do I need the original, or is a copy enough?','அசல் ஆவணம் வேண்டுமா, நகல் போதுமா?','क्या मूल दस्तावेज़ ज़रूरी है या कॉपी से काम चलेगा?'],
  ],
  written:[
    ['How can I help you?','உங்களுக்கு எப்படி உதவலாம்?','मैं आपकी कैसे मदद करूँ?'],
    ['Could you write down the next step for me?','அடுத்து நான் என்ன செய்ய வேண்டும் என்று எழுதித் தர முடியுமா?','क्या आप मेरे लिए अगला कदम लिख सकते हैं?'],
  ],
}

export function counterTurns(task,lang){
  if(!['ta','hi'].includes(lang))return []
  const version=lang==='ta'?1:2
  const line=words=>({en:words[0],translation:words[version]})
  const pair=(key,value='')=>{
    const [a,b]=exchanges[key]
    return {key,value,office:line(a),requester:line(b)}
  }
  const turns=[]
  if(task.body&&!task.external&&!task.ticket?.pending&&!task.carry?.some(row=>row.conflict)){
    const role=task.category==='finance'?'amount':'request_date'
    const exact=task.facts?.filter(f=>f.role===role)||[]
    if(exact.length===1){
      const [fact]=localizedFacts(exact,lang)
      if(fact)turns.push(pair(role,fact.value))
    }
  }
  return [...turns,pair('documents'),pair('written')]
}

export function practice(parent,task,lang){
  const turns=counterTurns(task,lang)
  if(!turns.length)return
  const panel=el(parent,'details','',{className:'mc-practice'})
  el(panel,'summary','Practise at the counter')
  el(panel,'small','Fictional exchange. Say your answer aloud or silently, then compare. No microphone, recording or message.')
  const card=el(panel,'div','',{tabindex:'-1'})
  let index=0
  const phrase=(area,text,voice)=>{
    el(area,'p',text.translation,{lang})
    el(area,'span',text.en,{lang:'en'})
    readOnDevice(area,text.translation,lang,voice)
  }
  const display=(focus=false)=>{
    cancelReading()
    const turn=turns[index]
    card.replaceChildren()
    el(card,'small','Office · Practice '+(index+1)+' of '+turns.length)
    phrase(card,turn.office,'Listen to the question')
    const answer=el(card,'div','',{tabindex:'-1',hidden:true})
    const reveal=actionButton(card,'Reveal a reply',()=>{
      cancelReading()
      reveal.hidden=true
      answer.hidden=false
      answer.focus()
    },'primary')
    el(answer,'small','You · One way to reply')
    phrase(answer,turn.requester,'Listen to the reply')
    if(turn.value){
      const value=el(answer,'div')
      el(value,'b',turn.value)
      el(value,'small','Check your approved copy. Point to the value if you choose. Only the phrase is read aloud.')
    }
    actionButton(answer,'Try again',()=>display(true))
    const more=index+1<turns.length
    actionButton(card,more?'Next question':'Start over',()=>{
      index=more?index+1:0
      display(true)
    })
    if(focus)card.focus()
  }
  panel.ontoggle=()=>{
    if(panel.open){index=0;display()}
    else{cancelReading();card.replaceChildren()}
  }
}
