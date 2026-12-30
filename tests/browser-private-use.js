// Local offline request and isolated browser demo, no provider use.
async page=>{
  page.setDefaultTimeout(3500)
  const at=s=>page.locator(s)
  const problems=new Set()
  page.on('pageerror',e=>problems.add(e.name))
  const fit=async stage=>{
    if(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1))problems.add(stage+' overflow')
  }
  const actionVisible=async (selector,label)=>{
    await at(selector).waitFor()
    const visible=await at(selector).evaluate(n=>{
      const r=n.getBoundingClientRect()
      return r.top>=-1&&r.top<=innerHeight-44&&n===document.activeElement
    })
    if(!visible)problems.add(label+' focus off screen')
  }
  await page.emulateMedia({reducedMotion:'reduce'})
  for(const width of [320,360,390,430,768,1024,1440,1871]){
    await page.setViewportSize({width,height:width===320?568:800})
    await page.reload()
    await at('#extract:enabled').waitFor()
    await page.evaluate(()=>document.fonts.ready)
    await fit('start '+width)
    if(width===320)await actionVisible('#request','First step')
    if((await at('nav').innerText()).includes('Send it'))problems.add('Progress implies sending')
  }
  await page.setViewportSize({width:360,height:640})
  await at('#extract').click()
  await at('#confirm:enabled').waitFor()
  await actionVisible('#evidence','Check')
  await fit('verify')
  await at('#confirm').click()
  await at('#reviewed').waitFor()
  await actionVisible('#review','Review')
  await fit('review')
  await at('#reviewed').check()
  await at('#approve').click()
  await at('#copy:enabled').waitFor()
  await actionVisible('#copy','Approved')
  if((await at('#finish h2').innerText()).includes('முடிச்சாச்சு'))problems.add('Approval looks complete')
  await page.goto(new URL('/?mode=demo',page.url()).href)
  await at('#capture').waitFor()
  if(!await at('#privacy').isVisible()||!(await at('#privacy').innerText()).includes('No backend'))problems.add('Demo privacy hidden')
  if((await at('nav[aria-label=Progress]:visible').count()))problems.add('Editor progress in isolated demo')
  await fit('offline demo')
  // A new page after signing out may share the desk's exhausted minute.
  await page.route('**/api/state',route=>route.fulfill({status:429,json:{}}),{times:1})
  await page.goto(new URL('/',page.url()).href)
  await at('main:visible').waitFor()
  if(!(await at('#status').innerText()).includes('one minute')||
     await at('#desk, nav, .mc-shortcuts').evaluateAll(els=>els.some(n=>n.getClientRects().length))){
    throw Error('Busy desk needs a clear recovery action without stale controls')
  }
  await page.getByRole('button',{name:'Reload desk'}).click()
  await at('#copy:enabled').waitFor()
  if(problems.size)throw Error([...problems].join(', '))
  return 'PASS local offline request, focus, demo disclosure and eight widths'
}
