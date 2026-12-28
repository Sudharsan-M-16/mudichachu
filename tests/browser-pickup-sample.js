// Standalone Pages test. Fix the browser clock to exercise a window during opening hours.
async page=>{
  const faults=[]
  page.setDefaultTimeout(4500)
  page.on('pageerror',e=>faults.push(e.name))
  page.on('console',e=>{if(e.type()==='error')faults.push('console')})
  page.on('request',r=>{if(['fetch','xhr'].includes(r.resourceType())||r.method()!=='GET')faults.push('request')})
  await page.emulateMedia({reducedMotion:'reduce'})
  const clock=new Date('2032-04-10T11:10:00+05:30')
  await page.clock.setFixedTime(clock)
  const at=s=>page.locator(s)
  const hit=name=>page.getByRole('button',{name,exact:true}).click()
  const dialog=page.getByRole('dialog')
  const task=at('#saved-0')
  async function shot(tag){
    if(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1||
      [...document.querySelectorAll('.mc-pack,.bag-ticket')].some(e=>e.scrollWidth>e.clientWidth+1)))throw Error('overflow '+tag)
    await page.screenshot({path:'.playwright-cli/pickup-'+tag+'.png',animations:'disabled'})
  }
  for(const width of [1440,768,390,320]){
    await page.setViewportSize({width,height:900})
    await page.evaluate(()=>localStorage.removeItem('mudichachu:demo:tasks:v2'))
    await page.reload()
    await page.evaluate(()=>document.fonts.ready)
    await at('#pickupLink').click()
    await at('#pickup').waitFor()
    await at('#pickup').evaluate(e=>e.scrollIntoView({block:'start'}))
    await shot('start-'+width)
    await at('#pickupTry').click()
    await at('#proposal select').last().waitFor()
    if(await at('#saved-0').count())throw Error('unconfirmed sample created')
    if(width===1440){
      await hit('Discard proposal')
      if(await at('#saved-0').count())throw Error('discard left an empty task')
      await at('#pickupLink').click()
      await at('#pickupTry').click()
      await at('#proposal select').last().waitFor()
    }
    if((await at('#proposal select').evaluateAll(a=>a.map(x=>x.value))).join()!=='document,condition,action')throw Error('roles')
    await hit('Confirm and save')
    await at('#filters').click()
    await at('#taskCategoryFilter').selectOption('visit')
    await hit('Check pickup')
    await dialog.getByText('Window 3',{exact:true}).waitFor()
    await dialog.getByText('Check the original instructions').click()
    await dialog.locator('blockquote').first().waitFor()
    await dialog.getByText('Check the original instructions').click()
    await dialog.getByLabel('Who are you collecting for?').selectOption('proxy')
    await dialog.getByLabel('original student ID').check()
    await dialog.getByLabel('I checked the source',{exact:false}).check()
    await dialog.getByText('One item to pack').waitFor()
    const slip=dialog.getByText('Prepare a collection slip',{exact:true})
    await slip.click()
    await dialog.locator('.bag-slip').getByText(/Pickup at Window 3 on 10 April 2032/).waitFor()
    const [file]=await Promise.all([page.waitForEvent('download'),hit('Download blank slip')])
    if(file.suggestedFilename()!=='collection-slip.txt'||await file.failure())throw Error('blank slip failed')
    await dialog.getByText('One item to pack').waitFor()
    await shot('bag-'+width)
    await dialog.getByLabel('Who are you collecting for?').selectOption('self')
    if(await slip.isVisible())throw Error('Proxy form visible for self')
    if(await dialog.getByText('A question to ask').isVisible())throw Error('unrelated proxy question')
    await hit('Save pickup check')
    await dialog.getByText('Ready for pickup').waitFor()
    await shot('ready-'+width)
    if(width===768){
      const sibling=await page.context().newPage()
      try{
        await sibling.goto(page.url())
        await sibling.evaluate(()=>{
          const key='mudichachu:demo:tasks:v2'
          const data=JSON.parse(localStorage.getItem(key))
          data.version++
          data.items[0].priority=true
          localStorage.setItem(key,JSON.stringify(data))
        })
        await dialog.getByText('My Desk changed',{exact:true}).waitFor()
        if(await dialog.getByText('Ready for pickup').isVisible())throw Error('stale desk')
        if(await dialog.getByRole('button',{name:'Go to checklist'}).isVisible())throw Error('stale handoff')
        if(await dialog.getByRole('button',{name:'Save pickup check'}).isEnabled())throw Error('stale save')
      }finally{await sibling.close()}
    }
    if(width===390){
      await page.clock.setFixedTime(new Date('2032-04-10T16:00:00+05:30'))
      await page.evaluate(()=>document.dispatchEvent(new Event('visibilitychange')))
      await dialog.getByText('Pickup window passed',{exact:true}).waitFor()
      await dialog.getByText(/The collection window has passed/).waitFor()
      await page.clock.setFixedTime(clock)
    }
    await page.keyboard.press('Escape')
    await dialog.waitFor({state:'hidden'})
    // Native dialog close fires asynchronously after the backdrop disappears.
    await task.locator('.mc-trip button:focus').waitFor()
    if(await task.locator('.mc-step input:checked').count())throw Error('premature completion')
    await page.reload()
    await hit('Check pickup')
    if(!await dialog.getByLabel('original student ID').isChecked())throw Error('lost packing')
    await hit('Close')
    for(let i=0;i<3;i++){
      await task.locator('.mc-step input').nth(i).click()
      await task.locator('.mc-step input:checked').nth(i).waitFor()
    }
    await hit('Complete task')
    await task.getByText('Completed',{exact:true}).first().waitFor()
    if(await task.locator('.mc-trip').count())throw Error('stale check')
  }
  if(faults.length)throw Error(faults.join())
  return 'PASS offline pickup, 4 sizes, self vs proxy, packing, keyboard, reload, explicit completion, no AJAX'
}
