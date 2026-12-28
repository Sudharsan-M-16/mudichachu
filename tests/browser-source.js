// Static Pages or tests/reading_app.py only. Refuse to dispatch on any other backend.
async page=>{
  const errors=[],events=[]
  page.setDefaultTimeout(4700)
  await page.emulateMedia({reducedMotion:'reduce'})
  const at=s=>page.locator(s)
  const btn=name=>page.getByRole('button',{name,exact:true})
  const demo=!!await at('#pickupTry').count()
  const panel=at('#saved-0 .mc-find')
  const query=panel.getByLabel('Question or phrase')
  const shot=async tag=>{
    await panel.evaluate(p=>p.scrollIntoView({block:'start'}))
    if(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1||
      [...document.querySelectorAll('.mc-find *')].some(el=>el.clientWidth&&el.scrollWidth>el.clientWidth+2)))throw Error('overflow '+tag)
    await page.screenshot({path:'.playwright-cli/source-'+tag+'.png',animations:'disabled'})
  }
  page.on('pageerror',e=>errors.push(e.name))
  page.on('request',r=>{
    if(r.method()==='POST'&&r.url().endsWith('/api/tasks'))events.push(r.postDataJSON().op)
    if(demo&&(r.method()!=='GET'||['fetch','xhr'].includes(r.resourceType())))errors.push('unexpected call')
  })
  if(demo){
    await at('#pickupLink').click()
    await at('#pickupTry').click()
  }else{
    if(!(await page.evaluate(async()=>location.hostname==='127.0.0.1'&&
       (await fetch('/')).headers.get('X-Fixture-Search')==='fictional')))throw Error('Only use the mock server')
    await at('#taskDesk>summary').click()
    await at('#capture').fill('Request student letter')
    await at('#taskAdd').click()
    await at('#saved-0').locator('summary').filter({hasText:'Paste a reply'}).click()
    await page.getByRole('textbox',{name:'Office reply · one line per manual step'}).fill(
      'Bring your original student ID.\nIf collecting for someone else, bring a signed collection slip.\nCollect your certificate at Window 3 on 8 May 2031 from 10 AM to 3 PM.')
    await btn('Preview manual checklist').click()
  }
  await btn('Confirm and save').click()
  await panel.locator(':scope > summary').press('Enter')
  for(const width of [1440,390,320]){
    await page.setViewportSize({width,height:890})
    await query.fill('அசல்')
    await query.press('Enter')
    await panel.locator('mark').filter({hasText:'original student ID'}).waitFor()
    await panel.getByText(/If collecting for someone else/).waitFor()
    await shot((demo?'sample-':'private-')+width)
    await query.fill('Where do I park?')
    if(await panel.locator('mark').count())throw Error('stale match')
    await btn('Find wording').click()
    await panel.getByText(/No clear word match/).waitFor()
    await panel.getByText('Read the originals').click()
    await panel.getByText(/If collecting for someone else/).waitFor()
  }
  await query.fill('Can a parent collect for me?')
  await query.press('Enter')
  const more=panel.getByText('Compare by meaning with Sarvam')
  if(demo){
    if(await more.count())throw Error('undeployed option')
  }else{
    await more.click()
    await btn('Preview sharing').click()
    const share=btn('Share once and compare')
    await share.waitFor()
    if(!await share.isDisabled()||events.includes('find_source'))throw Error('missing consent')
    await query.fill('Can a friend go?')
    if(await share.count())throw Error('changed preview')
    await query.press('Enter')
    await more.click()
    await btn('Preview sharing').click()
    await panel.getByRole('checkbox').check()
    await shot('consent')
    await share.click()
    await panel.getByText('Possible match · Line 2').waitFor()
    if(events.filter(op=>op==='find_source').length!==1)throw Error('wrong dispatch count')
    await shot('point')
    await query.fill('Is a parent allowed?')
    await query.press('Enter')
    await more.click()
    await btn('Preview sharing').click()
    await panel.getByRole('checkbox').check()
    await page.route('**/api/tasks',r=>r.fulfill({status:503,json:{error:'mock'}}))
    await share.click()
    await panel.getByText(/Comparison unavailable/).waitFor()
    await panel.locator('mark').filter({hasText:'signed collection slip'}).waitFor()
  }
  if(errors.length)throw Error(errors.join(','))
  return 'PASS source lookup '+(demo?'local only':'simulated consent, one dispatch, stale edits and offline recovery')
}
