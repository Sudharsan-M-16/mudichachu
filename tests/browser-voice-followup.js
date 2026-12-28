// Public browser only. An installed-recognizer double supplies words, never a provider.
async page=>{
  const at=s=>page.locator(s)
  const errors=[]
  const check=(ok,label)=>{if(!ok)throw Error(label)}
  const click=name=>page.getByRole('button',{name,exact:true}).click()
  page.setDefaultTimeout(3800)
  page.on('pageerror',e=>errors.push(e.name))
  page.on('request',r=>{if(r.method()!=='GET'||['xhr','fetch'].includes(r.resourceType()))errors.push('network')})
  await page.addInitScript(()=>{
    window.localSpeech={count:0}
    window.SpeechRecognition=class{
      processLocally=false
      static async available({processLocally}){return processLocally?'available':'unavailable'}
      start(){if(this.processLocally)window.localSpeech.current=this;localSpeech.count++}
      abort(){localSpeech.current=null}
    }
  })
  await page.emulateMedia({reducedMotion:'reduce'})
  const input=at('#capture'),source=at('#voiceDraft')
  const start=async()=>{
    await page.evaluate(()=>localStorage.clear())
    await page.reload()
    await page.waitForFunction(()=>!document.querySelector('#taskDesk').hasAttribute('aria-busy'))
    await page.evaluate(()=>document.fonts.ready)
    await page.evaluate(()=>scrollTo(0,0))
  }
  for(const width of [1440,390,320]){
    const height=width===320?640:width===390?844:900
    const shot=async state=>{
      check(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'overflow '+state+' '+width)
      await page.screenshot({path:'.playwright-cli/step-'+state+'-'+width+'.png',animations:'disabled'})
    }
    await page.setViewportSize({width,height})
    await start()
    await shot('home')
    const topic=at('#exampleType')
    await topic.selectOption('follow')
    check(!(await input.inputValue()),'Selecting a topic wrote a note')
    await click('தமிழ்')
    const phrase=await input.inputValue()
    const heard=width===320?phrase.replaceAll('.',''):phrase
    check(heard.includes('டிசம்பர்'),'follow-up missing')
    await input.fill('')
    await at('#voiceNote summary').click()
    check(await page.evaluate(()=>localSpeech.count===0),'mic without consent')
    await at('#deviceLanguage').selectOption('ta-IN')
    await at('#deviceDictate').click()
    await page.waitForFunction(()=>localSpeech.current?.lang==='ta-IN')
    await page.evaluate(text=>localSpeech.current.onresult({results:[[{transcript:text}]]}),heard.replace('15','16'))
    await source.waitFor()
    check(!await at('#saved-0').count()&&!(await input.inputValue()),'speech triggered a save')
    await source.fill(heard)
    check(!await at('#taskDraft').isVisible()&&!await at('#taskAdd').isVisible(),'competing save actions')
    await at('#voiceCompose').scrollIntoViewIfNeeded()
    await shot('voice')
    await at('#voiceCompose').click()
    const draft=at('#saved-0 .mc-compose')
    await draft.waitFor()
    const text=await draft.locator('textarea').inputValue()
    check(text.includes('12 December 2026')&&text.includes('15 January 2027')&&text.includes('not received')&&!text.includes('16 January'),'lost corrections')
    check(await at('#saved-0').getByText(heard,{exact:true}).first().isVisible(),'lost original')
    check(await draft.locator('input[type=text]').evaluate(n=>document.activeElement===n),'focus')
    check(!await at('#proposal blockquote').count()&&!await source.inputValue(),'stale approval or transcript')
    await shot('draft')
    await click('Review message')
    await click('Approve message')
    check(!await at('#deskPane article').count(),'approval submitted a message')
    await click('Submit to simulated office →')
    await at('#deskPane .mc-office-entry').waitFor()
    check(await at('#deskPane').getByText('Office simulation',{exact:true}).first().isVisible(),'role at action')
    check(!(await at('#deskPane').innerText()).includes(heard),'private source in staff panel')
    await shot('staff')
    await at('#backToTasks').click()
    await at('#saved-0').waitFor()
    check(!await at('#deskPane article').count(),'office carried over')
    const dates=at('#saved-0 details').filter({has:page.getByLabel('Task deadline',{exact:true})}).last()
    if(!await dates.evaluate(d=>d.open))await dates.locator('summary').click()
    await dates.getByLabel('Task deadline',{exact:true}).fill('2032-08-25')
    await dates.getByText('Save deadline',{exact:true}).click()
    await at('#saved-0').getByText(/Deadline · 2032-08-25/).first().waitFor()
    await at('#menu').click()
    await at('#nav [data-view="Office Desk"]').click()
    const staffCopy=await at('#deskPane .mc-office-entry').innerText()
    check(staffCopy.includes('15 January 2027'),'approved date lost')
    check(!staffCopy.includes('2032-08-25'),'private deadline leaked into office')
    await start()
    const disputed=phrase.split('.').slice(0,2).join('.')+'?'
    await input.fill(disputed)
    await at('#taskDraft').click()
    const held=await draft.locator('textarea').inputValue()
    check(held.includes(disputed)&&!held.includes('deadline is 15 January'),'question became a confirmed date')
    for(const lang of ['हिन्दी','Tanglish']){
      await start()
      await topic.selectOption('follow')
      await click(lang)
      await at('#taskDraft').click()
      const body=await draft.locator('textarea').inputValue()
      check(body===text,'different follow-up for '+lang)
      await start()
      await topic.selectOption('copies')
      await click(lang)
      await at('#taskDraft').click()
      check((await draft.locator('textarea').inputValue()).includes('2 copies'),'copy count')
    }
  }
  check(!errors.length,errors.join())
  return 'PASS offline voice to editable draft, corrections, roles, multilingual examples at 1440/390/320'
}
