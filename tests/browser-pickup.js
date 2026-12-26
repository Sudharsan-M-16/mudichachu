// Two local profiles. The fictional office day is inside the fixture request's dates.
async (page,keys)=>{
  const other=await page.context().browser().newContext({viewport:{width:1280,height:910},reducedMotion:'reduce'})
  const office=await other.newPage()
  const hit=(p,name)=>p.getByRole('button',{name,exact:true}).click()
  const see=(p,text)=>p.getByText(text,{exact:true}).filter({visible:true}).first().waitFor()
  const card=page.locator('#saved-0')
  const dialog=page.getByRole('dialog')
  const faults=[]
  let step='sign-in'
  const capture=async(p,name)=>{
    if(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1))throw Error('overflow')
    await p.screenshot({path:'.playwright-cli/collection-'+name+'.png',animations:'disabled'})
  }
  const receive=async()=>{
    await page.reload()
    await page.locator('#openDesk').click()
    await hit(page,'Review office checklist')
    await hit(page,'Confirm and save')
  }
  const send=async()=>{
    await office.getByLabel('Decision',{exact:true}).selectOption('resolved')
    await hit(office,'Preview reply')
    await hit(office,'Share reply with student')
    await see(office,'Awaiting student review')
  }
  try{
    await page.setViewportSize({width:390,height:900})
    await office.goto(page.url())
    for(const [i,p] of [page,office].entries()){
      p.setDefaultTimeout(4800)
      p.on('pageerror',e=>faults.push(e.name))
      p.on('request',r=>{if(new URL(r.url()).origin!==new URL(page.url()).origin)faults.push('outside')})
      await p.clock.setFixedTime(new Date('2027-01-07T11:10:00+05:30'))
      const field=p.locator('#accessKey')
      await field.fill(keys[i])
      await field.press('Enter')
      await field.waitFor({state:'hidden'})
    }
    step='approval'
    for(const id of ['extract','confirm','reviewed','approve','track'])await page.locator('#'+id).click()
    await hit(page,'Review office submission')
    await hit(page,'Submit to north')
    await card.getByText(/Shared with north/).first().waitFor()
    step='office'
    await hit(office,'Refresh inbox')
    await hit(office,'Mark as seen')
    const field=office.getByLabel('Office reply',{exact:true})
    await field.fill('Bring your original student ID.\nCollect your certificate at Window 3 on 7 January 2027.')
    await send()
    step='missing-hours'
    await receive()
    await page.locator('#taskSearch').fill('Window 3')
    await page.locator('#taskCategoryFilter').selectOption('clarify')
    await card.getByText(/Clarification needed · Check the collection hours/).waitFor()
    await page.locator('#taskSearch').clear()
    await page.locator('#taskCategoryFilter').selectOption('all')
    await hit(page,'Check pickup')
    await see(dialog,'Hours missing')
    const summary=dialog.locator('.bag-evidence summary')
    if(await summary.evaluate(el=>getComputedStyle(el).color===getComputedStyle(el).backgroundColor))throw Error('contrast')
    await summary.click()
    await dialog.locator('blockquote').first().waitFor()
    await summary.click()
    await capture(page,'missing')
    if(!await dialog.getByText('What are the pickup hours on 7 January 2027 at Window 3?').count())throw Error('date')
    await dialog.getByText('Ask in தமிழ் or हिन्दी',{exact:true}).click()
    const askLang=dialog.getByLabel('Question language')
    await askLang.selectOption('hi')
    await dialog.getByText('7 January 2027 · Window 3 — किस समय आना है?',{exact:true}).waitFor()
    await askLang.selectOption('ta')
    const tamil='7 January 2027 · Window 3 — எந்த நேரத்தில் வரலாம்?'
    await dialog.getByText(tamil,{exact:true}).waitFor()
    await dialog.getByText(tamil,{exact:true}).evaluate(e=>e.scrollIntoView({block:'center'}))
    await capture(page,'tamil')
    await hit(dialog,'Edit this wording')
    const q=card.getByLabel('Your question')
    await q.waitFor()
    if(await q.inputValue()!==tamil)throw Error('draft')
    await q.fill(tamil+' நன்றி.')
    await hit(card,'Preview question')
    await page.locator('#proposal blockquote').filter({hasText:tamil+' நன்றி.'}).waitFor()
    await hit(page,'Share this question')
    await card.getByText('Shared with north · received',{exact:false}).first().waitFor()
    step='structured-answer'
    await hit(office,'Refresh inbox')
    await office.locator('.office-detail blockquote').filter({hasText:tamil+' நன்றி.'}).waitFor()
    await hit(office,'Mark as seen')
    await office.getByText('Start from a reply template',{exact:true}).click()
    await office.getByText('Set collection details',{exact:true}).click()
    const window=office.locator('.mc-window')
    await window.getByLabel('Collection point').fill('Window 3')
    await window.getByLabel('Pickup date').fill('2027-01-07')
    await window.getByLabel('From · IST').fill('10:00')
    await window.getByLabel('Until · IST').fill('13:00')
    await window.getByLabel('Required item').selectOption('original')
    await window.getByRole('checkbox').check()
    await capture(office,'instructions')
    await hit(office,'Insert pickup instructions')
    if(!(await field.inputValue()).includes('from 10 AM to 1 PM.'))throw Error('hours')
    await send()
    step='packing'
    await receive()
    const changes=card.locator('.mc-changes')
    await changes.locator('summary').click()
    await see(changes,'Repeated in the reply')
    await see(changes,'Compare the wording')
    await changes.getByText(/from 10 AM to 1 PM/).first().waitFor()
    await changes.evaluate(e=>e.scrollIntoView({block:'start'}))
    await capture(page,'comparison')
    await changes.locator('summary').click()
    await hit(page,'Check pickup')
    await dialog.getByLabel('Who are you collecting for?').selectOption('self')
    await dialog.getByLabel('original student ID').check()
    await dialog.getByLabel('I checked the source',{exact:false}).check()
    await hit(page,'Save pickup check')
    await see(dialog,'Ready for pickup')
    await capture(page,'ready')
    await hit(page,'Close')
    if(await card.locator('.mc-step input:checked').count())throw Error('false closure')
    step='history'
    for(let i=0;i<2;i++){
      await card.getByRole('button',{name:'Superseded',exact:true}).first().click()
      await hit(card,'Confirm replacement')
    }
    for(let i=0;i<3;i++){
      await card.locator('.mc-step input').nth(i).click()
      await card.locator('.mc-step input:checked').nth(i).waitFor()
    }
    await hit(card,'Complete task')
    await see(card,'Completed')
    await page.reload()
    await page.locator('#openDesk').click()
    await see(card,'Completed')
    if(faults.length)throw Error('unexpected requests')
    return 'PASS issued seats, missing hours, revised pickup, user checks and explicit completion'
  }catch(e){
    throw Error('account-stage='+step+(e.name==='TimeoutError'?'-timeout':'-check'))
  }finally{await other.close()}
}
