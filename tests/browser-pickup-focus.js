// Offline browser demo. Choosing who collects and packing never tick the checklist.
async page=>{
  const failures=[],samples=[]
  page.setDefaultTimeout(3800)
  page.on('pageerror',e=>failures.push(e.name))
  page.on('request',r=>{if(['fetch','xhr','websocket'].includes(r.resourceType())||r.method()!=='GET')failures.push('service')})
  await page.emulateMedia({reducedMotion:'reduce'})
  const press=(name,area=page)=>area.getByRole('button',{name,exact:true}).press('Enter')
  const card=page.locator('#saved-0')
  const dialog=page.getByRole('dialog')
  const handoff=dialog.getByRole('button',{name:'Go to checklist'})
  const order=async(scope,query)=>scope.locator(query).evaluateAll(els=>els.filter(e=>e.offsetWidth).map(e=>e.textContent.trim()))
  for(const [w,h] of [[390,845],[320,568],[360,720],[430,870],[768,916],[1024,820],[1440,940],[1871,782]]){
    const expect=(state,label)=>{if(!state)failures.push(w+' '+label)}
    await page.clock.setFixedTime(new Date('2032-04-10T11:15:00+05:30'))
    await page.setViewportSize({width:w,height:h})
    await page.evaluate(()=>localStorage.clear())
    await page.goto(page.url().split('#')[0])
    await page.locator('#pickupLink').click()
    await page.locator('#pickupTry').click()
    await page.locator('#proposal select').last().waitFor()
    await page.evaluate(()=>document.fonts.ready)
    const approval=page.getByRole('button',{name:'Confirm and save'})
    const pos=await approval.boundingBox()
    if(h>=800)expect(pos.y+pos.height<=h,'save below fold')
    expect(!await card.count(),'saved on view')
    await approval.press('Enter')
    await card.waitFor()
    const actions=await order(card,'button')
    expect(actions[0]==='Check pickup','first action '+actions[0])
    const shape=await card.locator('.mc-next').boundingBox()
    expect(shape.height<225,'excess space above buttons '+shape.height)
    await press('Check pickup',card)
    const choose=dialog.getByLabel('Who are you collecting for?')
    await choose.waitFor()
    const bounds=await dialog.boundingBox(),menu=await choose.boundingBox()
    samples.push([w,Math.round(pos.y+pos.height),Math.round(menu.y+menu.height-bounds.y-bounds.height)])
    expect(menu.y+menu.height<=bounds.y+bounds.height,'collector below fold')
    await choose.selectOption('self')
    await dialog.getByLabel('original student ID').check()
    await dialog.getByLabel('I checked the source',{exact:false}).check()
    expect(!await handoff.isVisible(),'shortcut before saving')
    await press('Save pickup check')
    await dialog.getByText('Ready for pickup',{exact:true}).waitFor()
    expect(await handoff.isVisible(),'no way to continue after packing')
    if(!await handoff.isVisible()){
      await press('Close',dialog)
      continue
    }
    if(w===390){
      await choose.selectOption('proxy')
      expect(!await handoff.isVisible(),'shortcut after edit')
      await choose.selectOption('self')
      await press('Save pickup check')
      await dialog.getByText('Ready for pickup',{exact:true}).or(dialog.getByRole('alert').filter({hasText:/./})).waitFor()
      const problem=await dialog.locator('[role=alert]').textContent()
      if(problem)throw Error('Packing correction failed. '+problem+' '+failures.join(', '))
      await handoff.waitFor()
    }
    if(w===768){
      await page.clock.setFixedTime(new Date('2032-04-10T16:00:00+05:30'))
      await page.evaluate(()=>document.dispatchEvent(new Event('visibilitychange')))
      await dialog.getByText('Pickup window passed').waitFor()
      expect(!await handoff.isVisible(),'shortcut after closing')
      await press('Close',dialog)
      continue
    }
    await handoff.press('Enter')
    await dialog.waitFor({state:'detached'})
    const boxes=card.locator('input[data-checklist-step]')
    await card.locator('input[data-checklist-step]:focus').waitFor()
    expect(await boxes.first().evaluate(n=>document.activeElement===n&&n.getBoundingClientRect().top>=0&&n.getBoundingClientRect().bottom<=innerHeight),'first step focus')
    expect(await card.locator('.mc-step input:checked').count()===0,'packing checked a task')
    expect((await card.locator('.mc-step').nth(1).innerText()).includes('doesn’t apply'),'unclear conditional step')
    expect(!await card.locator('.mc-postmark').count(),'premature finish')
    for(let i=0;i<3;i++){
      await boxes.nth(i).press('Space')
      await card.locator('.mc-step input:checked').nth(i).waitFor()
    }
    expect(await card.locator('.mc-postmark').count()===0,'checklist completed task')
    await press('Complete task')
    await card.locator('.mc-postmark').waitFor()
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'overflow')
  }
  if(failures.length)throw Error(JSON.stringify({failures,samples}))
  return {result:'PASS explicit review, packing, expiry, focus and collection',samples}
}
