// The local test launcher supplies fresh keys for a disposable database.
async (page, keys, _wave, phoneStudent=false, persistent=false) => {
  const practice=keys.length===2
  const unit=practice?'sample':'north'
  const browser=page.context().browser()
  const other=await browser.newContext({viewport:{width:phoneStudent?1440:390,height:844},reducedMotion:'reduce'})
  const staff=await other.newPage()
  let step='open'
  const problems=[]
  const by=(p,name)=>p.getByRole('button',{name,exact:true})
  const tap=(p,name)=>by(p,name).click({timeout:3500})
  const see=(p,word)=>p.getByText(word,{exact:false}).first().waitFor({timeout:3500})
  async function fit(p,label){
    if(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth))throw Error('Overflow '+label)
    await p.screenshot({path:'.playwright-cli/'+label+'.png',animations:'disabled'})
  }
  async function enter(p,key){
    const f=p.locator('#accessKey')
    await f.fill(key,{timeout:3000})
    await f.press('Enter')
    await f.waitFor({state:'hidden',timeout:5000})
  }
  try {
    const url=page.url()
    for (const p of [page,staff]){
      p.on('pageerror',e=>problems.push(e.name))
      p.on('console',m=>{if(m.type()==='error')problems.push('console error')})
    }
    await page.setViewportSize({width:phoneStudent?320:1440,height:980})
    await staff.goto(url)
    await see(staff,'Open your desk')
    if(practice){
      await see(staff,persistent?'Saved tasks survive a restart':'Sleep or restart clears the desk')
      await see(page,'Never enter a provider key')
    }
    await fit(staff,'login-mobile')
    await fit(page,'login-desktop')
    step='login'
    await enter(page,keys[0])
    step='staff-login'
    await enter(staff,keys[1])
    step='staff-empty'
    await see(staff,'No requests')
    step='notice'
    await page.locator('#extract').click()
    await page.locator('#openNotice').click()
    await page.locator('#noticeDocText').fill('Internship application deadline: 19 January 2027\nBring a signed letter.')
    await page.locator('#analyzeNoticeBtn').click()
    await tap(page,'Compare with my request')
    await see(page,'These deadlines differ')
    if(await page.locator('#noticeLab').evaluate(n=>n.open)||!(await page.locator('#noticeDocText').inputValue()).includes('signed letter'))throw Error('Prior notice still competes with the decision or lost its source')
    const quotations=page.locator('#sources q')
    if(await quotations.count()!==2 || !(await quotations.first().innerText()).includes('10') ||
      !(await quotations.last().innerText()).includes('19'))throw Error('Source dates no longer visible together')
    await page.locator('#useNotice').click()
    await page.locator('#confirm').click()
    await page.locator('#reviewed').check()
    await page.locator('#approve').click()
    step='tamil-heading'
    const finished=page.locator('#finish h2[lang="ta"]')
    await finished.waitFor({state:'visible',timeout:3500})
    const tamilHeading=await finished.evaluate(async heading=>{
      const style=getComputedStyle(heading)
      const fonts=await document.fonts.load(style.fontSize+' '+style.fontFamily,heading.textContent)
      return fonts.some(face=>face.family==='Tamil'&&face.status==='loaded') &&
        heading.scrollWidth<=heading.clientWidth &&
        (style.letterSpacing==='normal'||parseFloat(style.letterSpacing)>=0)
    })
    if(!tamilHeading)throw Error('Tamil approval heading has no bundled font or clips')
    step='private-approval'
    await fit(page,phoneStudent?'handoff-phone':'handoff-desktop')
    if(!await page.locator('#track:focus').count() ||
       !await page.locator('#track').evaluate(el=>el.getBoundingClientRect().bottom<=innerHeight) ||
       !/Review office submission/.test(await page.locator('#finish').innerText()))throw Error('Unclear save step')
    step='save-to-desk'
    await page.keyboard.press('Enter')
    const reviewOffice=by(page,'Review office submission')
    await reviewOffice.waitFor({timeout:3500})
    if(!await reviewOffice.evaluate(el=>el===document.activeElement) ||
       await by(page,'Submit to '+unit).isVisible())throw Error('No separate review step')
    await tap(staff,'Refresh inbox')
    await see(staff,'No requests')
    if(practice && await page.getByText('Get a private reply link').count())throw Error('Guest sharing enabled')
    await page.getByLabel('New task or several requests').fill('Private scholarship')
    await tap(page,'Save one task')
    await tap(page,'Review office submission')
    await see(page,'19 January 2027')
    const panel=page.getByRole('group',{name:'Review office submission'})
    await panel.waitFor({timeout:3500})
    if(!await panel.evaluate(el=>el===document.activeElement) ||
       !(await panel.innerText()).includes('2027-01-19'))throw Error('Office preview needs focus and deadline')
    await fit(page,phoneStudent?'office-preview-phone':'office-preview-desktop')
    await tap(panel,'Back')
    if(!await reviewOffice.evaluate(el=>el===document.activeElement))throw Error('Lost the saved request')
    await tap(staff,'Refresh inbox')
    await see(staff,'No requests')
    await reviewOffice.press('Enter')
    const subject=page.locator('#saved-0 h3').first()
    if(!(await page.locator('#saved-0 .desk-note').innerText()).includes(await subject.innerText()))throw Error('Missing submission subject')
    step='submit'
    await tap(page,'Submit to '+unit)
    await see(page,'Shared with '+unit)
    await tap(staff,'Refresh inbox')
    await see(staff,'19 January 2027')
    if((await staff.locator('body').innerText()).includes('Private scholarship'))throw Error('Student-only text in office')
    step='staff'
    const missed=[]
    const detail=staff.locator('.office-detail')
    await by(staff,'Mark as seen').press('Enter')
    const reply=staff.getByLabel('Office reply')
    await reply.waitFor({timeout:3500})
    if(!await detail.evaluate(el=>el===document.activeElement))missed.push('seen')
    await reply.fill('Bring the signed letter.\nCollect your certificate.')
    await staff.getByLabel('Decision').selectOption('resolved')
    await fit(staff,'staff-mobile')
    await by(staff,'Preview reply').press('Enter')
    if(!await detail.locator('h3:focus').filter({hasText:'resolved'}).count())missed.push('preview')
    await tap(staff,'Share reply with student')
    await see(staff,'Awaiting student review')
    if(!await detail.evaluate(el=>el===document.activeElement))missed.push('share')
    if(missed.length){
      step='focus-'+missed.join('-')
      throw Error('Staff focus')
    }
    await page.reload()
    await page.locator('#openDesk').click()
    step='review'
    await tap(page,'Review office checklist')
    await tap(page,'Confirm and save')
    step='takeaway'
    await tap(page,'Take checklist with me')
    const takeaway=page.getByRole('dialog')
    await see(takeaway,'On this device')
    if((await takeaway.innerText()).includes('Private scholarship'))throw Error('Unrelated task in takeaway')
    step='download'
    const result=page.waitForEvent('download')
    await tap(page,'Download checklist')
    const file=await result
    if(file.suggestedFilename()!=='mudichachu-checklist.txt')throw Error('Wrong export')
    await page.keyboard.press('Escape')
    await fit(page,'ticket-desktop')
    step='checklist'
    for (const text of ['Bring the signed letter','Collect your certificate']){
      await page.getByRole('checkbox',{name:new RegExp('To do.*'+text)}).click()
      await page.getByRole('checkbox',{name:new RegExp('Done.*'+text),checked:true}).waitFor({timeout:3500})
    }
    await page.locator('#saved-0').getByRole('button',{name:'Complete task'}).click()
    await page.locator('#saved-0').getByText('Completed',{exact:true}).first().waitFor({timeout:3500})
    step='second-tab'
    const peer=await page.context().newPage()
    await peer.goto(url)
    await peer.locator('#openDesk').click()
    await see(peer.locator('#tasks article').filter({hasText:'Private scholarship'}),'Private scholarship')
    step='reset'
    const cleared=page.waitForResponse(r=>r.url().endsWith('/api/reset'))
    await page.locator('#reset').click()
    if(!(await cleared).ok())throw Error('Clear failed')
    await page.locator('#extract').waitFor({state:'visible'})
    step='sign-out'
    await tap(page,'Sign out')
    await see(peer,'Open your desk')
    if((await peer.locator('body').innerText()).includes('Private scholarship'))throw Error('Stale tab')
    await peer.close()
    await see(page,'Open your desk')
    if(practice){
      if(problems.length)throw Error(problems.join(','))
      return 'PASS issued seats, two profiles, temporary office, document conflict, completion and sign-out'
    }
    step='switch'
    await enter(page,keys[2])
    await page.locator('#openDesk').click()
    await see(page,'0 saved')
    if(await page.locator('#tasks article').count())throw Error('Other account visible')
    step='claim'
    await page.locator('#example').selectOption({index:1})
    for(const id of ['extract','confirm','reviewed','approve','track'])await page.locator('#'+id).click()
    await tap(page,'Review office submission')
    await tap(page,'Submit to north')
    await see(page,'Shared with north')
    await tap(staff,'Refresh inbox')
    step='filter'
    await see(staff,'2 requests')
    const group=staff.getByLabel('Show requests')
    const search=staff.getByLabel('Search this office')
    await group.selectOption('review',{timeout:3000})
    await see(staff,'Reimbursement status')
    if(await staff.getByText('Bonafide certificate follow-up').count())throw Error('Resolved in review queue')
    await tap(staff,'Mark as seen')
    await staff.getByLabel('Office reply').fill('Please provide the itemized bill.')
    await group.selectOption('all')
    await search.fill('student07')
    await see(staff,'Bonafide certificate follow-up')
    await search.fill('no one')
    await see(staff,'No matching requests')
    if(await staff.locator('.office-detail').innerText())throw Error('Stale staff detail')
    await search.fill('student23')
    if(await staff.getByLabel('Office reply').inputValue()!=='Please provide the itemized bill.')throw Error('Lost pending draft')
    await fit(staff,'filtered-office')
    step='ask-for-bill'
    const title=await detail.locator('h2').innerText()
    await staff.getByLabel('Decision').selectOption('needs information')
    await tap(staff,'Preview reply')
    await tap(staff,'Share reply with student')
    await see(staff,'Awaiting student review')
    await page.reload()
    await page.locator('#openDesk').click()
    await tap(page,'Review office checklist')
    await tap(page,'Confirm and save')
    step='respond'
    // The CLI pauses on native dialogs. Only accept the prompt to replace this editor.
    await page.evaluate(()=>{
      const original=window.confirm
      window.confirm=text=>{
        window.confirm=original
        return text==='Replace the current editor contents? Saved tasks will stay on your desk.'
      }
    })
    await tap(page,'Open response draft')
    await page.locator('#approve').waitFor({timeout:3500})
    await page.locator('#reviewed').check({timeout:3500})
    if(await page.locator('#ack').isVisible())await page.locator('#ack').check()
    await tap(page,'Approve email')
    await tap(page,'Save response to this task')
    step='preview-response'
    await tap(page,'Review response for office')
    const response=page.getByRole('group',{name:'Review response for office'})
    const body=await response.locator('blockquote').textContent({timeout:3000})
    if(await response.locator('strong').textContent()!==title ||
      !(await response.innerText()).includes('Only your message'))throw Error('Private subject in office preview')
    await fit(page,phoneStudent?'response-phone':'response-desktop')
    const inboxRefresh=staff.waitForResponse(r=>r.url().endsWith('/api/office'),{timeout:3500})
    await tap(staff,'Refresh inbox')
    const refresh=await inboxRefresh
    if(!refresh.ok())throw Error('Cannot check office preview isolation')
    const pending=(await refresh.json()).tickets.find(t=>t.subject===title)
    if(pending?.status!=='needs information'||pending.events.some(e=>e.status==='student response'))
      throw Error('Premature delivery')
    step='deliver-response'
    await tap(response,'Submit to north')
    await see(page,'Shared with north · received')
    await tap(staff,'Refresh inbox')
    await detail.getByRole('heading',{name:'Student response',exact:true}).waitFor({timeout:3500})
    if(await detail.locator('h2').innerText()!==title ||
      await detail.locator('blockquote').last().textContent()!==body)throw Error('Different office copy')
    if(problems.length)throw Error(problems.join(','))
    return 'PASS issued seats, document conflict, separate profiles, staff reply, completion and sign-out'
  } catch(error) {
    // No access keys, response bodies or registry data in shared diagnostics.
    const category=error.name==='TimeoutError'?'timeout':'check'
    throw Error('account-stage='+step+'-'+category)
  } finally {await other.close()}
}
