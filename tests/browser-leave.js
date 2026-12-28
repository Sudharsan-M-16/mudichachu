// Disposable offline office. No transcription, uploaded documents or outside requests.
async (page,keys)=>{
  const other=await page.context().browser().newContext({viewport:{width:1280,height:920},reducedMotion:'reduce'})
  const office=await other.newPage()
  let step='signin'
  const button=(p,name)=>p.getByRole('button',{name,exact:true})
  const hit=(p,name)=>button(p,name).click()
  const faults=[]
  const shot=async(p,tag)=>{
    if(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1))throw Error('layout')
    await p.screenshot({path:'.playwright-cli/leave-'+tag+'.png',animations:'disabled'})
  }
  const task=page.locator('#saved-0')
  const toggle=async(p,match)=>{
    const summary=p.locator('summary').filter({hasText:match}).first()
    await summary.waitFor()
    if(!await summary.evaluate(s=>s.parentElement.open))await summary.click()
  }
  try{
    await page.setViewportSize({width:390,height:858})
    await office.goto(page.url())
    const host=new URL(page.url()).origin
    if(!['http://127.0.0.1:8001','https://office.test'].includes(host))throw Error('test origin')
    for(const [i,p] of [page,office].entries()){
      p.setDefaultTimeout(5200)
      p.on('pageerror',()=>faults.push('exception'))
      p.on('response',r=>{if(r.status()>=400)faults.push('response')})
      p.on('request',r=>{if(!r.url().startsWith(host+'/'))faults.push('network')})
      const login=p.locator('#accessKey')
      await login.fill(keys[i])
      await login.press('Enter')
      await login.waitFor({state:'hidden'})
    }
    step='office-ready'
    await office.getByText(/No requests yet/).waitFor()
    step='office-contrast'
    const notice=office.locator('.mc-notice-proof>summary')
    if(!await notice.evaluate(n=>getComputedStyle(n).color!==getComputedStyle(n).backgroundColor))throw Error('label')
    await notice.press('Enter')
    await office.getByLabel('Notice or reply draft').waitFor()
    await notice.press('Enter')
    step='draft'
    await page.locator('#example').selectOption({label:'HR · Planned leave'})
    await page.locator('#extract').click()
    await page.locator('#confirm').click()
    await page.locator('#speak').click()
    await page.locator('#readback [lang=ta]').filter({hasText:'மருத்துவ'}).waitFor()
    await shot(page,'request')
    for(const id of ['reviewed','approve','track'])await page.locator('#'+id).click()
    await task.getByText('HR',{exact:true}).first().waitFor()
    await hit(page,'Review office submission')
    await hit(page,'Submit to north')
    await task.getByText('Shared with north',{exact:false}).first().waitFor()
    step='follow'
    await toggle(task,'reminder or deadline')
    await task.getByLabel('Check again on').fill('2026-02-02')
    await hit(task,'Save reminder date')
    await toggle(task,'Review a follow-up')
    const question=task.getByLabel('Your question')
    if(!(await question.inputValue()).includes('right desk'))throw Error('missing cue')
    const request='Can you confirm which form to bring?'
    await question.fill(request)
    await hit(task,'Preview follow-up')
    await page.locator('#proposal').getByText(request,{exact:true}).waitFor()
    await shot(page,'preview')
    await hit(page,'Share this follow-up')
    await task.getByText('Revision 2',{exact:false}).first().waitFor()
    if(await button(page,'Download reminder').count())throw Error('old reminder')
    step='office'
    await hit(office,'Refresh inbox')
    await office.locator('.office-detail blockquote').filter({hasText:request}).waitFor()
    await hit(office,'Mark as seen')
    await office.getByLabel('Decision',{exact:true}).waitFor()
    step='handover'
    const shift=office.locator('.mc-shift')
    for(const width of [390,1280]){
      await office.setViewportSize({width,height:920})
      await toggle(office,'Shift handover')
      await shift.getByText('Answer the latest question',{exact:true}).waitFor()
      await shift.getByText(request,{exact:true}).waitFor()
      await shot(office,'handover-'+width)
      await shift.getByRole('button',{name:/Open request/}).press('Enter')
      if(!await office.locator('.office-detail').evaluate(n=>n===document.activeElement))throw Error('focus')
    }
    step='template'
    // The separate notice scratchpad also has templates, even when collapsed.
    const detail=office.locator('.office-detail')
    await toggle(detail,'Start from a reply template')
    await hit(detail,'HR · signed form')
    const field=office.getByLabel('Office reply')
    if(!(await field.inputValue()).includes('leave form'))throw Error('template')
    await field.fill('Please bring the signed leave form.\nIf the dates change, contact the office.\nWe will respond by the 18th of March, 2033.')
    step='preview'
    await hit(office,'Preview reply')
    await office.evaluate(()=>scrollTo(0,0))
    await shot(office,'review')
    await hit(office,'Share reply with student')
    await office.getByText('Awaiting student review',{exact:true}).waitFor()
    step='ownership'
    await toggle(office,'Shift handover')
    await shift.getByText('Awaiting review of the office reply',{exact:true}).waitFor()
    if(await shift.locator('blockquote').count())throw Error('old question')
    await shift.locator('summary').click()
    step='student'
    await page.reload()
    await page.locator('#openDesk').click()
    await hit(page,'Review office checklist')
    const roles=page.locator('#proposal select')
    await roles.first().waitFor()
    const results=await roles.evaluateAll(fields=>fields.map(x=>x.value))
    if(results.join()!=='document,condition,promise')throw Error('incorrect role')
    await hit(page,'Confirm and save')
    step='language'
    await toggle(task,'Understand each step')
    const guide=task.locator('.mc-step-guide')
    await guide.locator('strong[lang=ta]').last().waitFor()
    if(await guide.locator('blockquote').count()!==3)throw Error('no originals')
    await guide.evaluate(e=>e.scrollIntoView({block:'start'}))
    await shot(page,'tamil')
    await guide.locator('select').selectOption('hi')
    await guide.locator('strong[lang=hi]').last().waitFor()
    await guide.evaluate(e=>e.scrollIntoView({block:'start'}))
    await shot(page,'hindi')
    if(await button(page,'Review date').count())throw Error('conditional date offered early')
    step='promise'
    for(const index of [0,1]){
      await task.locator('.mc-step input').nth(index).click()
      await task.locator('.mc-step input:checked').nth(index).waitFor()
    }
    await hit(task,'Review date')
    if(await task.getByLabel('Check again on').inputValue()!=='2033-03-19')throw Error('ordinal')
    await shot(page,'check')
    await hit(task,'Save reminder date')
    await button(task,'Download reminder').waitFor()
    await page.reload()
    await page.locator('#openDesk').click()
    await button(task,'Download reminder').waitFor()
    await toggle(task,'Change reminder or deadline')
    if(await task.getByLabel('Check again on').inputValue()!=='2033-03-19')throw Error('persistence')
    if(faults.length||await button(task,'Complete task').count())throw Error('invalid path')
    return 'PASS issued seats, HR request, reviewed follow-up, staff handover, staff template, conditional obligations, Tamil and Hindi step guide, ordinal and reminder recovery'
  }catch(e){throw Error('account-stage='+step+(e.name==='TimeoutError'?'-timeout':'-check'))}
  finally{await other.close()}
}
