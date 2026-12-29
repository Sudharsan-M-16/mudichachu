// A real browser and student login. The disposable server replaces the paid service.
async(page,keys,attach)=>{
  const errors=[]
  let step='login',posts=0
  page.on('pageerror',e=>errors.push(e.name))
  page.on('request',r=>{
    if(r.url().endsWith('/api/desk/ask-voice'))posts++
    if(!r.url().startsWith('blob:')&&new URL(r.url()).origin!==new URL(page.url()).origin)errors.push('outside')
  })
  const button=(scope,name)=>scope.getByRole('button',{name,exact:true})
  const card=page.locator('#saved-0')
  const dialog=page.getByRole('dialog')
  page.setDefaultTimeout(4800)
  await page.setViewportSize({width:390,height:844})
  try{
    const key=page.locator('#accessKey')
    await key.fill(keys[0])
    await key.press('Enter')
    await key.waitFor({state:'hidden'})
    step='save'
    for(const id of ['extract','confirm','reviewed','approve','track'])await page.locator('#'+id).click()
    await button(card,'Ask my desk').click()
    step='voice'
    const panel=dialog.locator('.voice-pilot')
    const distinct=await panel.locator('summary').evaluate(el=>{
      const style=getComputedStyle(el)
      return style.color!==style.backgroundColor
    })
    if(!distinct)throw Error('hidden voice option')
    await panel.locator('summary').click()
    const turn=button(panel,'Use one voice turn')
    const check=panel.getByLabel(/I listened/)
    const clip=panel.locator('input[type=file]')
    if(!await turn.isDisabled()||!await check.isDisabled())throw Error()
    await attach(clip)
    await panel.locator('audio').evaluate(el=>el.play())
    await check.check()
    if(!await turn.isDisabled()||posts)throw Error()
    const consent=panel.getByLabel(/Everyone recorded/)
    await consent.check()
    if(await turn.isDisabled())throw Error()
    await attach(clip)
    if(await check.isChecked()||await consent.isChecked()||!await turn.isDisabled())throw Error()
    await panel.locator('audio').evaluate(el=>el.play())
    await check.check()
    await consent.check()
    step='suggest'
    await turn.click()
    const suggestion=dialog.locator('.ask-route')
    await suggestion.waitFor()
    const input=dialog.getByRole('textbox',{name:'Your question'})
    if(await input.inputValue()!=='Would I waste the bus fare?'||await dialog.locator('.ask-answer').count())throw Error()
    if(await page.evaluate(()=>document.querySelector('dialog[open]').scrollWidth>document.querySelector('dialog[open]').clientWidth+1))throw Error('overflow')
    await button(suggestion,'Can I go today?').click()
    if(await input.inputValue()!=='Can I go today?'||await dialog.locator('.ask-answer').count())throw Error()
    await button(dialog,'Ask').click()
    step='answer'
    const answer=dialog.locator('.ask-answer')
    await answer.getByText('There is no confirmed pickup for this task.',{exact:true}).waitFor()
    if(await answer.getAttribute('data-state')!=='unknown'||posts!==1)throw Error()
    await button(dialog,'Close').click()
    step='reload'
    await page.reload()
    await key.waitFor({state:'hidden'})
    step='reopen'
    await page.locator('#openDesk').click()
    await button(card,'Ask my desk').click()
    await dialog.waitFor()
    step='spent'
    if(await dialog.locator('.ask-answer,.ask-route').count())throw Error()
    if(await dialog.locator('input[type=file]').count()||posts!==1||errors.length)throw Error()
    return 'PASS issued seats, single simulated question, playback, consent reset, review, local answer, no repeat'
  }catch(e){throw Error('account-stage='+step+(e.name==='TimeoutError'?'-timeout':'-check'))}
}
