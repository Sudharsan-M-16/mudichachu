// Installed recognizer double. The desk module is delayed after capture can start.
async page=>{
  const url=page.url().split('#')[0]
  page.setDefaultTimeout(4000)
  await page.addInitScript(()=>{
    window.SpeechRecognition=class{
      processLocally=false
      static async available(){return 'available'}
      start(){this.onresult({results:[[{transcript:'I requested a bonafide certificate last week'}]]})}
      abort(){}
    }
  })
  for(const width of [320,390,1440]){
    await page.evaluate(()=>localStorage.clear())
    await page.setViewportSize({width,height:760})
    let release
    const hold=new Promise(done=>{release=done})
    await page.route('**/app.mjs',async route=>{await hold;await route.continue()})
    try{
      await page.goto(url,{waitUntil:'commit'})
      const q=s=>page.locator(s)
      await q('#voiceNote:not([inert]) summary').click()
      await q('#deviceDictate').click()
      await q('#voiceDraft').waitFor()
      if(!await q('#voiceCompose').isDisabled() || !/opening/i.test(await q('#voiceHint').innerText()))
        throw Error('The draft action is offered before the editor is ready')
      if(!await q('#useDraft').isEnabled())throw Error('Cannot recover text while waiting')
      await q('#voiceDraft').fill('I requested a bonafide certificate last Friday')
      release()
      await q('#voiceCompose:enabled').waitFor()
      if(await q('#saved-0').count() || !await q('#voiceDraft').evaluate(n=>document.activeElement===n))
        throw Error('Loading saved the draft or moved the cursor')
      await q('#voiceCompose').click()
      const body=await q('#saved-0 .mc-compose textarea').inputValue()
      if(!body.includes('last Friday')||body.includes('last week'))throw Error('Lost the correction')
    }finally{release();await page.unroute('**/app.mjs')}
  }
  return 'PASS voice review during a slow load, no early save, preserved focus and edits at three widths'
}
