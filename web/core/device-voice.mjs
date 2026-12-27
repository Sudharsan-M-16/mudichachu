// Never rely on the default engine. A local installation and the local-only
// instance flag are both required, and we never initiate a pack download.
export function listenHere(lang,{listening,finish,maxLength}){
  let active=true,engine
  const stop=()=>{
    active=false
    clearTimeout(timer)
    if(engine){
      engine.onresult=engine.onend=engine.onerror=null
      try{engine.abort()}catch{}
      engine=null
    }
  }
  const done=(reason,words='')=>{
    if(!active)return
    stop()
    finish(reason,words)
  }
  const timer=setTimeout(()=>done('timeout'),20000)
  async function start(){
    const Engine=window.SpeechRecognition||window.webkitSpeechRecognition
    if(!Engine?.available)return done('pack')
    const pack=await Engine.available({langs:[lang],processLocally:true})
    if(!active)return
    if(pack!=='available'||document.hidden)return done('pack')
    if(!listening())return done('empty')
    engine=new Engine()
    if(!('processLocally' in engine))return done('pack')
    engine.processLocally=true
    if(engine.processLocally!==true)return done('pack')
    engine.lang=lang
    engine.interimResults=false
    engine.continuous=false
    engine.onresult=e=>{
      const words=e.results?.[0]?.[0]?.transcript?.trim()
      if(!words||words.length>maxLength)return done('length')
      done('ok',words)
    }
    engine.onerror=()=>done('error')
    engine.onend=()=>done('empty')
    engine.start()
  }
  // Give the caller its cancellation handle even on immediate failures.
  Promise.resolve().then(start).catch(()=>done('pack'))
  return stop
}
