// Actual Web Audio and MediaRecorder. The microphone and installed recognizer are doubles.
async page=>{
  const errors=[]
  page.setDefaultTimeout(4500)
  const assert=(ok,why)=>{if(!ok)throw Error(why)}
  const at=s=>page.locator(s)
  const control=key=>at('[data-voice="'+key+'"]')
  const active=()=>page.evaluate(()=>window.voiceTest.active)
  page.on('request',r=>{if(['fetch','xhr'].includes(r.resourceType())||r.method()!=='GET')errors.push('Network')})
  page.on('pageerror',e=>errors.push(e.name))
  await page.addInitScript(()=>{
    const test=window.voiceTest={active:0,starts:0,available:'downloadable',bad:0,stops:0,mode:'play'}
    Object.defineProperty(navigator.mediaDevices,'getUserMedia',{value:async()=>{
      if(test.mode==='denied')throw new DOMException('Denied','NotAllowedError')
      if(test.mode==='delay')await new Promise(done=>{test.permission=done})
      const ctx=new AudioContext()
      await ctx.resume()
      const out=ctx.createMediaStreamDestination()
      const wave=ctx.createOscillator(),volume=ctx.createGain()
      volume.gain.value=.04
      wave.connect(volume).connect(out)
      wave.start()
      const track=out.stream.getAudioTracks()[0],stop=track.stop.bind(track)
      test.active++
      track.stop=()=>{test.active--;stop();wave.stop();ctx.close()}
      return out.stream
    }})
    window.SpeechRecognition=class{
      processLocally=false
      static async available(options){
        if(!options.processLocally||options.langs.length!==1)test.bad++
        if(test.wait)await new Promise(done=>{test.permission=done})
        return test.available
      }
      start(){if(!this.processLocally)test.bad++;test.starts++;test.recognition=this}
      abort(){test.stops++}
    }
  })
  await page.setViewportSize({width:360,height:782})
  await page.reload()
  await at('#voiceNote summary').click()
  assert(!await active(),'Mic started without permission')
  await control('record').click()
  await control('stop').waitFor()
  assert(!await control('record').isVisible()&&!await at('#deviceDictate').isVisible(),'Competing start controls while recording')
  assert(!await at('#taskAdd').isVisible()&&!await at('#taskDraft').isVisible(),'Save visible while listening')
  assert(await control('stop').evaluate(b=>document.activeElement===b),'Stop lost focus')
  if(await page.evaluate(()=>typeof MediaStreamTrackProcessor!=='undefined')){
    await page.waitForFunction(()=>document.querySelector('.wave').style.transform.startsWith('scaleY(1.'))
  }
  await page.waitForTimeout(780)
  await control('stop').click()
  assert(await at('.wave').first().evaluate(e=>e.style.transform==='scaleY(1)'),'Meter did not reset')
  await page.waitForFunction(()=>document.querySelector('[data-voice=preview]').readyState>0 ||
    document.querySelector('[data-voice=mic]').textContent.includes('unavailable'))
  assert(await control('preview').isVisible(),await control('mic').textContent())
  await control('preview').evaluate(async n=>{await n.play();n.pause()})
  assert(!await active()&&!await control('sendAudio').isVisible(),'Still listening or upload available')
  await at('#voiceDraft').fill('My typed playback note')
  assert(!await at('#voiceCompose').isDisabled(),'No way to draft from playback')
  await control('discard').click()
  assert(!await at('#voiceDraft').inputValue()&&await at('#deviceDictate').isVisible(),'Retained typed recording')
  assert(!await control('preview').getAttribute('src'),'Retained clip')
  await page.evaluate(()=>window.voiceTest.mode='denied')
  await control('record').click()
  await control('mic').getByText(/Recording unavailable/).waitFor()
  await page.evaluate(()=>window.voiceTest.mode='delay')
  await control('record').click()
  await page.waitForFunction(()=>window.voiceTest.permission)
  await at('#tourLink').click()
  await page.evaluate(()=>{window.voiceTest.permission();delete window.voiceTest.permission})
  await at('#demo .tour-back').click()
  await at('#voiceNote summary').click()
  assert(!await active()&&!await control('stop').isVisible(),'Late permission remained active')
  await at('#capture').fill('Keep my draft.')
  await at('#deviceDictate').click()
  await at('#dictationStatus').getByText(/unavailable/).waitFor()
  assert(await page.evaluate(()=>voiceTest.starts===0),'Tried a remote recognizer')
  await page.evaluate(()=>voiceTest.available='available')
  await at('#deviceLanguage').selectOption('ta-IN')
  await at('#deviceDictate').click()
  await page.waitForFunction(()=>voiceTest.recognition?.lang==='ta-IN')
  assert(await at('#dictationCancel').isVisible()&&!await at('#deviceDictate').isVisible()&&!await control('record').isVisible(),'Mixed listening modes')
  const result=()=>page.evaluate(()=>voiceTest.recognition.onresult?.({results:[[{transcript:'சான்றிதழ் 12 April'}]]}))
  await result()
  await at('#voiceDraft').waitFor()
  assert(await at('#capture').inputValue()==='Keep my draft.'&&!await at('#saved-0').count(),'Implicit overwrite or save')
  assert(!await at('#voiceCompose').isVisible(),'Could draft a combination without checking')
  await at('#voiceDraft').fill('x'.repeat(1200))
  assert(await at('#useDraft').isDisabled() && await at('#voiceHint').isVisible() &&
    (await at('#voiceHint').innerText()).includes('1,200'),'Missing visible combined length warning')
  assert(await at('#capture').inputValue()==='Keep my draft.','Overflow erased existing text')
  await at('#voiceDraft').fill('சான்றிதழ் 15 April')
  await at('#useDraft').click()
  assert(await at('#capture').inputValue()==='Keep my draft. சான்றிதழ் 15 April','Lost correction or initial text')
  await at('#voiceNote summary').click()
  await at('#deviceDictate').click()
  await page.waitForFunction(()=>voiceTest.starts===2)
  await at('#voiceNote summary').press('Escape')
  await result()
  assert(await page.evaluate(()=>!voiceTest.bad && voiceTest.stops>=2 && !voiceTest.active),'Recognizer active')
  assert(!await at('#voiceDraft').isVisible(),'Stale result')
  await at('#taskAdd').click()
  await at('#saved-0').getByText('Keep my draft. சான்றிதழ் 15 April',{exact:true}).first().waitFor()
  assert(!errors.length,errors.join())
  return 'PASS local WAV playback, denial, late permission, installed-only dictation double, language, correction, discard, storage'
}
