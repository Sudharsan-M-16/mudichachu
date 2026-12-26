// Fresh browser on the published project path. Exercise the HR sample without a server.
async page=>{
  page.setDefaultTimeout(5100)
  const fault=[]
  page.on('request',r=>{if(['fetch','xhr'].includes(r.resourceType())||r.method()!=='GET')fault.push('traffic')})
  page.on('pageerror',e=>fault.push(e.name))
  page.on('console',m=>{if(m.type()==='error')fault.push(m.text().slice(0,50))})
  const find=s=>page.locator(s)
  const hit=name=>page.getByRole('button',{name,exact:true}).click()
  const snap=async(name,width)=>{
    await page.evaluate(()=>document.fonts.ready)
    if(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1))throw Error('horizontal overflow '+name+width)
    await page.screenshot({path:'.playwright-cli/reply-'+name+width+'.png',animations:'disabled'})
  }
  const base=page.url().split('#')[0]
  await page.emulateMedia({reducedMotion:'reduce'})
  for(const width of [1440,1024,768,390,320]){
    const height=width<500?872:964
    await page.setViewportSize({width,height})
    await page.evaluate(()=>{
      localStorage.removeItem('mudichachu:desk:v1')
      localStorage.removeItem('mudichachu:demo:tasks:v2')
    })
    await page.goto(base+'#reply')
    await page.reload()
    await find('#replyParts details').last().waitFor()
    await find('#replyParts details summary').first().press('Enter')
    await find('#replyParts details summary').last().press('Enter')
    await find('#replyParts').getByText('Their commitment',{exact:true}).waitFor()
    await find('.reply-sheet').evaluate(e=>e.scrollIntoView({block:'center'}))
    await snap('roles-',width)
    if(await page.evaluate(()=>Object.keys(localStorage).some(x=>x.startsWith('mudichachu:'))))throw Error('article wrote history')
    if(width===768)await page.goto(base+'#leave')
    else await find('#reply [data-sample=leave]').click()
    await find('#panel').getByText('Planned leave',{exact:true}).waitFor()
    for(const op of ['inspect','confirm','approve','track'])await find('[data-op="'+op+'"]').click()
    await hit('Submit to simulated office →')
    await hit('Mark as seen')
    await hit('Use example')
    const field=find('#deskPane textarea')
    if((await field.inputValue()).split('\n').length!==3)throw Error('wrong template')
    await hit('Return simulated reply')
    await hit('Review reply in My Desk →')
    await hit('Review office checklist')
    await find('#proposal select').nth(2).waitFor()
    if((await find('#proposal select').evaluateAll(e=>e.map(x=>x.value))).join()!=='document,condition,promise')throw Error('role '+(await find('#proposal select').evaluateAll(e=>e.map(x=>x.value))).join())
    await snap('propose-',width)
    await hit('Confirm and save')
    await find('.mc-step-guide summary').click()
    const guide=find('.mc-step-guide')
    await guide.locator('strong[lang=ta]').last().waitFor()
    await guide.locator('select').selectOption('hi')
    await guide.locator('strong[lang=hi]').last().waitFor()
    await guide.evaluate(e=>e.scrollIntoView({block:'start'}))
    await snap('guide-',width)
    for(const n of [0,1]){
      await find('.mc-step input').nth(n).click()
      await find('.mc-step input:checked').nth(n).waitFor()
    }
    await hit('Review date')
    if(await page.getByLabel('Check again on').inputValue()!=='2034-05-07')throw Error('date')
    await hit('Save reminder date')
    await page.getByRole('button',{name:'Download reminder',exact:true}).waitFor()
    await page.reload()
    await page.getByRole('button',{name:'Download reminder',exact:true}).waitFor()
    await find('.mc-step input:not(:checked)').click()
    await find('.mc-step input:checked').nth(2).waitFor()
    await hit('Complete task')
    await find('#saved-0').getByText('Completed',{exact:true}).waitFor()
    if(fault.length)throw Error(JSON.stringify(fault))
  }
  return 'PASS HR, read-only reply, correction-free approval, 3 reviewed roles, Tamil, Hindi, 7 May reminder, recovery and completion at 1440/1024/768/390/320. No API requests.'
}
