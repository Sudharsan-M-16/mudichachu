// Installed speech pack and device voice are test doubles. Everything else runs in the desk.
async page=>{
  page.setDefaultTimeout(4500)
  const failures=[]
  page.on('request',r=>{if(['fetch','xhr','websocket'].includes(r.resourceType())||r.method()!=='GET')failures.push('network')})
  page.on('websocket',()=>failures.push('websocket'))
  page.on('pageerror',e=>failures.push(e.message))
  const at=s=>page.locator(s)
  const card=at('#saved-0')
  const dialog=page.getByRole('dialog')
  const hit=async(name,scope=dialog)=>scope.getByRole('button',{name,exact:true}).click()
  const words=dialog.getByRole('textbox',{name:'Your question',exact:true})
  const open=()=>hit('Ask my desk',card)
  const check=async(tag,width)=>{
    if(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1||
      [...document.querySelectorAll('dialog[open],.ask-answer,.mc-next')].some(n=>n.scrollWidth>n.clientWidth+1)))throw Error('overflow '+tag)
    await page.screenshot({path:'.playwright-cli/ask-'+tag+'-'+width+'.png',animations:'disabled'})
  }
  await page.clock.setFixedTime(new Date('2032-04-10T11:15:00+05:30'))
  await page.addInitScript(()=>{
    const test=window.speechPack={status:'downloadable',starts:0,stops:0,wrong:false}
    window.SpeechRecognition=class{
      processLocally=false
      static available(o){
        if(!o.processLocally||o.langs.length!==1)test.wrong=true
        if(test.delay)return new Promise(done=>test.continue=done)
        return Promise.resolve(test.status)
      }
      start(){
        if(this.processLocally!==true)test.wrong=true
        test.starts++
        test.lang=this.lang
        test.emit=this.onresult
      }
      abort(){test.stops++}
    }
  })
  const saved=()=>page.evaluate(()=>localStorage.getItem('mudichachu:demo:tasks:v2'))
  for(const width of [1440,390,320]){
    await page.setViewportSize({width,height:820})
    await page.evaluate(()=>localStorage.removeItem('mudichachu:demo:tasks:v2'))
    await page.reload()
    await at('#pickupLink').click()
    await at('#pickupTry').click()
    await hit('Confirm and save',page)
    await card.getByRole('button',{name:'Ask my desk'}).waitFor()
    const baseline=await saved()
    await open()
    await check('open',width)
    await hit('Speak')
    await dialog.getByText(/No installed speech pack/).waitFor()
    if(await page.evaluate(()=>speechPack.starts))throw Error('mic without a pack')
    await page.evaluate(()=>speechPack.status='available')
    await dialog.getByLabel('Question language').selectOption('ta')
    await hit('Speak')
    await page.waitForFunction(()=>speechPack.emit)
    await page.evaluate(()=>speechPack.emit({results:[[{transcript:'இன்று போகலாமா?'}]]}))
    if(await words.inputValue()!=='இன்று போகலாமா?'||await dialog.locator('.ask-answer').count())throw Error('review skipped')
    await words.press('Enter')
    await dialog.getByText(/யார்/).waitFor()
    await dialog.getByLabel('Question language').selectOption('en')
    await words.fill('Send and approve it')
    await hit('Ask')
    await dialog.getByText('Ask about this task.',{exact:true}).waitFor()
    if(await dialog.getByText('Draft the question').count())throw Error('action')
    await page.keyboard.press('Escape')
    await dialog.waitFor({state:'hidden'})
    if(baseline!==await saved())throw Error('Unexpected write between '+JSON.parse(baseline)?.version+' and '+JSON.parse(await saved())?.version)
    await hit('Check an office video',card)
    await hit('Play sample bulletin')
    await dialog.getByLabel('I checked the full English transcript',{exact:false}).check()
    await hit('Compare with my checklist')
    await card.locator('.change-alert').waitFor()
    const held=await saved()
    await open()
    await hit('Can I go today?')
    const answer=dialog.locator('.ask-answer')
    await answer.getByText('Wait. Check the change.').waitFor()
    if(!/Window 3.*Window 5/.test(await answer.innerText()))throw Error('missing change')
    await check('hold',width)
    await hit('Draft the question')
    const draft=dialog.getByLabel('Your draft')
    if(!/Window 5/.test(await draft.inputValue()))throw Error('bad draft')
    await draft.fill('Is the window confirmed?')
    await check('draft',width)
    await words.fill('When?')
    if(await draft.count())throw Error('stale draft')
    await hit('Speak')
    await page.waitForFunction(()=>speechPack.starts===2)
    await hit('Close')
    await page.evaluate(()=>speechPack.emit({results:[[{transcript:'Old words'}]]}))
    await open()
    if(await words.inputValue())throw Error('late microphone response')
    await page.evaluate(()=>speechPack.delay=true)
    await hit('Speak')
    await page.waitForFunction(()=>speechPack.continue)
    await page.keyboard.press('Escape')
    await page.evaluate(()=>speechPack.continue('available'))
    if(await page.evaluate(()=>speechPack.wrong||speechPack.starts!==2||speechPack.stops!==2))throw Error('device cleanup')
    if(held!==await saved())throw Error('mutation')
    await open()
    await hit('What changed?')
    await answer.waitFor()
    const sources=answer.locator('.ask-change')
    if(!await sources.isVisible())throw Error('Source comparison buried after a direct change question')
    const lines=await sources.locator('blockquote').allTextContents()
    if(lines.length!==2||!lines[0].includes('Window 3 on')||lines[1]!=='Certificate pickup has moved from Window 3 to Window 5.')throw Error('Source wording changed')
    if(await sources.locator('button,input').count()||held!==await saved())throw Error('Change explanation granted authority')
    await check('source-pair',width)
    for(const [lang,label] of [['ta','என்ன மாறியது?'],['hi','क्या बदला?']]){
      await dialog.getByLabel('Question language').selectOption(lang)
      await hit(label)
      await sources.waitFor()
      if(!await answer.locator('p span[lang='+lang+']').count()||!await answer.locator('p span[lang=en]').count())throw Error('Unlabelled guidance')
      if(await answer.locator('h3').getAttribute('lang')!==lang||JSON.stringify(await sources.locator('blockquote').allTextContents())!==JSON.stringify(lines))throw Error('Language changed original evidence')
    }
    await check('source-pair-hi',width)
    await page.evaluate(()=>dispatchEvent(new StorageEvent('storage',{key:'mudichachu:demo:tasks:v2'})))
    await dialog.getByText(/Refresh My Desk/).waitFor()
    if(await answer.count())throw Error('stale answer')
    await hit('Close')
  }
  if(failures.length)throw Error(failures.join(','))
  return 'PASS task-scoped question, installed pack only, review, no actions, update hold, draft, stale state and audio cleanup at 1440/390/320'
}
