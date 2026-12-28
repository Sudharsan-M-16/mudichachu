// Serve the built Pages sample. Delay its own entry module, never any provider.
async page=>{
  page.setDefaultTimeout(4800)
  const url=page.url().split('#')[0]
  const errors=[]
  // Simulate only an already installed pack. No microphone or remote recognizer.
  await page.addInitScript(()=>{
    window.speechStarts=0
    window.SpeechRecognition=class{
      processLocally=false
      static async available(options){
        if(!options.processLocally)throw Error('remote engine')
        return 'available'
      }
      start(){
        if(!this.processLocally)throw Error('remote recognition')
        window.speechStarts++
        window.speechEngine=this
      }
      abort(){}
    }
  })
  page.on('pageerror',e=>errors.push(e.name))
  page.on('request',r=>{
    if(r.method()!=='GET'||['fetch','xhr'].includes(r.resourceType()))errors.push('Unexpected service request')
  })
  const desk=page.locator('#taskDesk')
  const field=desk.locator('#capture')
  for(const width of [390,1440,320]){
    let note='Request my letter\nகல்லூரி அடையாள அட்டை'
    await page.setViewportSize({width,height:width===320?615:862})
    // Leave a real, locally saved task in place on return visits.
    if(width===390){
      await page.evaluate(()=>localStorage.clear())
    }else{
      await field.fill('Return the lab record '+width)
      await desk.locator('#taskAdd').click()
      await desk.getByText('Return the lab record '+width,{exact:true}).first().waitFor()
    }
    const before=await page.evaluate(()=>localStorage.getItem('mudichachu:demo:tasks:v2'))
    let release
    const pending=new Promise(done=>{release=done})
    await page.route('**/app.mjs',async r=>{
      await pending
      await r.continue()
    })
    try{
      await page.goto(url,{waitUntil:'commit'})
      await desk.locator('#capture').waitFor({state:'attached'})
      await page.waitForFunction(()=>document.querySelector('#privacy')&&document.querySelector('#privacy').offsetHeight>0)
      await page.evaluate(()=>document.fonts.ready)
      await field.scrollIntoViewIfNeeded()
      const rect=await field.boundingBox()
      await page.mouse.click(rect.x+30,rect.y+19)
      await page.keyboard.insertText(note)
      if(await field.inputValue()!==note)throw Error('Ignored the first note while loading at '+width)
      if(await desk.getByRole('button',{name:'Make a draft'}).isVisible())throw Error('Draft control active before setup')
      if(!await desk.getByRole('status').filter({hasText:'Opening'}).isVisible())throw Error('Missing loading message')
      const mic=desk.locator('#voiceNote summary')
      await desk.locator('#voiceNote:not([inert])').waitFor()
      if(!await mic.isVisible()||await mic.evaluate(el=>!!el.closest('[inert]')))throw Error('Voice unavailable while opening draft tools')
      if(width===390){
        await mic.click()
        if(await page.evaluate(()=>window.speechStarts))throw Error('Auto-started recognition')
        await page.locator('#deviceLanguage').selectOption('ta-IN')
        await page.locator('#deviceDictate').click()
        await page.waitForFunction(()=>window.speechEngine?.lang==='ta-IN')
        await page.evaluate(()=>speechEngine.onresult({results:[[{transcript:'எங்கே?'}]]}))
        const review=desk.locator('#voiceDraft')
        await review.waitFor()
        if(await field.inputValue()!==note)throw Error('Changed the note before review')
        await review.fill('எப்போது?')
        await page.locator('#useDraft').click()
        note=await field.inputValue()
        if(!note.endsWith('எப்போது?')||note.includes('எங்கே?'))throw Error('Speech correction lost')
        await mic.click()
        await field.focus()
      }
      if(width===320){
        await desk.getByText('Taking a while?').click()
        await desk.getByText(/Copy your note before reloading/).waitFor()
        await field.focus()
      }
      release()
      await page.locator('#taskDesk:not([aria-busy],[inert])').waitFor()
      if(await field.inputValue()!==note||!await field.evaluate(el=>el===document.activeElement))throw Error('Lost note or keyboard on startup')
      await desk.locator('#taskLines').waitFor()
      if(before!==await page.evaluate(()=>localStorage.getItem('mudichachu:demo:tasks:v2')))throw Error('Startup persisted an unapproved note')
      if(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1))throw Error('Overflow')
      await desk.locator('#taskLines').click()
      await desk.getByLabel('Task name 1').waitFor()
      await desk.getByRole('button',{name:'Discard proposal'}).click()
      await desk.getByLabel('Task name 1').waitFor({state:'detached'})
    }finally{
      release()
      await page.unroute('**/app.mjs')
    }
  }
  if(errors.length)throw Error(errors.join(','))
  return 'PASS early typing, local dictation double and correction at 390/1440/320, saved tasks restored, focus and Tamil preserved, no automatic save or external request'
}
