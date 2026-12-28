// Run on the public build in a fresh, disposable browser profile.
async page=>{
  const at=s=>page.locator(s)
  const check=(ok,message)=>{if(!ok)throw Error(message)}
  const issues=[]
  const origin=new URL(page.url()).origin
  page.on('pageerror',error=>issues.push(error.message))
  page.on('request',r=>{
    if(r.method()!=='GET'||new URL(r.url()).origin!==origin||['xhr','fetch'].includes(r.resourceType()))issues.push(r.method()+' '+r.resourceType())
  })
  page.on('websocket',()=>issues.push('socket'))
  page.setDefaultTimeout(6500)
  await page.emulateMedia({reducedMotion:'reduce'})
  const start=async()=>{
    await page.evaluate(()=>{
      localStorage.clear()
      history.replaceState(null,'',location.pathname+location.search)
    })
    await page.reload()
    await at('#taskDraft').waitFor()
    await page.evaluate(()=>document.fonts.ready)
    await page.evaluate(()=>scrollTo(0,0))
  }
  const capture=at('#capture')
  const choices=at('#noteExamples button')
  const examples=[
    ['தமிழ்',/சான்றிதழ்.*அக்கா/,'எனக்கு இன்டர்ன்ஷிப்புக்கு போனஃபைடு சான்றிதழ் வேண்டும்.'],
    ['Tanglish',/En certificate.*akka/,'Enakku internship-ku bonafide certificate venum'],
    ['हिन्दी',/प्रमाणपत्र.*बहन/,'मुझे इंटर्नशिप के लिए बोनाफाइड प्रमाणपत्र चाहिए।']
  ]
  const editor=at('.mc-compose')
  let reviewed=0,typed=0
  for(const width of [1440,390,320]){
    await page.setViewportSize({width,height:width===320?640:844})
    const shot=async name=>{
      check(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'Horizontal overflow '+name+' '+width)
      await page.screenshot({path:'.playwright-cli/languages-'+name+'-'+width+'.png',animations:'disabled'})
    }
    await start()
    await shot('start')
    check(await choices.count()===3,'Expected three language choices')
    check(await choices.evaluateAll(els=>els.every(el=>{
      const b=el.getBoundingClientRect()
      return b.top>=0&&b.bottom<=innerHeight&&b.height>=44&&b.width>=44
    })),'Examples too small or off screen '+width)
    await capture.fill('Please keep this note.')
    // Playwright CLI pauses run-code on native modals. Exercise both choices.
    await page.evaluate(()=>{
      window.prompts=[]
      window.confirm=message=>window.prompts.push(message)===2
    })
    await choices.first().click()
    check(await capture.inputValue()==='Please keep this note.','Lost a custom note')
    await choices.first().click()
    check(examples[0][1].test(await capture.inputValue()),'Could not replace note after accepting')
    await choices.last().click()
    check(examples[2][1].test(await capture.inputValue()),'Could not switch samples')
    check(await page.evaluate(()=>window.prompts.length===2&&window.prompts.every(p=>p.includes('Replace your note'))),'Unexpected prompt')
    for(const [name,script,manual] of examples){
      await start()
      await at('#noteExamples').getByRole('button',{name}).click()
      const source=await capture.inputValue()
      check(script.test(source)&&await capture.evaluate(n=>document.activeElement===n),'Wrong example or focus '+name)
      check(!await at('#saved-0').count()&&!await page.evaluate(()=>localStorage.getItem('mudichachu:demo:tasks:v2')),'Example saved a task')
      await at('#taskDraft').click()
      await editor.waitFor()
      const subject=editor.locator('input[type=text]'),body=editor.locator('textarea')
      const draft=await body.inputValue()
      check(/Certificate collection/.test(await subject.inputValue())&&/^Hello,.*confirm whether.*May my sister collect.*If so, what documents.*Thank you\.$/s.test(draft),'Missing question '+name)
      check(await subject.isEditable()&&await body.isEditable(),'Read-only wording')
      if(name==='தமிழ்')await shot('draft')
      const edited=draft.replace('Thank you.','Thank you for your help.')
      await body.fill(edited)
      await editor.getByText('Review message').click()
      await at('#proposal summary').click()
      check(await at('#proposal .mc-original p').innerText()===source,'Original lost '+name)
      check(await at('#proposal blockquote').textContent()===edited,'Approved body would differ')
      await at('#proposal').getByText('Approve message').click()
      await at('#saved-0').getByText('Submit to simulated office →').waitFor()
      reviewed++
      await start()
      await capture.fill(manual)
      await at('#taskDraft').click()
      await editor.waitFor()
      check(await subject.inputValue()==='Bonafide certificate request'&&/issue a bonafide certificate for my internship.*Thank you\.$/s.test(await body.inputValue()),'Typed request '+name)
      typed++
    }
    await start()
    await at('#paste').click()
    await at('#siteNoticeText').waitFor()
    check(!await at('#sharedWorkflows').count()&&!/SSO|IAM|multi-tenant|approval demo/i.test(await at('#noticeTools').textContent()),'Internal office templates visible')
    await shot('notice')
    await at('#siteNoticeText').fill('Bring your original receipt.\nSubmit by 21 May 2032.')
    await at('#siteNoticeBtn').click()
    await at('#siteNoticeOut').getByRole('button',{name:'Review as tasks →'}).waitFor()
  }
  check(!issues.length,issues.join(', '))
  return {reviewed,typed,widths:[1440,390,320],notice:'public check works without templates',issues}
}
