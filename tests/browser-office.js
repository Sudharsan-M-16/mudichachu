async page => {
  const errors=[]
  const at=s=>page.locator(s)
  const click=s=>at(s).click({timeout:3000})
  const button=name=>page.getByRole('button',{name,exact:true})
  const hit=name=>button(name).click({timeout:3000})
  const see=async (selector,text)=>at(selector).getByText(text,{exact:false}).first().waitFor({timeout:3000})
  const fit=async()=>{if (await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth))throw Error('Overflow')}
  const local=!!await at('#track').count()
  const view=async name=>{
    if (local) {
      if(name==='Office Desk')await click('.mc-simulator summary')
      return hit(name)
    }
    if (name==='My Desk') {
      const office=await at('#taskDesk[data-office]').count()
      const label=office?'My tasks':/^My tasks \d+$/
      await at('#myDesk').and(page.getByRole('link',{name:label,exact:true})).click({timeout:3000})
      return at('#taskCount').waitFor({timeout:3000})
    }
    await click('#menu')
    await click('button[data-view="'+name+'"]')
  }
  const desk=local?'#tasks':'#deskTasks'
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',e=>{if(e.type()==='error')errors.push(e.text())})
  if (!local) page.on('request',r=>{if (['fetch','xhr'].includes(r.resourceType())) errors.push('unexpected service call')})
  await page.emulateMedia({reducedMotion:'reduce'})
  await page.setViewportSize({width:1440,height:980})
  if (local) {
    for (const id of ['extract','confirm','reviewed','approve','track']) await click('#'+id)
  } else {
    await click('[data-sample="expense"]')
    for (const op of ['inspect','confirm','approve','track']) await click('[data-op="'+op+'"]')
    await see(desk,'reimbursement')
  }
  await hit('Submit to simulated office →')
  await see('#deskPane','received')
  await view('My Desk')
  if(await button('Complete task').count())throw Error('Unanswered request can close')
  await view('Office Desk')
  await hit('Mark as seen')
  const field=at('#deskPane textarea')
  await field.fill('Bring an original invoice.\nCollect the form on 17 May 2032.')
  await hit('Return simulated reply')
  await see('#deskPane','needs information')
  await hit('Review reply in My Desk →')
  if(await button('Complete task').count())throw Error('Closed before review')
  await hit('Review office checklist')
  await hit('Confirm and save')
  await see(desk,'Action required')
  await page.reload()
  if(local) await click('#taskDesk>summary')
  await see(desk,'Action required')
  for(const width of [1280,1024,768,390,360,320]){
    await page.setViewportSize({width,height:920})
    await fit()
    await view('Office Desk')
    await see('#deskPane','Collect the form')
    await fit()
    await view('My Desk')
  }
  for(const [i,text] of ['invoice','17 May'].entries()){
    await at(desk).getByRole('checkbox',{name:new RegExp(text)}).click({timeout:3000})
    await at(desk+' input:checked').nth(i).waitFor({timeout:3000})
  }
  await hit('Complete task')
  await see(desk,'Completed')
  await view('Activity')
  await see('#deskPane','Office simulation · needs information')
  await view('My Desk')
  await hit('Reopen task')
  await see(desk,'Open')
  await at('#capture').fill('Ask for a travel voucher\nCheck leave status\nAsk for a transcript')
  await click('#taskLines')
  await at('#proposal input[type=checkbox]').nth(1).uncheck({timeout:3000})
  await at('#proposal input[aria-label="Task name 3"]').fill('Transcript follow-up')
  await hit('Confirm and save')
  await see(desk,'Original words · Ask for a transcript')
  if(await at(desk+' article').count()!==3)throw Error('Selection not applied')
  if(errors.length)throw Error(errors.join(' '))
  return 'PASS '+(local?'FastAPI':'Pages')+' approval, ticket, reply, reload, checklist, completion, history, reopening and selective plans'
}
