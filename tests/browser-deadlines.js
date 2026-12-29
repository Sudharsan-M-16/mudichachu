// Built Pages sample. Fresh disposable browser. This path never submits a task.
async page=>{
  const errors=[]
  page.setDefaultTimeout(4000)
  page.on('pageerror',e=>errors.push(e.message))
  page.on('request',r=>{
    if(['xhr','fetch'].includes(r.resourceType())||r.method()!=='GET')errors.push(r.method())
  })
  await page.emulateMedia({reducedMotion:'reduce'})
  const at=s=>page.locator(s)
  const shortcut=at('#tryDeadline')
  const requireThat=(x,why)=>{if(!x)throw Error(why)}
  requireThat(await shortcut.count()===1,'Missing direct comparison on the desk')
  await page.setViewportSize({width:390,height:844})
  const back=()=>at('.tool-head a').first().click()
  await at('#menu').click();await at('nav a[href="#how"]').click()
  await at('#next').focus()
  for (const label of ['Check the source','In your words','Ready for review','Bonafide certificate']){
    await page.keyboard.press('Enter')
    requireThat((await at('#snippet').innerText()).includes(label),'Missing preview '+label)
  }
  await back()
  await shortcut.waitFor()
  await shortcut.focus()
  await page.keyboard.press('Enter')
  await at('#panel [data-op=notice]').waitFor()
  requireThat(await at('#current').evaluate(x=>x===document.activeElement),'Focus must enter the example')
  requireThat(page.url().endsWith('#deadlines'),'Missing shareable address')
  const compare=async()=>{
    const panel=await at('#panel').innerText()
    for (const value of ['15 April 2032','12 April 2032','18 March 2032','Three days']) requireThat(panel.includes(value),value)
    requireThat(!await at('[data-op=confirm],[data-op=copy],[data-op=approve]').count(),'Missing decision gate')
  }
  await compare()
  requireThat(!await page.evaluate(()=>localStorage.getItem('mudichachu:desk:v1')),'Visiting must not save a decision')
  await page.reload()
  await at('#panel [data-op=mine]').waitFor()
  await compare()
  for(const width of [1440,1280,1024,768,390,360,320]){
    await page.setViewportSize({width,height:880})
    requireThat(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'Overflow '+width)
    for(const name of ['notice','mine']){
      const b=await at('[data-op='+name+']').boundingBox()
      requireThat(b.width>=44&&b.height>=44&&b.x>=0&&b.x+b.width<=width,'Button '+name+' '+width)
    }
  }
  await at('[data-op=notice]').focus()
  await page.keyboard.press('Enter')
  await at('[data-op=confirm]').waitFor()
  const before=await page.evaluate(()=>localStorage.getItem('mudichachu:desk:v1'))
  await page.reload()
  await at('[data-op=confirm]').waitFor()
  await back()
  await at('[data-sample=expense]').click()
  await back()
  await shortcut.click()
  const facts=await at('#panel').innerText()
  requireThat(facts.includes('12 April 2032')&&facts.includes('18 March 2032'),'Lost date role or decision')
  requireThat(!!before&&before===await page.evaluate(()=>localStorage.getItem('mudichachu:desk:v1')),'Re-entry rewrote history')
  requireThat(!await at('[data-op=mine],[data-op=copy]').count(),'Skipped or rewound review')
  await at('[data-op=reset]').click()
  await back()
  await shortcut.click()
  await at('[data-op=mine]').click()
  requireThat((await at('#panel').innerText()).includes('15 April 2032'),'Cannot choose spoken date')
  for(const action of ['confirm','approve','track']){
    await at('[data-op='+action+']').focus()
    await page.keyboard.press('Enter')
  }
  await at('#saved-0').waitFor()
  requireThat(await at('#saved-0').evaluate(x=>x===document.activeElement),'Focus must follow the approved copy to My Desk')
  requireThat(page.url().endsWith('#experience'),'Refresh would return to the editor instead of the desk')
  requireThat(!await at('#firstFlight').isVisible(),'Tracking a reviewed request must open the task list')
  await page.reload()
  await at('#saved-0').waitFor()
  requireThat(await at('#deskTasks article').count()===1,'Unexpected duplicate')
  requireThat(!errors.length,errors.join(', '))
  return 'PASS shortcut preview, direct entry, keyboard, independent choices, 7 widths, reload, no writes on entry or provider traffic'
}
