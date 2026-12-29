// Public sample, one fictional browser. No provider or real staff account.
async page=>{
  const at=s=>page.locator(s)
  const click=name=>page.getByRole('button',{name,exact:true}).click()
  const check=(v,m)=>{if(!v)throw Error(m)}
  const errors=[]
  page.on('pageerror',e=>errors.push(e.name))
  page.on('request',r=>{if(r.method()!=='GET'||['fetch','xhr'].includes(r.resourceType()))errors.push('network')})
  page.setDefaultTimeout(4200)
  const openOffice=async()=>{
    await at('#menu').click()
    await at('#nav [data-view="Office Desk"]').click()
    await at('#taskDesk[data-office]').waitFor()
    check(!await at('#taskCount').isVisible(),'Private task count in office view')
    check(!await at('#taskStatus').innerText(),'Previous role status in office view')
    check(!await at('#deskEntry').isVisible(),'Private entry visible')
    check(!await at('#proposal').isVisible(),'Private review visible')
    check(!(await at('#experience').innerText()).includes('Private marker'),'Personal text in office view')
  }
  for(const width of [1440,390,320]){
    await page.setViewportSize({width,height:850})
    await page.evaluate(()=>localStorage.clear())
    await page.reload()
    await at('#taskDesk:not([inert])').waitFor()
    const note='I requested a bonafide certificate on 22 April 2033. My internship application deadline is 30 May 2033. I haven’t heard back yet. Can my sister pick it up?'
    await at('#capture').fill('Private marker for a separate request')
    await at('#taskAdd').click()
    await at('#saved-0').waitFor()
    await openOffice()
    check(!await at('#deskPane article').count(),'Unsubmitted task in office')
    await at('#backToTasks').click()
    await at('#newTask').click()
    await at('#capture').fill(note)
    await at('#taskDraft').click()
    const editor=at('.mc-compose:not([hidden]) textarea')
    const content=await editor.inputValue()
    check(/22 April 2033.*30 May 2033.*not received a reply.*May my sister/s.test(content),'Combined request lost')
    await click('Review message')
    await at('#proposal blockquote').waitFor()
    await openOffice()
    check(!await at('#deskPane article').count(),'Unapproved message in office')
    await at('#backToTasks').click()
    await click('Approve message')
    await click('Submit to simulated office →')
    const ticket=at('#deskPane .mc-office-entry')
    await ticket.waitFor()
    check(await ticket.count()===1&&!await at('#taskCount').isVisible(),'Mixed role counts after submission')
    check(await ticket.locator('blockquote').textContent()===content,'Office wording mismatch')
    check(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'Layout '+width)
    await page.screenshot({path:'.playwright-cli/roles-'+width+'.png'})
    await at('#backToTasks').click()
    check(await at('#taskCount').textContent()==='2','Missing personal tasks')
  }
  check(!errors.length,errors.join())
  return 'PASS private tasks, multi-intent follow-up, review and office scope at 1440, 390, 320'
}
