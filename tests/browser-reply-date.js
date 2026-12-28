// Use an empty browser on Pages or the disposable offline local app started
// with --factory scripts.browser_accounts:reminder_fixture. Match the server clock
// so the app can suggest a reminder without bypassing its clock-skew check.
async page=>{
  page.setDefaultTimeout(3600)
  await page.clock.setFixedTime(new Date('2026-12-27T09:00:00Z'))
  const errors=[]
  page.on('pageerror',e=>errors.push(e.name))
  const local=!!await page.locator('#track').count()
  if(!local)page.on('request',r=>{if(['fetch','xhr'].includes(r.resourceType()))errors.push('service')})
  const card=page.locator(local?'#tasks article':'#deskTasks article').first()
  const button=name=>page.getByRole('button',{name,exact:true})
  const hit=name=>button(name).click()
  const event=async()=>{
    const wait=page.waitForEvent('download')
    await hit('Download reminder')
    const doc=await wait
    let calendar=''
    for await(const part of await doc.createReadStream())calendar+=part.toString('utf8')
    if(/student|reimbursement|office|certificate|invoice|form|ID card/i.test(calendar))throw Error('Sensitive details exported')
    return calendar
  }
  await page.setViewportSize({width:1440,height:940})
  if(local){
    for(const id of ['extract','confirm','reviewed','approve','track'])await page.locator('#'+id).click()
  }else{
    await page.locator('[data-sample="expense"]').click()
    for(const op of ['inspect','confirm','approve','track'])await page.locator('[data-op="'+op+'"]').click()
  }
  await hit('Submit to simulated office →')
  await hit('Mark as seen')
  const instruction='Bring the original invoice and signed form by 4 PM on 9 January 2027.'
  await page.locator('#deskPane textarea').fill(instruction)
  await hit('Return simulated reply')
  await hit('Review reply in My Desk →')
  await hit('Review office checklist')
  await hit('Confirm and save')
  const suggestion=card.locator('.mc-offer')
  await suggestion.getByText('Check back on 8 Jan 2027?',{exact:true}).waitFor()
  await suggestion.locator('summary').click()
  await suggestion.getByText('“'+instruction+'”',{exact:true}).waitFor()
  await suggestion.locator('summary').click()
  for(const width of [1440,768,390,320]){
    await page.setViewportSize({width,height:880})
    await suggestion.scrollIntoViewIfNeeded()
    if(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth))throw Error('Overflow')
    if(width===1440||width===390)await page.screenshot({path:'.playwright-cli/reply-date-'+(local?'local-':'pages-')+width+'.png',animations:'disabled'})
  }
  await hit('Review date')
  const when=card.getByLabel('Check again on')
  if(await when.inputValue()!=='2027-01-08'||await button('Download reminder').count())throw Error('No preview')
  await hit('Save reminder date')
  const a=await event()
  const uid=/^UID:([a-f0-9]{32})@/m.exec(a)?.[1]
  if(!uid||!a.includes('DATE:20270108')||!a.includes('SEQUENCE:0'))throw Error('First reminder')
  await page.reload()
  if(local)await page.locator('#taskDesk>summary').click()
  if(!(await event()).includes(uid))throw Error('Lost UID')
  await card.getByText('Change reminder or deadline',{exact:true}).click()
  await when.fill('2027-01-07')
  await hit('Save reminder date')
  await card.getByText(/Next check · 2027-01-07/).first().waitFor()
  const b=await event()
  if(!b.includes(uid)||!b.includes('SEQUENCE:1')||!b.includes('DATE:20270107'))throw Error('Schedule revision')
  await card.getByText('Change reminder or deadline',{exact:true}).click()
  await hit('Cancel reminder')
  await button('Download reminder').waitFor({state:'detached'})
  await suggestion.waitFor()
  await card.getByRole('checkbox',{name:/signed form/}).click()
  await suggestion.waitFor({state:'detached'})
  if(errors.length)throw Error(errors.join(' '))
  return (local?'local':'Pages')+' PASS reply evidence, preview, explicit calendar save, reload, reschedule, cancellation and completed-step suppression'
}
