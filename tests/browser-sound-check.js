// Local offline only. The track belongs to Web Audio, never the user's microphone.
async (page, keys) => {
  const errors=[]
  const posts=[]
  const at=id=>page.locator('#'+id)
  const tap=id=>at(id).click({timeout:3500})
  if(keys){
    await at('accessKey').waitFor({timeout:3500})
    await at('accessKey').fill(keys[0])
    await at('accessKey').press('Enter')
  }
  await page.getByText('Offline',{exact:true}).waitFor({timeout:4200})
  await at('summary').filter({hasText:'Check microphone'}).waitFor({timeout:3100})
  await page.evaluate(()=>{
    const test={active:0,mode:'play',calls:0}
    window.micTest=test
    Object.defineProperty(navigator.mediaDevices,'getUserMedia',{value:async()=>{
      test.calls++
      if(test.mode==='deny')throw new DOMException('blocked','NotAllowedError')
      if(test.mode==='wait')await new Promise(resolve=>{test.permission=resolve})
      const audio=new AudioContext()
      await audio.resume()
      const dest=audio.createMediaStreamDestination()
      const osc=audio.createOscillator()
      const gain=audio.createGain()
      gain.gain.value=test.mode==='silent'?0:0.05
      osc.connect(gain).connect(dest)
      osc.start()
      const track=dest.stream.getAudioTracks()[0]
      const release=track.stop.bind(track)
      test.active++
      track.stop=()=>{release();osc.stop();test.active--;audio.close()}
      return dest.stream
    }})
  })
  page.on('pageerror',e=>errors.push(e.name))
  page.on('request',r=>{if(r.method()!=='GET'||new URL(r.url()).protocol==='https:')posts.push(r.method())})
  for(const width of [1440,390,320]){
    await page.setViewportSize({width,height:855})
    await tap('summary')
    if(await at('file').isVisible()||await at('language').isVisible())throw Error('Upload controls visible')
    if(await page.evaluate(()=>window.micTest.active))throw Error('Recording started without tap')
    await page.evaluate(width=>{window.micTest.mode=width===390?'silent':'play'},width)
    await tap('record')
    await at('stop').waitFor({timeout:3500})
    await page.waitForTimeout(580)
    await tap('stop')
    await page.waitForFunction(()=>{
      const state=document.querySelector('#mic')
      return document.querySelector('#preview').readyState>0||state.innerText.includes('unavailable')
    },null,{timeout:4000,polling:40}).catch(()=>{throw Error('Preview timeout at '+width)})
    if(await at('preview').isHidden())throw Error('No decoded preview at '+width)
    if((await at('mic').textContent()).includes('Very quiet')!==(width===390))throw Error('Wrong signal advice')
    if(await at('sendAudio').isVisible()||await page.evaluate(()=>window.micTest.active))throw Error('Unsafe preview')
    await at('preview').evaluate(e=>e.play())
    await page.waitForFunction(()=>document.querySelector('#preview').ended,null,{timeout:3900})
    if(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth))throw Error('Sound check overflows')
    await page.screenshot({path:'.playwright-cli/microphone-'+width+'.png'})
    await at('sendAudio').evaluate(e=>e.click())
    await tap('discard')
    if(await at('preview').getAttribute('src'))throw Error('Retained discarded clip')
    await tap('summary')
  }
  await tap('summary')
  await page.evaluate(()=>{window.micTest.mode='deny'})
  await tap('record')
  await at('mic').filter({hasText:'unavailable'}).waitFor({timeout:2900})
  await page.evaluate(()=>{window.micTest.mode='wait'})
  await tap('record')
  await page.waitForFunction(()=>!!window.micTest.permission,null,{timeout:3000})
  await tap('discard')
  await page.evaluate(()=>window.micTest.permission())
  await page.waitForTimeout(250)
  if(posts.length||errors.length||await page.evaluate(()=>window.micTest.active||window.micTest.calls!==5))
    throw Error('Sound check network, error or lifetime failure')
  return 'PASS synthetic source, silent warning, local playback and discard, denial, late permission cleanup, no upload at 1440/390/320'
}
