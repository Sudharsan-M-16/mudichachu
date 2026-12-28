async page=>{
  const faults=[]
  page.setDefaultTimeout(3000)
  page.on('pageerror',error=>faults.push(error.message))
  page.on('request',r=>{if(r.method()!=='GET'||['xhr','fetch'].includes(r.resourceType()))faults.push(r.method())})
  const at=s=>page.locator(s)
  const check=(ok,msg)=>{if(!ok)throw Error(msg)}
  await page.emulateMedia({reducedMotion:'reduce'})
  const note='I asked for my bonafide last Friday. Internship closes tomorrow. Can my sister collect it?'
  for(const width of [1440,390,320]){
    await page.setViewportSize({width,height:width===320?640:860})
    await page.evaluate(()=>localStorage.clear())
    await page.reload()
    await at('#taskDesk:not([inert])').waitFor()
    await page.evaluate(()=>document.fonts.ready)
    const shot=async name=>{
      check(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'Overflow '+name+' '+width)
      await page.screenshot({path:'.playwright-cli/finish-'+name+'-'+width+'.png',animations:'disabled'})
    }
    await shot('start')
    await at('#taskDraft').click()
    check(await at('#emptyTip').isVisible()&&!await at('#saved-0').count(),'Empty note created a task')
    await at('#useSuggestion').click()
    check(await at('#capture').inputValue()==='I asked for my bonafide last week. Still no reply.','Suggestion missing')
    check(!await at('#saved-0').count(),'Suggestion saved without permission')
    check(!await at('.mc-switch').isVisible()&&!await at('#pickup').isVisible(),'Staff tools or ticket shown on first visit')
    await at('#capture').fill(note)
    await at('#taskDraft').click()
    const editor=at('#saved-0 .mc-compose')
    await editor.waitFor()
    check(await editor.locator('input[type=text]').evaluate(e=>e===document.activeElement),'Draft missing focus')
    const body=await editor.locator('textarea').inputValue()
    check(body.includes('last Friday')&&body.includes('tomorrow')&&body.includes('May my sister collect it on my behalf?'),'Wrong follow-up')
    check(await at('#saved-0').getByText(note,{exact:true}).first().isVisible(),'Source hidden')
    await shot('draft')
    await editor.getByText('Review message').click()
    const date=editor.locator('input[type=date]')
    check(await date.evaluate(el=>el===document.activeElement && !el.value),'Date inferred or focus lost')
    check(!await at('#proposal blockquote').count(),'Reviewed relative date')
    await date.fill('2032-04-12')
    await editor.getByText('Use this date').click()
    const corrected=body.replace('closes tomorrow','closes on 12 April 2032')
    check(corrected!==body && await editor.locator('textarea').inputValue()===corrected,'Incorrect date substitution')
    await editor.getByText('Review message').click()
    await at('#proposal blockquote').waitFor()
    await at('#proposal summary').click()
    check(await at('#proposal').getByText(note,{exact:true}).isVisible(),'Review lacks the original note')
    check((await at('#proposal blockquote').textContent())===corrected,'Review differs')
    await at('#proposal').getByText('Edit message').click()
    await editor.locator('textarea').fill('Can I collect it myself instead?')
    await editor.getByText('Review message').click()
    await at('#proposal').getByText('Can I collect it myself instead?').waitFor()
    await shot('review')
    await at('#proposal').getByText('Approve message').click()
    await at('#saved-0').getByText('Submit to simulated office →').waitFor()
    await at('#menu').click()
    await at('#nav [data-view="Office Desk"]').click()
    check(await at('#deskPane article').count()===0,'Approval contacted office')
    await at('#myDesk').click()
    await at('#saved-0').waitFor()
    await shot('saved')
  }
  for(const [text,follow,redact] of [
    ['I submitted my travel claim for ₹817.50?',false],
    ['Naan last Tuesday bonafide ketten?',false],
    ['I wonder whether I submitted my hostel application.',false],
    ['I need a bonafide. Leave out my verification code 504826.',false,true],
    ['I submitted my travel reimbursement claim for ₹3,681.75. Any update?',true],
  ]){
    await page.evaluate(()=>localStorage.clear())
    await page.reload()
    await at('#capture').fill(text)
    await at('#taskDraft').click()
    await at('.mc-compose').waitFor()
    check((await at('.mc-compose h4').textContent()==='Your follow-up')===follow,'History changed')
    const body=await at('.mc-compose textarea').inputValue()
    check(redact?body==='':body.includes(follow?'₹3,681.75':text),'Unexpected wording')
    await at('.mc-compose').getByText('Back').click()
    if(follow)check(await at('#saved-0 .mc-meta-row').getByText('Finance',{exact:true}).isVisible(),'Wrong category')
  }
  check(!faults.length,faults.join())
  return 'PASS three widths, one-action follow-up, preserved source, separate edit, approval and handoff'
}
