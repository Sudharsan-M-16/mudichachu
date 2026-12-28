// Private, operator-granted pilot. The browser sees a reviewed context, local socket
// and short audio buffers. All provider signing and protocol handling stay on the server.
import {actionButton,el} from './core/model.mjs'

const endpoint='/api/desk/conversation'
const labels={user_name:'Name',request_type:'Request',request_status:'Status',
  missing_documents:'Documents',next_action:'Next step',conversation_summary:'Source details',call_summary:'Outcome'}

// This tab only. No names, transcript text, provider identifiers or analytics requests.
function showReceipt(parent,record){
  const box=el(parent,'details','',{className:'voice-receipt'})
  el(box,'summary','Session details')
  el(box,'p',record.reason+' · '+record.elapsed+' ms')
  el(box,'p',[
    record.connected==null?'Connection unconfirmed':'Connected in '+record.connected+' ms',
    record.audio==null?'No audio received':'First audio in '+record.audio+' ms',
  ].join(' · '))
  el(box,'p','Microphone sent · '+(record.bytes/32000).toFixed(2)+' s')
  el(box,'p','Transcripts · '+record.user+' student · '+record.bot+' assistant')
  el(box,'p','Interruptions · '+record.interrupts)
  el(box,'small','Measured from connection start in this tab. Confirm audible playback and credit use separately.')
}

export function conversation(state,selection){
  return (parent,{signal,active,fresh,review,lock})=>{
    const panel=el(parent,'details','',{className:'voice-pilot'})
    el(panel,'summary','Talk to Mudichachu Live')
    const status=el(panel,'p','',{role:'status'})
    const area=el(panel,'div')
    let spent=false,attempt=0,stop
    const visible=()=>panel.open&&active()&&!signal.aborted
    signal.addEventListener('abort',()=>{attempt++;stop?.()},{once:true})
    panel.ontoggle=async()=>{
      const id=++attempt
      if(!panel.open){
        stop?.()
        if(!spent)area.replaceChildren()
        return
      }
      if(spent)return
      status.textContent='Checking the latest saved version…'
      try{
        const res=await fetch(endpoint,{method:'POST',redirect:'error',
          headers:{'Content-Type':'application/json','X-Nonce':state.nonce},
          body:JSON.stringify(selection),signal:AbortSignal.any([signal,AbortSignal.timeout(6000)])})
        if(!res.ok)throw Error()
        const data=await res.json()
        const {BrowserAudioInterface}=await import('/api/desk/conversation/sdk.js')
        if(!visible()||id!==attempt)return
        prepare(data,BrowserAudioInterface,id)
      }catch{
        if(id===attempt&&visible())status.textContent='Voice is unavailable for this version. Refresh My Desk or type a question.'
      }
    }
    function prepare({review:stamp,variables},BrowserAudioInterface,id){
      area.replaceChildren()
      status.textContent='Review what Sarvam will receive'
      const context=el(area,'div','',{className:'voice-details'})
      for(const [key,title] of Object.entries(labels)){
        el(context,'small',title)
        el(context,'p',variables[key])
      }
      el(area,'p','Speak in Tamil, English or both. One session uses promotional credit. Up to 35 seconds of microphone audio. Stop at any time.')
      const row=el(area,'label','',{className:'bag-line'})
      const consent=el(row,'input','',{type:'checkbox'})
      el(row,'span','I reviewed this fictional task. Everyone here agrees to share the details above and microphone audio with Sarvam.')
      const start=actionButton(area,'Start voice conversation',begin,'primary')
      start.disabled=true
      consent.onchange=()=>{start.disabled=!consent.checked}
      async function begin(){
        if(spent||!consent.checked||id!==attempt||!visible()||!lock(true))return
        start.disabled=consent.disabled=true
        context.hidden=true
        const session=el(area,'div')
        el(session,'strong','Voice advice can be wrong. Check the saved reply before acting.')
        const finish=actionButton(session,'End conversation',()=>end('Conversation ended.','Stopped by you'),'primary')
        const chat=el(session,'div','',{role:'log','aria-label':'Voice conversation',className:'voice-transcript'})
        let socket,mic,ready=false,ended=false,question='',bytes=0
        let started
        const record={user:0,bot:0,interrupts:0}
        const elapsed=()=>Math.round(performance.now()-started)
        // Adapt the pinned interface to local CSP and a single permission attempt.
        class Audio extends BrowserAudioInterface{
          async loadWorklet(ctx){
            await ctx.audioWorklet.addModule(endpoint+'/capture.js',{credentials:'same-origin'})
          }
          async getMicStreamWithFallback(){
            if(ended)throw Error()
            const stream=await navigator.mediaDevices.getUserMedia({audio:{
              channelCount:1,sampleRate:16000,echoCancellation:true,noiseSuppression:true,autoGainControl:true}})
            if(ended||!visible()){
              stream.getTracks().forEach(t=>t.stop())
              throw Error()
            }
            return stream
          }
        }
        const fail=()=>end('Voice stopped. No automatic retry. Type a question to continue.')
        let timer=setTimeout(fail,15000)
        function end(message,reason='Stopped early'){
          if(ended)return
          ended=true
          record.reason=reason
          record.bytes=bytes
          record.elapsed=elapsed()
          clearTimeout(timer)
          stop=null
          ready=false
          mic?.interrupt()
          mic?.stop().catch(()=>{})
          if(socket&&socket.readyState!==WebSocket.CLOSED){
            // Do not race a fresh task read against a still-closing server session.
            status.textContent='Microphone off. Closing the session…'
            finish.disabled=true
            const deadline=setTimeout(()=>socket.close(),5200)
            socket.onclose=()=>{clearTimeout(deadline);release(message)}
            if(socket.readyState===WebSocket.OPEN)socket.send('stop')
            else socket.close()
            return
          }
          release(message)
        }
        function release(message){
          lock(false)
          if(!active())return
          finish.remove()
          status.textContent=message
          if(!spent){
            session.remove()
            context.hidden=false
            consent.checked=false
            consent.disabled=false
            start.hidden=row.hidden=false
            return
          }
          showReceipt(session,record)
          if(question){
            const verify=actionButton(session,'Check my question against this task',async()=>{
              verify.disabled=true
              try{
                if(visible()&&await fresh()&&visible()){
                  panel.open=false
                  review(question)
                  return
                }
              }catch{}
              status.textContent='Refresh My Desk before checking your question.'
            },'primary')
            if(visible())verify.focus()
          }
        }
        stop=()=>end('Conversation ended.')
        finish.focus()
        start.hidden=row.hidden=true
        status.textContent='Waiting for the microphone. Audio stays here until the session opens.'
        try{
          if(!await fresh()||!visible()||ended)throw Error()
          mic=new Audio(16000)
          await mic.start(async audio=>{
            if(!ready||ended)return
            if(!visible()||socket.readyState!==WebSocket.OPEN||socket.bufferedAmount>32000)return fail()
            if(bytes+audio.byteLength>35*32000)return end('Microphone time is up. Review your last question.','Microphone limit reached')
            socket.send(audio)
            bytes+=audio.byteLength
          })
          if(ended||!visible()||!await fresh()||ended||!visible())throw Error()
          spent=true
          status.textContent='Connecting to Mudichachu Live…'
          clearTimeout(timer)
          started=performance.now()
          timer=setTimeout(()=>end('Session time is up. Review your last question.','Session limit reached'),42000)
          socket=new WebSocket('ws://'+location.host+endpoint)
          socket.binaryType='arraybuffer'
          socket.onopen=()=>{
            if(ended||!visible())return fail()
            socket.send(JSON.stringify({...selection,consent:true,review:stamp,nonce:state.nonce}))
          }
          socket.onmessage=({data})=>{
            if(!visible()||ended)return fail()
            if(data instanceof ArrayBuffer){
              if(!ready)return fail()
              record.audio??=elapsed()
              mic.output(new Uint8Array(data),16000).catch(fail)
              return
            }
            const {event,text}=JSON.parse(data)
            if(event==='ready'){
              ready=true
              record.connected=elapsed()
              status.textContent='Microphone on · Tamil and English'
            }else if(event==='interrupt'){
              record.interrupts++
              mic.interrupt()
              status.textContent='Listening again…'
            }else if(event==='user'||event==='bot'){
              record[event]++
              if(event==='user')question=text.length<=200?text:''
              el(chat,'small',event==='bot'?'Agent suggestion':'You')
              el(chat,'p',text,{dir:'auto',lang:/[\u0b80-\u0bff]/u.test(text)?'ta':'en'})
              chat.scrollTop=chat.scrollHeight
            }else if(event==='end')end('Conversation ended. Nothing was changed.','Ended by agent')
            else fail()
          }
          socket.onerror=fail
          socket.onclose=fail
        }catch{
          fail()
        }
      }
    }
  }
}
