// Two independent profiles. Never print, store, screenshot or trace a raw link.
async (page,keys,attachWave)=>{
  const visitor=await page.context().browser().newContext({viewport:{width:390,height:850},reducedMotion:'reduce'})
  const guest=await visitor.newPage()
  const hit=(p,name)=>p.getByRole('button',{name,exact:true}).click()
  const faults=[]
  let step='login'
  const photo=async(p,label)=>{
    if(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth||!!location.hash))throw Error()
    await p.screenshot({path:'.playwright-cli/link-'+label+'.png',animations:'disabled'})
  }
  try{
    page.setDefaultTimeout(5500)
    guest.setDefaultTimeout(5500)
    for(const p of [page,guest])p.on('pageerror',()=>faults.push('js'))
    guest.on('request',r=>{
      const u=new URL(r.url())
      if(u.hash||u.search||u.origin!==new URL(page.url()).origin)faults.push('network')
      if(u.pathname.startsWith('/api/')&&!['/api/reply/open','/api/reply/answer'].includes(u.pathname))faults.push('path')
    })
    await page.setViewportSize({width:1280,height:940})
    const login=page.locator('#accessKey')
    await login.fill(keys[0])
    await login.press('Enter')
    await login.waitFor({state:'hidden'})
    for(const id of ['extract','confirm','reviewed','approve','track'])await page.locator('#'+id).click()
    step='permission'
    const panel=page.locator('#saved-0')
    await panel.getByText('Get a private reply link',{exact:true}).click()
    const agree=panel.getByRole('checkbox',{name:/share the exact/})
    await agree.check()
    await panel.getByRole('checkbox',{name:/Allow a voice/}).check()
    if(await agree.isChecked())throw Error('agreement not reset')
    await agree.check()
    await hit(panel,'Create one-use link')
    const secret=panel.locator('.link-result input')
    await secret.waitFor()
    const dest=await secret.inputValue()
    if(!/reply\.html#[a-zA-Z0-9_-]{43}$/.test(dest))throw Error('bad path')
    await hit(panel,'Hide link')
    if(await secret.count())throw Error('visible')
    step='read'
    await guest.goto(dest)
    await guest.locator('#open').waitFor()
    if(guest.url().includes('#'))throw Error('fragment')
    await photo(guest,'invitation')
    await hit(guest,'Open request →')
    await guest.locator('#words').waitFor()
    if((await guest.locator('body').innerText()).includes('student07'))throw Error('name')
    await photo(guest,'mobile')
    for(const width of [1440,768,320]){
      await guest.setViewportSize({width,height:940})
      await photo(guest,'request-'+width)
    }
    step='attach'
    await guest.locator('#device summary').click()
    await attachWave(guest.locator('#file'))
    await hit(guest,'Attach this clip')
    step='approve-clip'
    await guest.locator('#words').fill('Old statement')
    await hit(guest,'Review reply →')
    await guest.locator('#permission').check()
    step='correct-clip'
    await hit(guest,'Edit')
    await guest.locator('#words').fill('Bring your original student ID.')
    await hit(guest,'Review reply →')
    if(await guest.locator('#send').isEnabled()||!await guest.locator('#text').isVisible())throw Error()
    await guest.locator('#permission').check()
    await guest.locator('#send').focus()
    await photo(guest,'review')
    step='deliver'
    await guest.keyboard.press('Enter')
    await guest.getByText('Reply received.',{exact:true}).waitFor()
    if(await guest.evaluate(()=>localStorage.length+sessionStorage.length))throw Error('guest storage')
    if((await visitor.cookies()).length)throw Error('cookie')
    await photo(guest,'result')
    step='review'
    await hit(page,'Refresh desk')
    await hit(panel,'Listen to private reply')
    const player=page.getByRole('dialog').locator('audio')
    await player.waitFor()
    await player.evaluate(async a=>{
      a.muted=true
      await a.play()
      if(a.duration<0.45||a.duration>0.55)throw Error()
    })
    await page.keyboard.press('Escape')
    await panel.getByText('Unverified reply link',{exact:true}).waitFor()
    await panel.locator('textarea').first().fill('We will update you by 8 January 2027.')
    await hit(panel,'Review unverified reply')
    await page.locator('#proposal').getByText('Bring your original student ID.',{exact:true}).first().waitFor()
    if((await page.locator('#proposal').innerText()).includes('Old statement'))throw Error('stale answer')
    await hit(page,'Confirm and save')
    await panel.getByText('Required document',{exact:true}).waitFor()
    if(await panel.getByRole('button',{name:'Listen to private reply'}).count())throw Error('stale media')
    await panel.getByText('They committed to this',{exact:true}).waitFor()
    await panel.getByText(/Unverified reply link · Includes/).waitFor()
    step='replay'
    await guest.goto(dest)
    await hit(guest,'Open request →')
    step='closed'
    await guest.getByText('Link unavailable',{exact:true}).waitFor()
    if(faults.length)throw Error('guest requests')
    return 'PASS issued seats, isolated one-message page, explicit clip consent, edited wording, owner playback, receipt and replay refusal'
  }catch(e){throw Error('account-stage='+step+(e.name==='TimeoutError'?'-timeout':'-check'))}
  finally{await visitor.close()}
}
