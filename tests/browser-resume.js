async page=>{
  await page.setViewportSize({width:390,height:880})
  await page.reload()
  await page.locator('#taskDesk>summary').click({timeout:3500})
  const tasks=page.locator('#tasks')
  const see=text=>tasks.getByText(text,{exact:false}).first().waitFor({timeout:3000})
  const button=name=>page.getByRole('button',{name,exact:true})
  const click=name=>button(name).click({timeout:3000})
  await see('2027-01-07')
  await tasks.locator('summary').first().click()
  await see('15 January 2027')
  await see('12 December 2026')
  await tasks.locator('textarea').fill('Bring the original student ID.\nSubmit the application form before 4 PM on 9 January 2027.')
  await click('Preview manual checklist')
  await click('Confirm and save')
  await see('Action required')
  if(await button('Complete task').count()||await tasks.getByText(/2027-01-07/).count())throw Error('Early completion or stale reminder')
  await page.screenshot({path:'.playwright-cli/tasks-mobile.png'})
  for(const width of [390,320]){
    await page.setViewportSize({width,height:844})
    if(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth))throw Error('overflow')
  }
  for(const piece of ['student ID','application form']){
    const box=tasks.getByRole('checkbox',{name:new RegExp(piece)})
    await box.click({timeout:3000})
    await tasks.locator('input:checked').nth(piece==='student ID'?0:1).waitFor({timeout:3500})
  }
  await click('Complete task')
  await see('Completed')
  await page.reload()
  await page.locator('#taskDesk>summary').click()
  await see('Completed')
  return 'PASS restart, checklist and completion'
}
