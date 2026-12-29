// Disposable public sample. The same word can denote two different days.
async page=>{
  const at=selector=>page.locator(selector)
  const check=(ok,message)=>{if(!ok)throw Error(message)}
  const issues=[]
  page.on('pageerror',error=>issues.push(error.message))
  page.on('request',r=>{
    if(r.method()!=='GET'||['xhr','fetch'].includes(r.resourceType()))issues.push(r.resourceType())
  })
  page.on('websocket',()=>issues.push('socket'))
  page.setDefaultTimeout(6000)
  await page.emulateMedia({reducedMotion:'reduce'})
  const original='எனக்கு போனஃபைடு சான்றிதழின் ஒரு அசலும் இரண்டு நகல்களும் வேண்டும்.'
  const editor=at('#saved-0 .mc-compose')
  const subject=editor.locator('input[type=text]')
  const body=editor.locator('textarea')
  const review=editor.getByText('Review message')
  const date=editor.locator('input[type=date]')
  const proposal=at('#proposal')
  const start=async()=>{
    await page.evaluate(()=>{
      localStorage.clear()
      history.replaceState(null,'',location.pathname+location.search)
    })
    await page.reload()
    await at('#capture').fill(original)
    await at('#taskDraft').click()
    await editor.waitFor()
  }
  const widths=[1440,390,320]
  for(const width of widths){
    await page.setViewportSize({width,height:width===320?640:844})
    await start()
    const request=await body.inputValue()
    check(request.includes('one original and two photocopies'),'Quantities lost')
    await subject.fill('நாளை விண்ணப்பம்')
    await body.fill('कल आवेदन दिया। कल आऊँ?')
    for(const [phrase,iso,field,expected] of [
      ['நாளை','2032-04-14',subject,'14 ஏப்ரல் 2032 விண்ணப்பம்'],
      ['कल','2032-04-12',body,'12 अप्रैल 2032 आवेदन दिया। कल आऊँ?'],
      ['कल','2032-04-14',body,'12 अप्रैल 2032 आवेदन दिया। 14 अप्रैल 2032 आऊँ?']
    ]){
      await review.click()
      check(await date.evaluate(e=>e===document.activeElement&&!e.value),'Inferred date or lost focus')
      check((await editor.locator('.exact-date label').innerText()).includes(phrase),'Wrong date prompt')
      check(!await proposal.locator('blockquote').count(),'Premature review')
      check(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'Date overflow '+width)
      await date.fill(iso)
      await editor.getByText('Use this date').click()
      check(await field.inputValue()===expected&&await field.evaluate(e=>e===document.activeElement),'Replacement or focus lost')
    }
    const corrected=await body.inputValue()
    await review.click()
    await proposal.locator('summary').click()
    check(await proposal.locator('.mc-original p').innerText()===original,'Original overwritten')
    check(await proposal.locator('blockquote').textContent()===corrected,'Review changed')
    await proposal.getByText('Approve message').click()
    await at('#saved-0').getByText('Submit to simulated office →').click()
    await page.getByRole('button',{name:'Mark as seen'}).waitFor()
    const shared=await at('#deskPane').innerText()
    check(shared.includes(corrected)&&!shared.includes(original)&&!shared.includes(request),'Office received the wrong message')
  }
  check(!issues.length,issues.join(', '))
  return {widths,clarifications:9,approvedMessages:3,issues}
}
