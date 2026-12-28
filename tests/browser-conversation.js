// Disposable profiles, synthetic mic, official local SDK and simulated provider. Never dial.
async(page,keys,attach,desktop)=>{
  const issues=[],origin=new URL(page.url()).origin
  let step='login',sockets=0
  page.on('pageerror',()=>issues.push('page error'))
  page.on('request',r=>{
    if(!r.url().startsWith('blob:')&&new URL(r.url()).origin!==origin)issues.push('external')
  })
  page.on('websocket',s=>{
    sockets++
    if(s.url()!==origin.replace('http:','ws:')+'/api/desk/conversation')issues.push('socket')
    s.on('framereceived',f=>{
      if(typeof f.payload==='string'&&/reference_id|sig=fake|call_outcome|not-a-key/.test(f.payload))issues.push('private')
    })
  })
  await page.addInitScript(()=>{
    const mic=navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices)
    window.audioTest={mics:0,started:0,stopped:0,tracks:[]}
    navigator.mediaDevices.getUserMedia=async c=>{
      if(audioTest.deny){audioTest.denials=(audioTest.denials||0)+1;throw new DOMException('Denied','NotAllowedError')}
      if(audioTest.delay)await new Promise(resolve=>{audioTest.finishPermission=resolve})
      audioTest.mics++
      const stream=await mic(c)
      audioTest.tracks.push(...stream.getTracks())
      return stream
    }
    for(const op of ['start','stop']){
      const original=AudioBufferSourceNode.prototype[op]
      AudioBufferSourceNode.prototype[op]=function(...args){
        audioTest[op==='start'?'started':'stopped']++
        return original.apply(this,args)
      }
    }
  })
  const button=(scope,name)=>scope.getByRole('button',{name,exact:true})
  const dialog=page.getByRole('dialog')
  const panel=dialog.locator('.voice-pilot')
  const card=page.locator('#saved-0')
  const controls=async()=>{
    await button(card,'Ask my desk').click()
    await panel.locator('summary').click()
    await panel.getByText(/application deadline 2027-01-10/).waitFor()
  }
  const fit=async()=>{
    if(await dialog.evaluate(d=>d.scrollWidth>d.clientWidth+1||document.documentElement.scrollWidth>innerWidth))throw Error()
  }
  page.setDefaultTimeout(5900)
  try{
    const key=page.locator('#accessKey')
    await key.fill(keys[0])
    await key.press('Enter')
    await key.waitFor({state:'hidden'})
    step='save'
    for(const id of ['extract','confirm','reviewed','approve','track'])await page.locator('#'+id).click()
    await page.reload()
    await page.locator('#openDesk').click()
    step='consent'
    await controls()
    const start=button(panel,'Start voice conversation')
    const check=panel.getByRole('checkbox')
    if(!await start.isDisabled()||sockets||await page.evaluate(()=>audioTest.mics))throw Error()
    for(const width of [1440,320,390]){
      await page.setViewportSize({width,height:844})
      await fit()
    }
    await check.check()
    await panel.locator('summary').click()
    await panel.getByText(/application deadline 2027-01-10/).waitFor({state:'detached'})
    await panel.locator('summary').click()
    await check.waitFor()
    if(await check.isChecked())throw Error()
    if(desktop)await page.setViewportSize({width:1440,height:900})
    step='denied'
    await page.evaluate(()=>{audioTest.deny=true})
    await check.check()
    await start.click()
    await panel.getByText(/No automatic retry/).waitFor()
    if(sockets||await check.isChecked()||!await start.isDisabled()||await page.evaluate(()=>audioTest.denials)!==1)throw Error()
    step='late-permission'
    await page.evaluate(()=>{audioTest.deny=false;audioTest.delay=true})
    await check.check()
    await start.click()
    await page.waitForFunction(()=>!!audioTest.finishPermission)
    await button(panel,'End conversation').click()
    await page.evaluate(()=>audioTest.finishPermission())
    await page.waitForFunction(()=>audioTest.tracks.length===1&&audioTest.tracks[0].readyState==='ended')
    if(sockets||await check.isChecked()||!await start.isDisabled())throw Error()
    await page.evaluate(()=>{audioTest.delay=false})
    step='capture'
    await check.check()
    await start.click()
    await panel.getByText(/என்ன documents வேண்டும்/).waitFor()
    await panel.getByText(/Can I go today/).waitFor()
    step='interrupt'
    if(!await page.evaluate(()=>audioTest.started>0&&audioTest.stopped>0&&audioTest.mics===2))throw Error()
    await fit()
    step='stop'
    await button(panel,'End conversation').click()
    await page.waitForFunction(()=>audioTest.tracks.every(t=>t.readyState==='ended'))
    if(await dialog.locator('.ask-answer').count())throw Error()
    step='review'
    await button(panel,'Check my question against this task').click()
    await page.waitForFunction(()=>!document.querySelector("dialog[open] .voice-pilot")?.open)
    step='transcript'
    const question=dialog.getByLabel('Your question',{exact:true})
    if(await question.inputValue()!=='Can I go today?'||await dialog.locator('.ask-answer').count())throw Error()
    await button(dialog,'Ask').click()
    await dialog.getByText('There is no confirmed pickup for this task.').waitFor()
    await button(dialog,'Close').click()
    step='no-retry'
    await page.reload()
    await page.locator('#openDesk').click()
    await button(card,'Ask my desk').click()
    if(await panel.count()||sockets!==1||issues.length)throw Error()
    return 'PASS issued seats, genuine SDK synthetic capture, interrupted playback, review, exact local answer and no retry'
  }catch(e){throw Error('account-stage='+step+(e.name==='TimeoutError'?'-timeout':'-check'))}
}
