async page=>{
  // Run only on the isolated, intentionally imperfect tests/reading_app.py.
  await page.setViewportSize({width:390,height:900})
  await page.locator('#taskDesk>summary').click()
  await page.locator('#capture').fill('Ask office and Check claim')
  await page.locator('#taskSplit').click()
  await page.getByRole('button',{name:'Confirm and save'}).click({timeout:3500})
  const task=page.locator('#tasks article').first()
  for(const [text,status] of [['Send it soon','Clarify'],['Bring ID and form by 4 PM','Action required']]){
    await task.locator('summary').filter({hasText:/Paste a reply|Add another reply/}).click()
    await task.getByRole('textbox',{name:'Office reply · one line per manual step'}).fill(text)
    await task.getByText('Share reply with Sarvam for analysis').click()
    const preview=page.locator('#proposal')
    if(status==='Clarify'){
      await preview.locator('[lang=ta]').waitFor({timeout:3500})
    }else{
      // The mock omits 4 PM in Tamil. Do not accept lost numbers or discard the source.
      await preview.getByText(/Tamil wording could not be verified/).waitFor({timeout:3500})
      if(await preview.locator('[lang=ta]').count()||await preview.locator('blockquote').innerText()!==text)
        throw Error('A wrong summary displaced the original')
    }
    await page.getByRole('button',{name:'Confirm and save'}).click()
    await task.getByText(status,{exact:true}).waitFor({timeout:3500})
    if(status==='Action required')await task.getByText(/Tamil summary withheld/).waitFor({timeout:3500})
    if(await task.getByText('Complete task').count())throw Error('unresolved checklist')
  }
  for(const item of ['Bring ID','form by 4 PM']){
    await task.getByRole('checkbox',{name:new RegExp(item)}).click()
    await task.locator('input:checked').nth(item==='Bring ID'?0:1).waitFor({timeout:3500})
  }
  // The unclear first reply survives the new proposal until a human resolves it.
  if (await task.getByText('Complete task').count()) throw Error('Earlier obligation lost')
  const carried=task.locator('.mc-outstanding .mc-meta-row')
  await carried.locator(':scope > span').filter({hasText:/^Send it soon$/}).waitFor({timeout:3000})
  await carried.locator('summary').click({timeout:3000})
  const evidence=carried.locator('blockquote')
  if(!await evidence.isVisible() || (await evidence.innerText())!=='Send it soon')
    throw Error('Earlier source is missing or replaced by the later reply')
  await carried.getByRole('button',{name:'Mark resolved'}).click({timeout:3000})
  await task.getByText('Complete task').click({timeout:3000})
  await task.getByText('Completed',{exact:true}).waitFor()
  // The second task receives a standalone arrival time. Show the labelled recovery twice.
  const remaining=page.locator('#tasks article').filter({hasText:'Check claim'})
  await remaining.locator('summary').filter({hasText:/Paste a reply/}).click({timeout:3000})
  const line='Please arrive at 9:45 AM.'
  await remaining.getByRole('textbox',{name:'Office reply · one line per manual step'}).fill(line)
  await remaining.getByText('Share reply with Sarvam for analysis').click()
  const preview=page.locator('#proposal')
  await preview.getByText(/AM or PM copied from the original/).waitFor({timeout:3500})
  if(await preview.locator('blockquote').innerText()!==line)throw Error('Original time lost')
  const clock='9:45 AM மணிக்கு வரவும்.'
  await preview.getByText(clock,{exact:true}).waitFor({timeout:3500})
  await preview.getByRole('button',{name:'Confirm and save'}).click({timeout:3500})
  await remaining.getByText(/Time copied from the original/).waitFor({timeout:3500})
  await remaining.getByText(clock,{exact:true}).waitFor({timeout:3500})
  return 'PASS simulated model proposals through completion'
}
