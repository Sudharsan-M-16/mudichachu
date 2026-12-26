async page=>{
  // Run only on the isolated mock provider in the task verification procedure.
  await page.setViewportSize({width:390,height:900})
  await page.locator('#taskDesk>summary').click()
  await page.locator('#capture').fill('Ask office and Check claim')
  await page.locator('#taskSplit').click()
  await page.getByRole('button',{name:'Confirm and save'}).click({timeout:3500})
  const task=page.locator('#tasks article').first()
  for(const [text,status] of [['Send it soon','Clarify'],['Bring ID and form by 4 PM','Action required']]){
    await task.locator('summary').filter({hasText:/Paste a reply|Add another reply/}).click()
    await task.locator('textarea').fill(text)
    await task.getByText('Share reply with Sarvam for analysis').click()
    await page.locator('#proposal [lang=ta]').waitFor({timeout:3500})
    await page.getByRole('button',{name:'Confirm and save'}).click()
    await task.getByText(status,{exact:true}).waitFor({timeout:3500})
    if(await task.getByText('Complete task').count())throw Error('unresolved checklist')
  }
  for(const item of ['Bring ID','form by 4 PM']){
    await task.getByRole('checkbox',{name:new RegExp(item)}).click()
    await task.locator('input:checked').nth(item==='Bring ID'?0:1).waitFor({timeout:3500})
  }
  // The unclear first reply survives the new proposal until a human resolves it.
  if (await task.getByText('Complete task').count()) throw Error('Earlier obligation lost')
  await task.locator('.mc-outstanding').getByText('Send it soon').waitFor({timeout:3000})
  await task.getByRole('button',{name:'Mark resolved'}).click({timeout:3000})
  await task.getByText('Complete task').click({timeout:3000})
  await task.getByText('Completed',{exact:true}).waitFor()
  return 'PASS simulated model proposals through completion'
}
