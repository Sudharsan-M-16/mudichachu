async function encode(chunks){
  const ctx=new OfflineAudioContext(1,320000,16000)
  const audio=await ctx.decodeAudioData(await new Blob(chunks).arrayBuffer())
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
  return new Blob([view],{type:'audio/wav'})
}
export function recorder(root,submit){
  let stream,rec,timer,url,blob,version=0
  const el=id=>root.querySelector('#'+id)
  function stop(){
    clearInterval(timer)
    if(rec?.state==='recording')rec.stop()
    stream?.getTracks().forEach(t=>t.stop())
    stream=rec=null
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
  function preview(file){
    if(!file||file.size<=44||file.size>1048576){el('mic').textContent='Choose a nonempty WAV under 1 MiB.';return}
    el('mic').textContent='Local preview only. Share when you’re ready.'
    blob=file
    url=URL.createObjectURL(file)
    el('preview').src=url
    el('sendAudio').hidden=el('preview').hidden=false
  }
  el('file').onchange=()=>{
    const file=el('file').files[0]
    clear()
    root.open=true
    preview(file)
  }
  el('record').onclick=async()=>{
    clear()
    root.open=true
    const token=version
    const fail=()=>{
      if(token!==version)return
      clear()
      root.open=true
      el('mic').textContent='Recording unavailable. Type instead or upload a WAV.'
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
      rec.ondataavailable=e=>chunks.push(e.data)
      rec.onerror=fail
      rec.onstop=async()=>{
        if(token!==version)return
        stop()
        el('stop').hidden=true
        el('mic').textContent='Preparing preview…'
        try{
          const file=await encode(chunks)
          if(token!==version)return
          el('mic').textContent=''
          el('record').disabled=el('file').disabled=false
          preview(file)
        }catch{fail()}
      }
      rec.start()
      const start=performance.now()
      el('stop').hidden=false
      el('mic').textContent='Recording…'
      timer=setInterval(()=>{
        const seconds=Math.floor((performance.now()-start)/1000)
        el('mic').textContent='Recording · '+seconds+' s'
        if(seconds>=20)stop()
      },200)
    }catch{fail()}
  }
  el('stop').onclick=stop
  el('discard').onclick=()=>{
    clear()
    root.open=true
    el('mic').textContent='Discarded. No audio shared.'
    el('record').focus()
  }
  el('sendAudio').onclick=()=>{
    const data=new FormData()
    data.append('file',blob,'capture.wav')
    data.append('consent','yes')
    data.append('language',el('language').value)
    submit(data)
  }
  root.ontoggle=()=>{if(!root.open)clear()}
  window.addEventListener('pagehide',clear)
  return clear
}
