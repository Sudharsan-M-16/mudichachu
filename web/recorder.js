async function encode(chunks, strict=false){
  const ctx=new OfflineAudioContext(1,320000,16000)
  const audio=await ctx.decodeAudioData(await new Blob(chunks).arrayBuffer())
  if(strict && (!audio.length || audio.length>320000))throw Error('Use a clip of 20 seconds or less.')
  const source=ctx.createBufferSource()
  source.buffer=audio
  source.connect(ctx.destination)
  source.start()
  const data=(await ctx.startRendering()).getChannelData(0).subarray(0,Math.min(audio.length,320000))
  const view=new DataView(new ArrayBuffer(44+2*data.length))
  const str=(i,s)=>Array.from(s,(c,j)=>view.setUint8(i+j,c.charCodeAt(0)))
  str(0,'RIFF')
  view.setUint32(4,view.byteLength-8,true)
  str(8,'WAVEfmt ')
  view.setUint32(16,16,true)
  view.setUint16(20,1,true)
  view.setUint16(22,1,true)
  view.setUint32(24,16000,true)
  view.setUint32(28,32000,true)
  view.setUint16(32,2,true)
  view.setUint16(34,16,true)
  str(36,'data')
  view.setUint32(40,view.byteLength-44,true)
  data.forEach((v,i)=>view.setInt16(44+2*i,32767*Math.max(-1,Math.min(v,1)),true))
  const peak=data.reduce((m,x)=>Math.max(m,Math.abs(x)),0)
  return {file:new Blob([view],{type:'audio/wav'}),peak,seconds:data.length/16000}
}
// The WAV encoder's offline context cannot accept a live stream.
function liveMeter(stream,audioContext){
  let sum=0,count=0
  function collect(samples){
    for(const sample of samples)sum+=sample*sample
    count+=samples.length
  }
  function read(){
    const level=Math.min(1,Math.sqrt(sum/count)||0)
    sum=count=0
    return level
  }
  if(audioContext){
    const analyser=audioContext.createAnalyser()
    analyser.fftSize=2048
    const samples=new Float32Array(analyser.fftSize)
    const source=audioContext.createMediaStreamSource(stream)
    source.connect(analyser)
    return {
      read(){analyser.getFloatTimeDomainData(samples);collect(samples);return read()},
      close(){source.disconnect()}
    }
  }
  if(typeof MediaStreamTrackProcessor==='undefined')return
  const track=stream.getAudioTracks()[0]
  const reader=new MediaStreamTrackProcessor({track,maxBufferSize:1}).readable.getReader()
  let active=true,samples
  function close(){
    if(!active)return
    active=false
    sum=count=0
    reader.cancel().catch(()=>{})
  }
  async function consume(){
    try{
      while(active){
        const {done,value:frame}=await reader.read()
        if(done)break
        try{
          if(!active)break
          if(samples?.length!==frame.numberOfFrames)samples=new Float32Array(frame.numberOfFrames)
          for(let planeIndex=0;planeIndex<frame.numberOfChannels;planeIndex++){
            frame.copyTo(samples,{planeIndex,format:'f32-planar'})
            collect(samples)
          }
        }finally{frame.close()}
      }
    }finally{close();reader.releaseLock()}
  }
  consume().catch(()=>{})
  return {read,close}
}

export function recorder(root,submit,canShare,{forwarded=false,signal,audioContext}={}){
  let stream,rec,timer,url,blob,meter,version=0
  const emitLevel=detail=>root.dispatchEvent(new CustomEvent('mic-level',{detail}))
  const el=id=>root.querySelector('[data-voice='+id+']')||root.querySelector('#'+id)
  function stop(){
    clearInterval(timer)
    const reset=!!rec
    meter?.close()
    meter=null
    if(rec?.state==='recording')rec.stop()
    stream?.getTracks().forEach(t=>t.stop())
    stream=rec=null
    if(reset)emitLevel(0)
  }
  function clear(){
    version++
    stop()
    if(url)URL.revokeObjectURL(url)
    url=blob=null
    el('preview').removeAttribute('src')
    el('preview').load()
    el('file').value=''
    el('sendAudio').hidden=el('stop').hidden=el('preview').hidden=true
    el('record').disabled=el('file').disabled=false
    el('mic').textContent=''
    root.open=false
  }
  function preview(file,measurement){
    if(!file||file.size<=44||file.size>1048576){el('mic').textContent='Choose a nonempty WAV under 1 MiB.';return}
    if(!canShare()&&!measurement)return
    const level=!measurement?'':measurement.peak<.01?'Very quiet. Move closer or check your microphone. ':
      measurement.peak>=.99?'The input may be too loud. Move a little farther away. ':''
    const duration=measurement?measurement.seconds.toFixed(1)+' s · ':''
    el('mic').textContent=duration+level+(canShare()?'Local preview only. Share when you’re ready.':
      'Play it back and listen for clear words. Discard to remove it. Nothing is uploaded.')
    blob=file
    url=URL.createObjectURL(file)
    el('preview').src=url
    el('preview').hidden=false
    el('sendAudio').hidden=!canShare()
  }
  el('file').onchange=async()=>{
    if(!forwarded&&!canShare())return
    const file=el('file').files[0]
    clear()
    root.open=true
    if(!forwarded)return preview(file)
    const token=version
    if(!file || file.size<45 || file.size>1048576){
      el('mic').textContent='Choose a short audio file under 1 MiB, or type the reply.'
      return
    }
    el('mic').textContent='Checking the clip on this device…'
    try{
      const take=await encode([file],true)
      if(token===version)preview(take.file,take)
    }catch{
      if(token===version)el('mic').textContent='Could not read the entire clip. Use up to 20 seconds of playable audio, or type it.'
    }
  }
  el('record').onclick=async()=>{
    if(root.hidden||!root.open||el('record').disabled)return
    if(!navigator.mediaDevices?.getUserMedia||typeof MediaRecorder==='undefined'||typeof OfflineAudioContext==='undefined'){
      el('mic').textContent='Recording unavailable in this browser. You can continue by typing.'
      return
    }
    clear()
    root.open=true
    const token=version
    const fail=()=>{
      if(token!==version)return
      clear()
      root.open=true
      el('mic').textContent=canShare()?'Recording unavailable. Type instead or upload a WAV.':
        'Recording unavailable. Check site permission and your microphone, or continue by typing.'
    }
    el('record').disabled=el('file').disabled=true
    el('mic').textContent='Waiting for microphone permission…'
    timer=setTimeout(fail,15000)
    try{
      const tracks=await navigator.mediaDevices.getUserMedia({audio:true})
      if(token!==version){tracks.getTracks().forEach(t=>t.stop());return}
      clearTimeout(timer)
      stream=tracks
      rec=new MediaRecorder(stream)
      const chunks=[]
      rec.ondataavailable=e=>{if(token===version)chunks.push(e.data)}
      rec.onerror=fail
      rec.onstop=async()=>{
        if(token!==version)return
        stop()
        el('stop').hidden=true
        el('mic').textContent='Preparing preview…'
        try{
          const recording=await encode(chunks)
          if(token!==version)return
          el('mic').textContent=''
          el('record').disabled=el('file').disabled=false
          preview(recording.file,recording)
        }catch{fail()}
      }
      rec.start()
      // Metering is optional. Unsupported audio tracks must still record.
      try{meter=liveMeter(stream,audioContext)}catch{}
      const start=performance.now()
      let displayed=-1
      el('stop').hidden=false
      el('mic').textContent='Recording…'
      timer=setInterval(()=>{
        const seconds=Math.floor((performance.now()-start)/1000)
        if(token!==version||rec?.state!=='recording')return
        if(seconds>=20)return stop()
        if(seconds!==displayed){
          displayed=seconds
          el('mic').textContent='Recording · '+seconds+' s'
        }
        if(meter){
          try{emitLevel(meter.read())}
          catch{meter.close();meter=null;emitLevel(0)}
        }
      },100)
    }catch{fail()}
  }
  el('stop').onclick=stop
  el('discard').onclick=()=>{
    clear()
    root.open=true
    el('mic').textContent=forwarded?'Local audio removed.':'Discarded. No audio shared.'
    el('record').focus()
  }
  el('sendAudio').onclick=()=>{
    if(!canShare()||!blob||root.hidden||!root.open||el('sendAudio').hidden)return
    const data=new FormData()
    data.append('file',blob,'capture.wav')
    // An attachment is private until the reply form gathers its own consent.
    // Only transcription controls have a language field.
    const language=el('language')
    if(language){
      data.append('consent','yes')
      data.append('language',language.value)
    }
    submit(data)
  }
  root.ontoggle=()=>{if(!root.open)clear()}
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden&&(stream||el('record').disabled))clear()
  },{signal})
  window.addEventListener('session-ended',clear,{signal})
  window.addEventListener('pagehide',clear,{signal})
  signal?.addEventListener('abort',clear,{once:true})
  return clear
}
