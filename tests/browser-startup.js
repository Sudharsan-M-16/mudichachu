// Run against the personal offline server. Delay feature discovery deterministically.
async page=>{
  page.setDefaultTimeout(4200)
  await page.setViewportSize({width:390,height:850})
  const failures=[]
  page.on('pageerror',e=>failures.push(e.name))
  const desk=page.locator('#taskDesk')
  const source=page.locator('#source')
  let release,started
  const pending=new Promise(resolve=>{release=resolve})
  const requested=new Promise(resolve=>{started=resolve})
  await page.route('**/api/capabilities',async route=>{
    started()
    await pending
    await route.fulfill({status:503,json:{error:'Unavailable'}})
  })
  await page.reload({waitUntil:'domcontentloaded'})
  await requested
  const premature=await desk.isVisible()||await page.locator('#openDesk').isVisible()||
    await page.locator('#noticeLab').isVisible()
  release()
  await source.waitFor()
  if(premature)throw Error('Task controls appeared before the request and displaced the reading position')
  if(await page.locator('#capDrawer').isVisible())throw Error('No provider report was loaded')
  if(!(await source.isEditable()))throw Error('Offline input unavailable')
  await page.locator('#openDesk').click()
  await desk.locator('textarea').first().waitFor()
  if(failures.length)throw Error(failures.join(','))
  return 'PASS delayed lookup, no premature controls, offline fallback and desk navigation'
}
