// Run with tests/attach-wave.js. Synthetic silence exercises the local player only.
async (page,attachWave)=>{
  const dialog=page.getByRole('dialog')
  const press=name=>page.getByRole('button',{name,exact:true}).click()
  const key='mudichachu:demo:tasks:v2'
  await page.addInitScript(()=>{
    const revoke=URL.revokeObjectURL.bind(URL)
    window.freed=[]
    URL.revokeObjectURL=value=>{window.freed.push(value);revoke(value)}
  })
  await page.clock.setFixedTime(new Date('2032-04-10T09:40:00+05:30'))
  await page.emulateMedia({reducedMotion:'reduce'})
  for(const width of [1440,390,320]){
    await page.setViewportSize({width,height:844})
    await page.evaluate(key=>localStorage.removeItem(key),key)
    await page.reload()
    await page.locator('#pickupLink').click()
    await page.locator('#pickupTry').click()
    await press('Confirm and save')
    await press('Check an office video')
    await dialog.getByText('Use a clip on this device',{exact:true}).click()
    const original=dialog.locator('input[type=file]').first()
    const dub=dialog.locator('input[type=file]').nth(1)
    const transcript=dialog.getByLabel('English transcript',{exact:true})
    const confirm=dialog.getByLabel('I checked the full English transcript',{exact:false})
    const players=dialog.locator('audio')
    if(await dialog.locator('input[type=file]').count()!==2)throw Error('Missing local pair')
    await attachWave(original,2)
    await transcript.fill('Certificate pickup has moved from Window 3 to Window 5.')
    await confirm.check()
    await attachWave(dub,2)
    if(await confirm.isChecked())throw Error('Dub replacement retained review')
    await page.waitForFunction(()=>[...document.querySelectorAll('dialog audio')].filter(a=>a.duration===2).length===2)
    await confirm.check()
    const revised='Certificate collection has moved from Window 3 to Window 5.'
    await transcript.fill(revised)
    if(await confirm.isChecked()||await players.count()!==2)throw Error('Transcript edit lost clips or retained approval')
    await players.first().evaluate(a=>{a.muted=true;return a.play()})
    await players.nth(1).evaluate(a=>{a.muted=true;return a.play()})
    if(!await players.first().evaluate(a=>a.paused))throw Error('Overlapping clips')
    if(await dialog.evaluate(n=>n.scrollWidth>n.clientWidth+1))throw Error('Dialog overflow '+width)
    await dialog.screenshot({path:'.playwright-cli/pair-'+width+'.png',animations:'disabled'})
    await attachWave(original,2)
    if(await dub.evaluate(n=>n.files.length!==0)||await confirm.isChecked())throw Error('Original replacement kept old dub')
    await attachWave(dub,2)
    await page.waitForFunction(()=>[...document.querySelectorAll('dialog audio')].filter(a=>a.duration===2).length===2)
    const urls=await players.evaluateAll(nodes=>nodes.map(n=>n.src))
    await confirm.check()
    await press('Compare with my checklist')
    await page.locator('#saved-0 .change-alert').getByText('Window 5',{exact:true}).waitFor()
    await page.waitForFunction(urls=>urls.every(url=>window.freed.includes(url)),urls)
    const text=await page.evaluate(key=>localStorage.getItem(key),key)
    if(!text.includes(revised)||/synthetic\.wav|blob:|data:audio/.test(text))throw Error('Stored media or lost text')
  }
  return 'PASS Two synthetic WAVs stay local, exclusive playback, review invalidation, transcript-only storage and URL cleanup at three widths'
}
