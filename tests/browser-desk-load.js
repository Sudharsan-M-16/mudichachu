// Personal offline server. A slow saved-task lookup must not swallow the first note.
async page=>{
  page.setDefaultTimeout(4000)
  const actions=[],errors=[]
  page.on('pageerror',e=>errors.push(e.name))
  const desk=page.locator('#taskDesk')
  const field=desk.locator('#capture')
  const save=desk.locator('#taskAdd')
  const split=desk.locator('#taskLines')
  for(const width of [360,1440,320]){
    await page.setViewportSize({width,height:810})
    const note='Ask about my bonafide.\nCheck which ID to bring.'
    let release,begin
    const pending=new Promise(resolve=>{release=resolve})
    const started=new Promise(resolve=>{begin=resolve})
    const count=actions.length
    await page.route('**/api/tasks',async route=>{
      const {op}=route.request().postDataJSON()
      actions.push(op)
      if(op==='list'){
        begin()
        await pending
        if(width===320&&actions.length===count+1)return route.fulfill({status:503,json:{error:'Offline. Refresh desk to try again.'}})
      }
      await route.continue()
    })
    try{
      await page.goto(page.url().split('#')[0])
      if(width===360)await page.locator('#openDesk').click()
      else await desk.locator(':scope > summary').press('Enter')
      await Promise.race([started,page.waitForTimeout(2200)])
      if(actions.length!==count+1)throw Error('missing task lookup')
      await desk.getByText('Loading saved tasks.',{exact:false}).waitFor()
      await field.scrollIntoViewIfNeeded()
      const rect=await field.boundingBox()
      await page.mouse.click(rect.x+22,rect.y+18)
      await page.keyboard.insertText(note)
      if(await field.inputValue()!==note)throw Error('First note lost during slow loading at '+width)
      if(!await save.isDisabled()||!await split.isDisabled())throw Error('writes available before loading')
      if(actions.length!==count+1)throw Error('unexpected write during load')
      release()
      await desk.locator('#taskLines:enabled').waitFor()
      if(!await field.evaluate(e=>e===document.activeElement)||await field.inputValue()!==note)throw Error('load displaced editing')
      if(width===320){
        await desk.getByText('Offline. Refresh desk to try again.').waitFor()
        if(actions.length!==count+1)throw Error('unexpected retry')
        await desk.locator('#refreshTasks').click()
        await desk.locator('#taskLines:enabled').waitFor()
        if(await field.inputValue()!==note)throw Error('refresh discarded unsaved input')
      }
      await split.click()
      await desk.getByLabel('Task name 1').waitFor()
      if(actions.slice(count).join(',')!==(width===320?'list,list,lines':'list,lines'))throw Error('unexpected requests')
      await desk.getByRole('button',{name:'Discard proposal'}).click()
      await desk.getByLabel('Task name 1').waitFor({state:'detached'})
    }finally{
      release()
      await page.unroute('**/api/tasks')
    }
  }
  if(errors.length)throw Error(errors.join(','))
  return 'PASS typing during delayed lookup, disabled writes, focus, recovery after 503, two-line review and discard on phone and desktop'
}
