// Disposable profiles, synthetic mic, official local SDK and simulated provider. Never dial.
async(page,keys,attach,desktop,pickup)=>{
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
    if(pickup){
      const text=await panel.locator('.voice-details').innerText()
      if(!text.includes('Revised pickup at Window 5')||text.includes('Window 3')||
        !text.includes('original student ID')||!text.includes('If collecting for someone else, bring a signed authorization letter.'))throw Error()
    }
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
    if(pickup){
      const context=await page.context().browser().newContext({reducedMotion:'reduce'})
      try{
        step='submit'
        const staff=await context.newPage()
        staff.setDefaultTimeout(5600)
        await staff.goto(page.url())
        await staff.locator('#accessKey').fill(keys[1])
        await staff.locator('#accessKey').press('Enter')
        await staff.locator('#accessKey').waitFor({state:'hidden'})
        await button(card,'Review office submission').click()
        await button(page,'Submit to north').click()
        await card.getByText(/Shared with north/).first().waitFor()
        step='office'
        await button(staff,'Refresh inbox').click()
        await button(staff,'Mark as seen').click()
        await staff.getByLabel('Office reply',{exact:true}).fill(
          'Bring your original student ID.\nIf collecting for someone else, bring a signed authorization letter.\nCollect your certificate at Window 3 on 7 January 2027 from 10 AM to 1 PM.')
        await staff.getByLabel('Decision',{exact:true}).selectOption('resolved')
        await button(staff,'Preview reply').click()
        await button(staff,'Share reply with student').click()
        await staff.getByText('Awaiting student review',{exact:true}).first().waitFor()
        step='reply'
        await page.reload()
        await page.locator('#openDesk').click()
        await button(card,'Review office checklist').click()
        await button(page,'Confirm and save').click()
        await card.locator('.mc-step').filter({hasText:'Window 3'}).waitFor()
        step='notice'
        await button(staff,'Refresh inbox').click()
        await button(staff,'Add a pickup update').click()
        const clip=staff.getByRole('dialog')
        await clip.getByLabel('English transcript',{exact:true}).fill('Certificate pickup has moved from Window 3 to Window 5.')
        await clip.getByLabel('I checked the full English transcript').check()
        await button(clip,'Share text with student').click()
        await clip.waitFor({state:'hidden'})
        step='revision'
        await page.reload()
        await page.locator('#openDesk').click()
        await button(card,'Compare update').click()
        await dialog.getByLabel('I confirmed').check()
        await button(dialog,'Use Window 5').click()
        await card.locator('.mc-step').filter({hasText:'Window 5'}).waitFor()
      }finally{await context.close()}
    }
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
    const spoken=pickup?'What changed?':'Can I go today?'
    await panel.getByText(spoken,{exact:true}).waitFor()
    step='interrupt'
    if(!await page.evaluate(()=>audioTest.started>0&&audioTest.stopped>0&&audioTest.mics===2))throw Error()
    await fit()
    step='stop'
    await button(panel,'End conversation').click()
    await page.waitForFunction(()=>audioTest.tracks.every(t=>t.readyState==='ended'))
    if(await dialog.locator('.ask-answer').count())throw Error()
    step='receipt'
    const summary=panel.getByText('Session details',{exact:true})
    await summary.click()
    const receipt=await panel.locator('.voice-receipt').innerText()
    if(!/Connected in \d+ ms/.test(receipt)||!/First audio in \d+ ms/.test(receipt)||
      !receipt.includes('2 student · 2 assistant')||!receipt.includes('Interruptions · 1')||
      !receipt.includes('Stopped by you')||/Can I go|என்ன|sig=|student07/.test(receipt))throw Error()
    await fit()
    step='review'
    await button(panel,'Check my question against this task').click()
    await page.waitForFunction(()=>!document.querySelector("dialog[open] .voice-pilot")?.open)
    step='transcript'
    const question=dialog.getByLabel('Your question',{exact:true})
    if(await question.inputValue()!==spoken||await dialog.locator('.ask-answer').count())throw Error()
    await button(dialog,'Ask').click()
    if(pickup){
      const answer=dialog.locator('.ask-answer')
      await answer.getByText('Pickup change confirmed',{exact:true}).waitFor()
      if(!(await answer.innerText()).includes('Window 5'))throw Error()
    }else await dialog.getByText('There is no confirmed pickup for this task.').waitFor()
    await button(dialog,'Close').click()
    step='no-retry'
    await page.reload()
    await page.locator('#openDesk').click()
    await button(card,'Ask my desk').click()
    if(await panel.count()||sockets!==1||issues.length)throw Error()
    return 'PASS issued seats, genuine SDK synthetic capture, interrupted playback, review, exact local answer and no retry'
  }catch(e){throw Error('account-stage='+step+(e.name==='TimeoutError'?'-timeout':'-check'))}
}
