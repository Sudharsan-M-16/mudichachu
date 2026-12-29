// Local-only silent PCM. The default half second is too short for a bulletin.
async (input,seconds=0.5)=>input.evaluate((input,seconds)=>{
      const d=new DataView(new ArrayBuffer(44+32000*seconds))
      const tag=(idx,s)=>[...s].forEach((c,i)=>d.setUint8(idx+i,c.charCodeAt(0)))
      tag(0,'RIFF')
      d.setUint32(4,d.byteLength-8,true)
      tag(8,'WAVEfmt ')
      for(const [i,n] of [[16,16],[24,16000],[28,32000],[40,d.byteLength-44]])d.setUint32(i,n,true)
      for(const [i,n] of [[20,1],[22,1],[32,2],[34,16]])d.setUint16(i,n,true)
      tag(36,'data')
      const files=new DataTransfer()
      files.items.add(new File([d.buffer],'synthetic.wav',{type:'audio/wav'}))
      input.files=files.files
      input.dispatchEvent(new Event('change',{bubbles:true}))
    },seconds)
