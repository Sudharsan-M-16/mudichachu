import test from 'node:test'
import assert from 'node:assert/strict'
import {recorder} from '../web/recorder.js'

function setup(t,options={}){
  const root=Object.assign(new EventTarget(),{open:true})
  const controls={}
  root.querySelector=selector=>controls[selector.slice(12,-1)]??={removeAttribute(){},load(){},focus(){}}
  const levels=[]
  root.addEventListener('mic-level',event=>levels.push(event.detail))
  const controller=new AbortController()
  const track={stop:t.mock.fn()}
  const stream={getTracks:()=>[track],getAudioTracks:()=>[track]}
  const getUserMedia=t.mock.fn(async()=>stream)
  const submit=t.mock.fn()
  let capture,frames
  const cancel=t.mock.fn()
  const globals={
    document:new EventTarget(),window:new EventTarget(),navigator:{mediaDevices:{getUserMedia}},
    OfflineAudioContext:class {
      decodeAudioData(){return {length:2}}
      createBufferSource(){return {connect(){},start(){}}}
      startRendering(){return {getChannelData:()=>new Float32Array([.5,-.5])}}
    },
    MediaRecorder:class {
      constructor(){capture=this}
      start(){this.state='recording'}
      stop(){this.state='inactive'}
    },
    MediaStreamTrackProcessor:class {
      constructor(input){
        assert.equal(input.track,track)
        this.readable=new ReadableStream({start(c){frames=c},cancel})
      }
    }
  }
  for(const [key,value] of Object.entries(globals)){
    const old=Object.getOwnPropertyDescriptor(globalThis,key)
    Object.defineProperty(globalThis,key,{value,configurable:true})
    t.after(()=>old?Object.defineProperty(globalThis,key,old):delete globalThis[key])
  }
  t.mock.timers.enable({apis:['setInterval']})
  const clear=recorder(root,submit,()=>false,{signal:controller.signal,...options})
  t.after(clear)
  async function feed(...channels){
    const close=t.mock.fn()
    frames.enqueue({numberOfFrames:channels[0].length,numberOfChannels:channels.length,close,
      copyTo(target,{planeIndex}){target.set(channels[planeIndex])}})
    await new Promise(resolve=>setImmediate(resolve))
    return close
  }
  return {controls,levels,controller,track,getUserMedia,submit,cancel,feed,
    start:()=>controls.record.onclick(),finish:()=>capture.onstop(),fail:()=>capture.onerror(),tick:ms=>t.mock.timers.tick(ms)}
}

test('live track reports bounded RMS at modest cadence and releases frames on stop',async t=>{
  const m=setup(t)
  await m.start()
  assert.deepEqual(m.levels,[])
  const close=await m.feed([0,-1,0,0])
  m.tick(100)
  assert.deepEqual(m.levels,[.5])
  assert.equal(close.mock.callCount(),1)
  await m.feed([0,0])
  m.tick(100)
  await m.feed([2,-2])
  m.tick(100)
  m.controls.stop.onclick()
  m.tick(1000)
  assert.deepEqual(m.levels,[.5,0,1,0])
  assert.equal(m.cancel.mock.callCount(),1)
  assert.equal(m.track.stop.mock.callCount(),1)
  assert.equal(m.getUserMedia.mock.callCount(),1)
  assert.equal(m.submit.mock.callCount(),0)
})

test('recorder failure cancels pending reads and abort cannot reset twice',async t=>{
  const m=setup(t)
  await m.start()
  await m.feed([-.25,.25])
  m.tick(100)
  m.fail()
  m.controller.abort()
  m.tick(500)
  assert.deepEqual(m.levels,[.25,0])
  assert.equal(m.cancel.mock.callCount(),1)
})

test('a supplied Web Audio context stays owned by the caller after abort',async t=>{
  const disconnect=t.mock.fn(),close=t.mock.fn()
  const audioContext={close,createMediaStreamSource:()=>({connect(){},disconnect}),
    createAnalyser:()=>({getFloatTimeDomainData:data=>data.fill(-.125)})}
  const m=setup(t,{audioContext})
  await m.start()
  m.tick(100)
  m.controller.abort()
  m.tick(500)
  assert.deepEqual(m.levels,[.125,0])
  assert.equal(disconnect.mock.callCount(),1)
  assert.equal(close.mock.callCount(),0)
})

test('missing meter support leaves recording and discard available',async t=>{
  const m=setup(t)
  delete globalThis.MediaStreamTrackProcessor
  await m.start()
  m.tick(300)
  assert.equal(m.controls.stop.hidden,false)
  m.controls.discard.onclick()
  assert.deepEqual(m.levels,[0])
  assert.equal(m.track.stop.mock.callCount(),1)
})

test('RMS covers all channels and frames in each interval without holding stale sound',async t=>{
  const m=setup(t)
  await m.start()
  await m.feed([0,0],[1,-1])
  await m.feed([0,0],[0,0])
  m.tick(200)
  assert.deepEqual(m.levels,[.5,0])
})

test('stop resets once and still produces a private 16 kHz WAV preview',async t=>{
  const m=setup(t)
  let wav
  t.mock.method(URL,'createObjectURL',file=>{wav=file;return 'blob:test'})
  await m.start()
  await m.feed([.5])
  m.tick(100)
  m.controls.stop.onclick()
  await m.finish()
  assert.deepEqual(m.levels,[.5,0])
  assert.equal(wav.type,'audio/wav')
  const view=new DataView(await wav.arrayBuffer())
  assert.equal(view.getUint32(24,true),16000)
  assert.equal(view.getInt16(44,true),16383)
  assert.equal(m.controls.sendAudio.hidden,true)
  assert.equal(m.submit.mock.callCount(),0)
})
