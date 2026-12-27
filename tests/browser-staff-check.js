async page=>{
  const faults=[]
  page.setDefaultTimeout(5000)
  await page.emulateMedia({reducedMotion:'reduce'})
  page.on('pageerror',e=>faults.push(e.name))
  page.on('request',r=>{if(r.method()!=='GET'||['xhr','fetch'].includes(r.resourceType()))faults.push('request')})
  const panel=page.locator('#staff')
  const btn=name=>panel.getByRole('button',{name,exact:true})
  await page.clock.setFixedTime(new Date('2032-06-12T10:03:00+05:30'))
  const go=async width=>{
    await page.setViewportSize({width,height:920})
    await page.goto(page.url().split('#')[0]+'#staff')
    await page.reload()
    await page.evaluate(()=>document.fonts.ready)
    await panel.getByLabel('Notice or reply draft').waitFor()
    await btn('Review notice').press('Enter')
    await panel.getByText(/Will a copy do/).waitFor()
    const take=async tag=>{
      if(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1||
         [...document.querySelectorAll('#staff *')].some(el=>el.clientWidth&&el.scrollWidth>el.clientWidth+2)))throw Error('overflow '+width)
      await panel.evaluate(p=>p.scrollIntoView({block:'start'}))
      await page.screenshot({path:'.playwright-cli/staff-'+tag+'-'+width+'.png',animations:'disabled'})
    }
    await take('first')
    await btn('Use the full pickup example').click()
    if(await panel.locator('.mc-proof').count())throw Error('stale wording')
    const lang=panel.getByLabel('Reading guide')
    await lang.selectOption(width>=768?'hi':'ta')
    await btn('Review notice').click()
    await panel.locator('.proof-guide').getByText(/Window 3/).waitFor()
    const download=btn('Download reviewed copy')
    if(await download.isEnabled())throw Error('unapproved')
    await panel.getByRole('checkbox',{name:/I checked the full wording/}).check()
    await take('second')
    const event=page.waitForEvent('download')
    await download.click()
    const file=await event
    const stream=await file.createReadStream()
    let text=''
    for await(const chunk of stream)text+=chunk.toString()
    await file.delete()
    if(!text.includes('Fictional example')||!text.includes('Window 3')||!text.includes(width>=768?'मूल':'அசல்')||!text.includes('signed collection slip'))throw Error('missing details')
    await lang.selectOption('en')
    if(await download.count())throw Error('stale guide')
    await panel.getByLabel('Notice or reply draft').fill('<b>Do not travel.</b>')
    await btn('Review notice').click()
    await panel.getByText('<b>Do not travel.</b>',{exact:true}).waitFor()
    if(await panel.locator('.proof-row span b').count())throw Error('markup')
  }
  for(const w of [1440,768,390,320])await go(w)
  if(faults.length)throw Error(faults.join(','))
  return 'PASS staff notice review, exact Tamil and Hindi guides, invalidation, approved export and local-only handling'
}
