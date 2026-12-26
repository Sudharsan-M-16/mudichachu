// Offline profiles with a synthetic WAV. All text is deliberately entered by a person.
async (page,keys)=>{
  const other=await page.context().browser().newContext({viewport:{width:390,height:860},reducedMotion:'reduce'})
  const staff=await other.newPage()
  const faults=[]
  const button=(p,name)=>p.getByRole('button',{name,exact:true})
  const tap=(p,name)=>button(p,name).click()
  const see=(p,text)=>p.getByText(text,{exact:true}).filter({visible:true}).first().waitFor()
  let step='login'
  const enter=async(p,key)=>{
    const f=p.locator('#accessKey')
    await f.fill(key)
    await f.press('Enter')
    await f.waitFor({state:'hidden'})
  }
  const photo=async(p,name)=>{
    if(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth))throw Error('overflow')
    await p.screenshot({path:'.playwright-cli/thread-'+name+'.png',animations:'disabled'})
  }
  // Build a local 0.5 second quiet waveform, never the operator's microphone.
  const waveform=async modal=>{
    await modal.locator('[type=file]').evaluate(input=>{
      const d=new DataView(new ArrayBuffer(16044))
      const tag=(idx,s)=>[...s].forEach((c,i)=>d.setUint8(idx+i,c.charCodeAt(0)))
      tag(0,'RIFF')
      d.setUint32(4,d.byteLength-8,true)
      tag(8,'WAVEfmt ')
      for(const [i,n] of [[16,16],[24,16000],[28,32000],[40,16000]])d.setUint32(i,n,true)
      for(const [i,n] of [[20,1],[22,1],[32,2],[34,16]])d.setUint16(i,n,true)
      tag(36,'data')
      const files=new DataTransfer()
      files.items.add(new File([d.buffer],'synthetic.wav',{type:'audio/wav'}))
      input.files=files.files
      input.dispatchEvent(new Event('change',{bubbles:true}))
    })
    await modal.locator('audio').waitFor()
    if(!await modal.locator('audio').evaluate(a=>a.src.startsWith('blob:')))throw Error('not local')
    if(await button(modal,'Share this clip with Saaras').count())throw Error('offline share')
  }
  try{
    for(const p of [page,staff]){
      p.setDefaultTimeout(4800)
      p.on('pageerror',()=>faults.push('exception'))
      p.on('response',r=>{if(r.status()>=400)faults.push('response')})
      p.on('request',r=>{
        const u=new URL(r.url())
        if(u.pathname==='/api/desk/voice'||u.protocol==='https:')faults.push('upload')
      })
    }
    const url=page.url()
    await page.setViewportSize({width:1440,height:930})
    await staff.goto(url)
    await enter(page,keys[0])
    await enter(staff,keys[1])
    step='approved'
    for(const id of ['extract','confirm','reviewed','approve','track'])await page.locator('#'+id).click()
    await tap(page,'Review office submission')
    await tap(page,'Submit to north')
    await page.getByText('Shared with north',{exact:false}).first().waitFor()
    await tap(staff,'Refresh inbox')
    await tap(staff,'Mark as seen')
    step='forwarded'
    await tap(staff,'Speak a reply')
    const modal=staff.getByRole('dialog')
    await waveform(modal)
    await photo(staff,'staff-note')
    const first='Please bring your original ID.\nIf the department signs, we will call on 7 January 2027.'
    await modal.locator('textarea').fill(first)
    await tap(modal,'Use reviewed text')
    if(await staff.getByLabel('Office reply').inputValue()!==first)throw Error('wrong text')
    await tap(staff,'Preview reply')
    await tap(staff,'Edit')
    await staff.getByLabel('Office reply').fill(first.replace('7 January','8 January'))
    await tap(staff,'Preview reply')
    await photo(staff,'staff-review')
    await tap(staff,'Share reply with student')
    await see(staff,'Awaiting student review')
    step='terms'
    await page.reload()
    await page.locator('#openDesk').click()
    await tap(page,'Review office checklist')
    const roles=page.locator('#proposal select')
    if(await roles.nth(0).inputValue()!=='document'||await roles.nth(1).inputValue()!=='condition')throw Error('wrong roles')
    if((await page.locator('#proposal').innerText()).includes('7 January 2027'))throw Error('stale reply')
    await photo(page,'terms')
    await tap(page,'Confirm and save')
    if(await button(page,'Review date').count())throw Error('scheduled condition')
    step='ask'
    await page.locator('summary').filter({hasText:'Ask the office a question'}).click()
    await tap(page,'Speak a question')
    await page.getByRole('dialog').locator('textarea').fill('Can I use a copy?')
    await tap(page,'Use reviewed text')
    await tap(page,'Preview question')
    await tap(page,'Back to edit')
    const question='நகலைக் கொண்டு வரலாமா?'
    await page.getByLabel('Your question').fill(question)
    await tap(page,'Preview question')
    await see(page.locator('#proposal'),question)
    await photo(page,'question')
    await tap(page,'Share this question')
    await page.getByText('Shared with north · received',{exact:false}).first().waitFor()
    step='seen'
    await tap(staff,'Refresh inbox')
    await see(staff,'Student question')
    await tap(staff,'Mark as seen')
    await see(staff,'Student question')
    await see(staff.locator('.office-detail blockquote').filter({hasText:question}).locator('..').first(),question)
    await photo(staff,'question-received')
    await staff.getByLabel('Office reply').fill('A photocopy is fine.\nPick up your certificate at the office.')
    await staff.getByLabel('Decision').selectOption('resolved')
    await tap(staff,'Preview reply')
    await tap(staff,'Share reply with student')
    await see(staff,'Awaiting student review')
    step='revisions'
    await page.reload()
    await page.locator('#openDesk').click()
    await tap(page,'Review office checklist')
    await roles.nth(0).selectOption('status')
    await tap(page,'Confirm and save')
    await see(page,'Unresolved items from earlier replies')
    await photo(page,'earlier')
    if(await button(page,'Complete task').count())throw Error('auto completion')
    await button(page,'Superseded').first().click()
    await tap(page,'Keep open')
    await button(page,'Superseded').first().click()
    await tap(page,'Confirm replacement')
    await page.waitForFunction(()=>document.querySelectorAll('.mc-outstanding > div').length===1)
    await tap(page,'Mark resolved')
    step='status'
    await page.locator('summary').filter({hasText:'Check status or save'}).click()
    await tap(page,'Speak a status question')
    await page.getByRole('dialog').locator('textarea').fill('क्या बाकी है?')
    await tap(page,'Use this question')
    await tap(page,'Check status')
    await page.locator('.mc-status [role=status]').filter({hasText:'बाकी काम'}).first().waitFor()
    await photo(page,'status')
    const result=page.waitForEvent('download')
    await tap(page,'Download private record')
    if((await result).suggestedFilename()!=='request-record.txt')throw Error('record')
    step='done'
    await page.locator('.mc-step input').first().click()
    await page.locator('.mc-step input:checked').waitFor()
    await page.locator('.mc-step input:not(:checked)').click()
    await tap(page,'Complete task')
    await see(page.locator('#saved-0'),'Completed')
    await page.reload()
    await page.locator('#openDesk').click()
    await see(page.locator('#saved-0'),'Completed')
    if(faults.length)throw Error('browser errors')
    return 'PASS issued seats, private audio, corrected reply preview, role review, Tamil question, revision, Hindi status, private record and completion'
  }catch(e){
    throw Error('account-stage='+step+(e.name==='TimeoutError'?'-timeout':'-check'))
  }finally{await other.close()}
}
