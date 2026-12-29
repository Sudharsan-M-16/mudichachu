// Isolated HTTPS student and staff browsers. Manual transcripts only.
async(page,keys,attachWave)=>{
  const other=await page.context().browser().newContext({viewport:{width:1280,height:910},reducedMotion:'reduce'})
  const office=await other.newPage()
  const hit=(p,name)=>p.getByRole('button',{name,exact:true}).click()
  const see=(p,text)=>p.getByText(text,{exact:true}).filter({visible:true}).first().waitFor()
  const card=page.locator('#saved-0')
  const dialog=page.getByRole('dialog')
  const errors=[]
  const old='Collect your certificate at Window 3 on 7 January 2027 from 10 AM to 1 PM.'
  const update='Certificate pickup has moved from Window 3 to Window 5.'
  let step='start'
  const reload=async()=>{
    await page.reload()
    await page.locator('#openDesk').click()
  }
  const pack=async place=>{
    step='before-packing'
    if(await card.getByRole('button').first().innerText()!=='Check pickup')throw Error('preparation buried')
    await hit(page,'Check pickup')
    await see(dialog,place)
    if(await dialog.getByLabel('original student ID').isChecked())throw Error('old packing')
    await dialog.getByLabel('original student ID').check()
    await dialog.getByLabel('I checked the source',{exact:false}).check()
    await hit(page,'Save pickup check')
    await see(dialog,'Ready for pickup')
    await hit(dialog,'Close')
    step='after-packing'
    if(!await card.locator('.mc-next').getByRole('button',{name:'Check pickup',exact:true}).isVisible())
      throw Error('recheck separated from saved window')
  }
  try{
    await office.goto(page.url())
    await page.setViewportSize({width:390,height:854})
    for(const [i,p] of [page,office].entries()){
      p.setDefaultTimeout(4800)
      p.on('pageerror',e=>errors.push(e.name))
      p.on('request',r=>{
        if(!r.url().startsWith('blob:')&&new URL(r.url()).origin!==new URL(page.url()).origin)errors.push('outside')
        if(r.url().includes('/api/office/dub')||/multipart|audio|video/.test(r.headers()['content-type']||'')||
           (r.postData()?.length||0)>16000||/\.wav|blob:|data:audio/.test(r.postData()||''))errors.push('media left browser')
      })
      await p.clock.setFixedTime(new Date('2027-01-07T11:10:00+05:30'))
      const key=p.locator('#accessKey')
      await key.fill(keys[i])
      await key.press('Enter')
      await key.waitFor({state:'hidden'})
    }
    step='approval'
    for(const id of ['extract','confirm','reviewed','approve','track'])await page.locator('#'+id).click()
    await hit(page,'Review office submission')
    await hit(page,'Submit to north')
    await card.getByText(/Shared with north/).first().waitFor()
    step='pickup'
    await hit(office,'Refresh inbox')
    await hit(office,'Mark as seen')
    await office.getByLabel('Office reply',{exact:true}).fill('Bring your original student ID.\n'+old)
    await office.getByLabel('Decision',{exact:true}).selectOption('resolved')
    await hit(office,'Preview reply')
    await hit(office,'Share reply with student')
    await see(office,'Awaiting student review')
    await reload()
    await hit(page,'Review office checklist')
    await hit(page,'Confirm and save')
    step='clock-mismatch'
    await page.clock.setFixedTime(new Date('2027-01-07T11:35:00+05:30'))
    await reload()
    await hit(card,'Check pickup')
    await see(dialog,'Check your clock')
    if(await dialog.locator('.bag-ticket,.bag-good').count())throw Error('clock')
    await hit(dialog,'Close')
    await page.clock.setFixedTime(new Date('2027-01-07T11:10:00+05:30'))
    await reload()
    step='packing'
    await pack('Window 3')
    step='latest-task'
    await hit(card,'Ask my desk')
    await hit(dialog,'Can I go today?')
    await see(dialog,'Ready for this window.')
    step='estimate'
    await hit(dialog,'Will I make it?')
    const minutes=dialog.getByLabel('Total minutes I need',{exact:true})
    await minutes.fill('100')
    await hit(dialog,'Check time')
    await dialog.getByText(/10 whole minutes to spare/).waitFor()
    if(await dialog.getByText('Draft the question').isVisible())throw Error('wrong estimate')
    if(await dialog.locator('input[type=file]').count())throw Error('service in public mode')
    step='update'
    await hit(office,'Refresh inbox')
    await hit(office,'Add a pickup update')
    const clip=office.getByRole('dialog')
    await see(clip,'Sarvam dubbing is off. Check an existing dub or share English only.')
    await clip.getByLabel('English transcript',{exact:true}).fill(update)
    const review=clip.getByLabel('I checked the full English transcript',{exact:false})
    await review.check()
    const caption=clip.getByLabel('Tamil caption',{exact:false})
    if(await clip.getByLabel('A fluent reviewer',{exact:false}).isVisible())throw Error('Tamil consent without Tamil')
    await caption.fill('சாளரம் 3 முதல் 8 வரை')
    if(await review.isChecked())throw Error('review retained')
    await review.check()
    await clip.getByLabel('A fluent reviewer',{exact:false}).check()
    await hit(clip,'Share text with student')
    await clip.getByText(/order of every number/).waitFor()
    await caption.fill('சாளரம் 3 இலிருந்து சாளரம் 5 க்கு மாறவில்லை.')
    if(await review.isChecked()||await clip.getByLabel('A fluent reviewer',{exact:false}).isChecked())
      throw Error('Caption edit kept an earlier review')
    await review.check()
    await clip.getByLabel('A fluent reviewer',{exact:false}).check()
    await hit(clip,'Share text with student')
    await clip.getByText(/direction of the move/).waitFor()
    await caption.fill('')
    if(await clip.getByLabel('A fluent reviewer',{exact:false}).isVisible())throw Error('consent after removal')
    step='local-audio'
    const inputs=clip.locator('input[type=file]')
    const original=inputs.first(), dub=inputs.last()
    for(const input of [original,dub]){
      if(!(await input.getAttribute('accept')).includes('audio/wav'))throw Error('No WAV review')
    }
    await review.check()
    await attachWave(original)
    await clip.getByText(/could not play the clip/).waitFor()
    if(await review.isChecked()||await clip.locator('audio').count())throw Error('Invalid file retained')
    const load=async(input,n)=>{
      await attachWave(input,2)
      const player=clip.locator('audio').nth(n)
      await player.waitFor()
      await player.evaluate(async a=>{
        await a.play()
        if(!a.src.startsWith('blob:')||!a.controls||a.duration<1||a.duration>30)throw Error('Audio playback')
      })
      return player
    }
    const en=await load(original,0)
    await review.check()
    const ta=await load(dub,1)
    if(await review.isChecked()||!await en.evaluate(a=>a.paused)||await clip.getByRole('button',{name:'Create Tamil dub'}).count())
      throw Error('Conflicting review or upload')
    const urls=await clip.locator('audio').evaluateAll(players=>players.map(p=>p.src))
    if(new Set(urls).size!==2)throw Error('Same playback source')
    await ta.evaluate(a=>a.pause())
    step='review-text'
    const checkedTamil='சான்றிதழ் வழங்கும் இடம் சாளரம் 3 இலிருந்து சாளரம் 5 க்கு மாறியுள்ளது.'
    await caption.fill(checkedTamil)
    await review.check()
    if(!await clip.getByRole('button',{name:'Share text with student'}).isDisabled())throw Error('Tamil review missing')
    await clip.getByLabel('A fluent reviewer',{exact:false}).check()
    for(const width of [1280,390,320]){
      await office.setViewportSize({width,height:820})
      if(await clip.evaluate(n=>n.scrollWidth>n.clientWidth+1))throw Error('Clip overflow')
      await clip.screenshot({path:'.playwright-cli/pickup-audio-'+width+'.png',animations:'disabled'})
    }
    await office.setViewportSize({width:1280,height:910})
    await hit(clip,'Share text with student')
    await clip.waitFor({state:'detached'})
    if(await office.evaluate(async values=>{
      for(const url of values){try{await fetch(url);return true}catch{}}
      return false
    },urls))throw Error('Audio URL survived close')
    step='office-record'
    await see(office,update)
    step='handover'
    const shift=office.locator('.mc-shift')
    await shift.locator(':scope > summary').click()
    await see(shift,'Check revised pickup instructions')
    await see(shift,update)
    step='handover-review'
    await hit(shift,'Review handover file')
    await see(shift,'Window 3 → Window 5 · review required')
    await see(shift,'1 unconditional · 0 conditional')
    await shift.getByText(/Original · Window 3 on 2027-01-07 10:00 to 13:00 IST · R1\/E\d+\/L2/).waitFor()
    await shift.getByText(/number still outstanding is unknown/).waitFor()
    const brief=JSON.parse(await shift.getByLabel('Handover JSON').inputValue())
    if(brief.outstanding_count!==null||brief.conditional_count!==0||brief.unconditional_count!==1)throw Error('obligations')
    if(brief.request_count!==1||brief.requirement_count!==1||brief.requests[0].student_completion!=='not_shared')throw Error('projection')
    if(/student07|office03|Bring your original|Certificate pickup/.test(JSON.stringify(brief)))throw Error('private data')
    step='report-boundary'
    const handoverPreview=shift.getByRole('region',{name:'Handover preview',exact:true})
    await handoverPreview.getByText(/1 request · 1 recognized requirement/).waitFor()
    step='handover-dates'
    if(brief.as_of!=='2027-01-07')throw Error('different student and office clocks')
    await handoverPreview.getByText(/Bring original student ID · R1\/E3\/L1/).waitFor()
    const noIdentifiers=/student07|student23|office03|Bring your original|Certificate pickup|access key|@/i
    if(noIdentifiers.test(await handoverPreview.textContent()))throw Error('identity or raw text in export view')
    await handoverPreview.getByText('Read only. No task changed, message sent or work scheduled.').waitFor()
    await handoverPreview.getByText(/R1\/E\d+ · Revision/).waitFor()
    for(const width of [1280,390,320]){
      await office.setViewportSize({width,height:800})
      if(await office.evaluate(()=>document.documentElement.scrollWidth>innerWidth))throw Error('overflow')
      if(await handoverPreview.evaluate(n=>n.scrollWidth>n.clientWidth+1))throw Error('handover overflow')
      if(!await handoverPreview.locator('time').evaluateAll(times=>times.length>=3&&times.every(n=>n.getClientRects().length===1)))throw Error('split date')
      await handoverPreview.screenshot({path:'.playwright-cli/handover-'+width+'.png',animations:'disabled'})
    }
    for(const ext of ['JSON','CSV']){
      const received=office.waitForEvent('download',{timeout:4000})
      await hit(shift,'Download '+ext)
      const file=await received
      if(!file.suggestedFilename().endsWith('.'+ext.toLowerCase()))throw Error('format')
      await file.delete()
      await handoverPreview.getByText(/1 request · 1 recognized requirement/).waitFor()
      await handoverPreview.getByText(/Window 3 → Window 5 · review required/).waitFor()
    }
    // A late export from a closed handover must not download after the view changes.
    step='closing-handover'
    let unblock,started
    const release=new Promise(resolve=>{unblock=resolve})
    const pending=new Promise(resolve=>{started=resolve})
    await office.route('**/api/office/handover',async route=>{
      started()
      await release
      await route.continue()
    },{times:1})
    let late=false
    office.once('download',()=>{late=true})
    await hit(shift,'Download JSON')
    await pending
    await shift.locator(':scope > summary').click()
    await shift.getByLabel('Handover JSON').waitFor({state:'detached'})
    const finished=office.waitForResponse(r=>r.url().endsWith("/api/office/handover"))
    unblock()
    await finished
    step='revoked-download'
    await office.waitForTimeout(250)
    if(late)throw Error('closed review downloaded')
    await shift.locator(':scope > summary').click()
    await hit(shift,'Review handover file')
    await hit(shift,'Close review')
    await office.setViewportSize({width:1280,height:910})
    await shift.locator(':scope > summary').click()
    step='outdated'
    await page.bringToFront()
    if(!await dialog.isVisible())await hit(card,'Ask my desk')
    await hit(dialog,'Can I go today?')
    await dialog.getByText(/Refresh My Desk/).waitFor()
    if(await dialog.locator('.ask-answer').count())throw Error('outdated')
    await hit(dialog,'Close')
    step='hold'
    await reload()
    const alert=card.locator('.change-alert')
    await see(alert,'Window 5')
    step='draft'
    await hit(card,'Ask my desk')
    await hit(dialog,'What changed?')
    await see(dialog,'Wait. Check the change.')
    if(await minutes.isVisible()||await dialog.getByText('Will I make it?').isVisible())throw Error('time after hold')
    await hit(dialog,'Draft the question')
    const question='Is it Window 5 at the same time?'
    await dialog.getByLabel('Your draft').fill(question)
    await hit(dialog,'Edit in thread')
    await dialog.waitFor({state:'hidden'})
    await card.locator('.mc-question[open]').waitFor()
    const form=card.locator('.mc-question')
    if(await form.getByLabel('Your question').inputValue()!==question)throw Error('not editable')
    if(await page.getByText('Review your question',{exact:true}).count())throw Error('authority')
    await reload()
    await see(alert,'Window 5')
    step='hold'
    await hit(card,'Compare update')
    await see(dialog,update)
    await see(dialog,checkedTamil)
    if(await dialog.locator('audio,video').count())throw Error('Historical media shared')
    await see(dialog,old)
    step='exception'
    const exception=dialog.getByText('This update does not apply',{exact:true})
    if(!await exception.evaluate(e=>{
      const text=getComputedStyle(e)
      return e.getBoundingClientRect().height>=44&&text.color!==text.backgroundColor
    }))throw Error('invisible exception')
    await exception.focus()
    await page.keyboard.press('Enter')
    const discard=dialog.getByRole('button',{name:'Keep my existing instructions'})
    if(!await discard.isVisible()||!await discard.isDisabled())throw Error('unverified exception')
    await page.keyboard.press('Enter')
    await dialog.getByLabel('I confirmed',{exact:false}).check()
    await hit(dialog,'Use Window 5')
    await card.locator('.mc-step').filter({hasText:'at Window 5'}).waitFor()
    step='repack'
    await pack('Window 5')
    await reload()
    for(let part=0;part<2;part++){
      await card.locator('.mc-step input').nth(part).click()
      await card.locator('.mc-step input:checked').nth(part).waitFor()
    }
    step='completion'
    await hit(card,'Complete task')
    await see(card,'Completed')
    if((await card.innerText()).includes('before leaving'))throw Error('Stale preparation instruction after completion')
    await card.getByText('Pickup updates (1)').click()
    await see(card,update)
    if(errors.length)throw Error('browser')
    return 'PASS issued seats, clock hold, fresh reply, edit-only draft, confirmed move, repacking and student completion'
  }catch(e){
    throw Error('account-stage='+step+(e.name==='TimeoutError'?'-timeout':'-check'))
  }finally{await other.close()}
}
