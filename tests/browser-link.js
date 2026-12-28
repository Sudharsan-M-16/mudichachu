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
    if(page.url().startsWith('https:')){
      step='session-flags'
      const profile=await page.context().cookies()
      if(profile.length!==1||profile[0].name!=='__Host-mudichachu'||!profile[0].secure||
        !profile[0].httpOnly||profile[0].sameSite!=='Strict'||profile[0].path!=='/'||
        profile[0].domain!=='office.test'||await page.evaluate(()=>document.cookie))throw Error()
      const state=await page.evaluate(async()=>{
        const res=await fetch('/api/state')
        const h=res.headers
        return (await res.json()).mode==='offline'&&h.get('cache-control')==='no-store'&&
          h.get('referrer-policy')==='no-referrer'&&h.get('permissions-policy').includes('microphone=()')&&
          h.has('strict-transport-security')&&h.get('content-security-policy').includes("frame-ancestors 'none'")
      })
      if(!state)throw Error()
      step='request'
    }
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
    step='expire-open-tab'
    const old=await visitor.newPage()
    old.setDefaultTimeout(3500)
    await old.clock.install()
    await old.goto(dest)
    await hit(old,'Open request →')
    await old.locator('#words').fill('Draft visible only before expiry')
    await hit(old,'Review reply →')
    await old.clock.fastForward(86402000)
    await old.evaluate(()=>document.dispatchEvent(new Event('visibilitychange')))
    await old.getByText('Link expired',{exact:true}).waitFor()
    if(await old.evaluate(()=>['subject','message','text','valid'].some(id=>document.getElementById(id).textContent)||
        document.getElementById('words').value||!document.getElementById('reviewPane').hidden))throw Error('view')
    await old.close()
    step='read'
    await guest.goto(dest)
    await guest.locator('#open').waitFor()
    if(guest.url().includes('#'))throw Error('fragment')
    await photo(guest,'invitation')
    await hit(guest,'Open request →')
    await guest.locator('#words').waitFor()
    if((await visitor.cookies()).length)throw Error('guest session created')
    if((await guest.locator('body').innerText()).includes('student07'))throw Error('name')
    await photo(guest,'mobile')
    for(const width of [1440,768,320]){
      await guest.setViewportSize({width,height:940})
      await photo(guest,'request-'+width)
    }
    step='attach'
    await guest.locator('#device summary').click()
    await attachWave(guest.locator('#file'))
    step='pending-preview'
    await guest.locator('#sendAudio').waitFor()
    await hit(guest,'Review reply →')
    await guest.locator('#problem').filter({hasText:'Attach or discard'}).waitFor()
    if(!await guest.locator('#device[open] #sendAudio:focus').isVisible()||
      await guest.locator('#reviewPane').isVisible())throw Error('preview action')
    step='attach'
    await hit(guest,'Attach this clip')
    step='approve-clip'
    await guest.locator('#words').fill(Array(12).fill('Collect at noon.').join('\n'))
    await hit(guest,'Review reply →')
    await guest.locator('#problem').filter({hasText:'room for a transcript'}).waitFor()
    if(!await guest.locator('#words').isVisible())throw Error('lost draft')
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
    // Replay a simulated post-cleanup response to test the requester display.
    // test_reply_links.py separately advances the actual storage clock.
    step='expired-audio-view'
    const expired=await page.evaluate(async()=>{
      // Keep test traffic inside Chromium's pinned origin and loopback resolver.
      const {mountLink}=await import('/reply-panel.js')
      const view=text=>{
        const card=document.createElement('article')
        const external={text,received:1,voice_until:2,voice_available:false}
        mountLink(card,{external},()=>{},{index:0},()=>({}),new Map())
        return {message:card.textContent,field:!!card.querySelector('textarea')}
      }
      return [view('Written instructions survive.'),view('')]
    })
    if(expired.some(row=>!row.message.includes('recording expired')||
      row.message.includes('Listen to private reply')||row.field)||
      !expired[0].message.includes('Written instructions survive.')||
      !expired[0].message.includes('Review unverified reply')||
      expired[1].message.includes('Review unverified reply'))throw Error('expired controls')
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
    step='retain-text'
    await hit(panel,'Review unverified reply')
    await panel.getByText(/enter what you heard or choose/i).waitFor()
    step='discard-choice'
    const discardAudio=panel.getByRole('checkbox',{name:/Keep just the written reply/})
    await discardAudio.check()
    const transcript=panel.getByLabel(/Type what you heard/)
    await transcript.fill('Another line')
    await discardAudio.waitFor({state:'hidden'})
    await transcript.fill('')
    if(await discardAudio.isChecked())throw Error('stale text-only choice')
    step='limit'
    await page.setViewportSize({width:390,height:890})
    await transcript.fill('A'.repeat(1190))
    await hit(panel,'Review unverified reply')
    await panel.getByText(/too long/i).waitFor()
    if((await transcript.inputValue()).length!==1190)throw Error('clipped input')
    await photo(page,'transcript-limit')
    await page.setViewportSize({width:1280,height:940})
    step='draft-unchanged'
    await transcript.fill('Temporary note written for the first clip.')
    await hit(panel,'Review unverified reply')
    await hit(page,'Discard proposal')
    if(!await transcript.inputValue())throw Error('discard lost draft on unchanged desk')
    step='draft-version'
    await hit(panel,'Review unverified reply')
    await page.getByRole('button',{name:'Discard proposal'}).waitFor()
    const changed=await page.evaluate(async()=>{
      const {nonce}=await (await fetch('/api/state')).json()
      const post=data=>fetch('/api/tasks',{method:'POST',headers:{'X-Nonce':nonce,'Content-Type':'application/json'},body:JSON.stringify(data)})
      const {version}=await (await post({op:'list',version:0})).json()
      return (await post({op:'add',version,text:'New task saved in another tab'})).ok
    })
    if(!changed)throw Error('could not change version')
    step='draft-rebind'
    await hit(page,'Discard proposal')
    await page.getByText('New task saved in another tab',{exact:true}).first().waitFor()
    if(await transcript.inputValue())throw Error('old transcript associated with new desk')
    step='transcript'
    await transcript.fill('We will update you by 8 January 2027.')
    await hit(panel,'Review unverified reply')
    await page.locator('#proposal').getByText('Bring your original student ID.',{exact:true}).first().waitFor()
    if((await page.locator('#proposal').innerText()).includes('Old statement'))throw Error('stale answer')
    await hit(page,'Confirm and save')
    await panel.getByText('Required document',{exact:true}).waitFor()
    if(await panel.getByRole('button',{name:'Listen to private reply'}).count())throw Error('stale media')
    await panel.getByText('They committed to this',{exact:true}).waitFor()
    await panel.getByText(/Unverified reply link · Includes/).waitFor()
    step='provenance'
    await panel.getByText('Check who wrote what',{exact:true}).click()
    const source=panel.locator('details').filter({has:page.getByText('Check who wrote what',{exact:true})})
    for(const [i,line] of ['Bring your original student ID.','We will update you by 8 January 2027.'].entries()){
      if((await source.locator('blockquote').nth(i).innerText())!==line)throw Error('speaker boundary')
    }
    await source.getByText('Your manual transcript',{exact:true}).waitFor()
    await photo(page,'source-desktop')
    await page.setViewportSize({width:320,height:845})
    await source.evaluate(el=>el.scrollIntoView({block:'start'}))
    await photo(page,'source-mobile')
    step='visit-source'
    await hit(panel,'Take checklist with me')
    const card=page.getByRole('dialog')
    const label='Unverified reply link · your transcript'
    await card.getByText(label,{exact:true}).waitFor()
    step='export-source'
    const pending=page.waitForEvent('download')
    await hit(card,'Download checklist')
    const download=await pending
    const stream=await download.createReadStream()
    let text=''
    for await(const chunk of stream)text+=chunk.toString('utf8')
    if(!text.includes(label)||!text.includes('written response'))throw Error('missing origin')
    await download.delete()
    await page.keyboard.press('Escape')
    step='checklist-focus'
    const firstStep=panel.getByRole('checkbox',{name:/Bring your original student ID/})
    await firstStep.focus()
    await page.keyboard.press('Space')
    await panel.locator('input[data-checklist-step]:checked:focus').waitFor()
    if(!(await firstStep.isChecked()))throw Error('wrong step')
    if(await panel.getByRole('button',{name:'Review date'}).count())throw Error('unverified date')
    step='subsequent-reply'
    await panel.getByText('Add another reply',{exact:true}).click()
    await panel.getByRole('textbox',{name:'Office reply · one line per manual step'}).fill('We are checking.')
    await hit(panel,'Preview manual checklist')
    await hit(page,'Confirm and save')
    step='carried-origin'
    await panel.locator('.mc-outstanding summary').filter({hasText:label}).click()
    await panel.locator('.mc-outstanding').getByText('Your manual transcript',{exact:true}).waitFor()
    await photo(page,'earlier-source')
    step='replay'
    await guest.goto(dest)
    await hit(guest,'Open request →')
    step='closed'
    await guest.getByText('Link unavailable',{exact:true}).waitFor()
    if(faults.length)throw Error('guest requests')
    return 'PASS issued seats, isolated one-message page, explicit clip consent, edited wording, owner playback, separate transcript, carried source labels, private checklist and replay refusal'
  }catch(e){throw Error('account-stage='+step+(e.name==='TimeoutError'?'-timeout':'-check'))}
  finally{await visitor.close()}
}
