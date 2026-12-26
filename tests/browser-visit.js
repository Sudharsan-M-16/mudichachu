// Run in a fresh, anonymous profile on the built Pages site. Only local data.
async page=>{
  const errors=[]
  page.on('pageerror',e=>errors.push(e.name))
  page.on('request',r=>{
    if(['fetch','xhr'].includes(r.resourceType())) errors.push('service request')
  })
  page.on('console',m=>{if(m.type()==='error')errors.push('browser error')})
  page.setDefaultTimeout(4400)
  await page.emulateMedia({reducedMotion:'reduce'})
  const at=sel=>page.locator(sel)
  const hit=name=>page.getByRole('button',{name,exact:true}).click()
  const select=at('.mc-visit select')
  const op=async name=>at('[data-op='+name+']').click()
  const fit=async()=>{
    if(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth||
      [...document.querySelectorAll('.mc-visit,.visit-card')].some(el=>el.scrollWidth>el.clientWidth+1)))throw Error('Overflow')
  }
  await page.setViewportSize({width:1280,height:900})
  await at('[data-sample=notice]').click()
  for(const step of ['inspect','notice','confirm','approve','track'])await op(step)
  const card=at('#saved-0')
  await card.waitFor()
  await hit('Review date')
  const date=card.getByLabel('Check again on')
  if(await date.inputValue()!=='2032-04-11'||await card.getByText('Download reminder').count())throw Error('Reminder was committed without review')
  await hit('Save reminder date')
  await card.getByText('Download reminder').waitFor()
  await hit('At the counter')
  const names=await select.locator('option').allTextContents()
  if(names.length!==10)throw Error('Missing phrases')
  for (const w of [1440,1280,1024,768,390,360,320]){
    await page.setViewportSize({width:w,height:850})
    for(const label of names){
      await select.selectOption({label})
      const data=await page.evaluate(async()=>{
        await document.fonts.ready
        const dialog=document.querySelector('.mc-visit')
        const phrase=dialog.querySelector('strong')
        return {lang:phrase.lang,words:phrase.innerText,dates:[...dialog.querySelectorAll('dd')].map(e=>e.textContent)}
      })
      if(!data.words || !data.lang||data.dates.join()!=='2032-03-18,2032-04-12')throw Error('Wrong facts')
      await fit()
      if((label==='Hindi'&&w===1440)||(label==='Tamil'&&w===390)||(label==='Odia'&&w===320))
        await page.screenshot({path:'.playwright-cli/visit-'+label+'.png'})
    }
  }
  await page.keyboard.press('Escape')
  if(!(await page.evaluate(()=>document.activeElement.innerText.includes('At the counter'))))throw Error('Focus not restored')
  await hit('Submit to simulated office →')
  await hit('Mark as seen')
  await at('#deskPane textarea').fill('Bring an original ID.\nDo not pay again.')
  await hit('Return simulated reply')
  await hit('Review reply in My Desk →')
  await hit('Review office checklist')
  await hit('Confirm and save')
  await card.getByRole('checkbox',{name:/original ID/}).click()
  await card.locator('input:checked').waitFor()
  await hit('Take checklist with me')
  if((await page.getByRole('dialog').innerText()).includes('Bring an original'))throw Error('Included a completed item')
  const download=page.waitForEvent('download')
  await hit('Download checklist')
  const file=await download
  const stream=await file.createReadStream()
  let text=''
  for await(const chunk of stream)text+=chunk.toString('utf8')
  if(text!=='[ ] Do not pay again.\n')throw Error('Export leaked unrelated fields')
  await page.keyboard.press('Escape')
  if(errors.length)throw Error(errors.join(','))
  return 'PASS browser-local review and date opt-in, 10 script cards × 7 widths, keyboard and download minimization'
}
