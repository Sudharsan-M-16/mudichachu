// Real public request and reviewed source, no account or service requests.
async page=>{
  page.setDefaultTimeout(4500)
  const at=s=>page.locator(s), errors=[]
  page.on('pageerror',e=>errors.push(e.name))
  page.on('request',r=>{if(r.method()!=='GET'||['xhr','fetch','websocket'].includes(r.resourceType()))errors.push('network')})
  if(!await at('#pickupTry').count())throw Error('Only use the public sample')
  const click=name=>page.getByRole('button',{name,exact:true}).click()
  const task=at('#saved-0')
  const source=['Keep your original payment receipt.','The deposit is ₹975.','Report to Window 6.','Doors close at 4:30 PM.','Apply with a signed form.']
  await at('#capture').fill('Ask about the art lab')
  await at('#taskAdd').click()
  await task.getByText('Paste a reply',{exact:true}).click()
  await task.getByLabel('Office reply · one line per manual step').fill(source.join('\n'))
  await click('Preview manual checklist')
  await click('Confirm and save')
  const panel=task.locator('.mc-find')
  await panel.locator(':scope > summary').press('Enter')
  const state=()=>page.evaluate(()=>JSON.stringify({...localStorage}))
  const before=await state()
  const query=panel.getByLabel('Question or phrase')
  const cases=[['How much do I pay?',1],['What amount is due?',1],['எந்த கவுண்டர்?',2],['कितने बजे?',3],['What colour is the form?',-1]]
  for(const width of [1440,390,320]){
    await page.setViewportSize({width,height:824})
    for(const [prompt,line] of cases){
      await query.fill(prompt)
      if(await panel.locator('mark').count())throw Error('Stale evidence')
      await query.press('Enter')
      if(line<0){
        await panel.getByText(/No clear word match/).waitFor()
        await panel.getByText('Read the originals').click()
      }else{
        await panel.locator('mark').getByText(source[line],{exact:true}).waitFor()
      }
      if(await panel.locator('mark').count()!==Number(line>=0))throw Error('Unexpected highlight')
      for(const text of source)await panel.getByText(text,{exact:true}).waitFor()
      if(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1))throw Error('Overflow')
    }
  }
  if(errors.length||before!==await state())throw Error('Unexpected side effect')
  return 'PASS 15 source lookups, original wording visible, no task changes at 1440/390/320'
}
