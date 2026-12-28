// Fresh signed-out sample. No microphone, accounts or provider calls.
async page=>{
  const faults=[]
  const origin=new URL(page.url()).origin
  page.on('pageerror',e=>faults.push(e.message))
  page.on('request',r=>{
    if(r.method()!=='GET'||new URL(r.url()).origin!==origin||['xhr','fetch'].includes(r.resourceType()))faults.push('unexpected network')
  })
  page.on('websocket',()=>faults.push('socket'))
  page.setDefaultTimeout(5500)
  await page.emulateMedia({reducedMotion:'reduce'})
  const at=sel=>page.locator(sel)
  const result=at('#siteNoticeOut')
  const english='Bring one original and two photocopies.\nYour sister can collect it only if she brings a signed letter.'
  for(const width of [1440,390,320]){
    await page.setViewportSize({width,height:840})
    await page.goto(page.url().split('#')[0]+'#noticeTools')
    const analyze=async text=>{
      await at('#siteNoticeText').fill(text)
      if(await result.innerText())throw Error('Stale notice after edit')
      await at('#siteNoticeBtn').click()
      await result.locator('.mc-notice-result').waitFor()
    }
    await analyze(english)
    const details=result.locator('.mc-reading-guide')
    await details.locator('summary').press('Enter')
    if((await details.locator('blockquote').textContent())!==english)throw Error('Missing original')
    for(const [lang,pattern] of [['ta',/இரண்டு.*நகல்.*மட்டுமே/su],['hi',/दो.*फोटोकॉपी.*तभी.*हस्ताक्षर/su]]){
      const guide=details.locator('p[lang='+lang+']')
      if(!pattern.test(await guide.innerText()))throw Error('Missing condition in '+lang)
    }
    await page.evaluate(()=>document.fonts.ready)
    if(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth))throw Error('Width '+width)
    await details.scrollIntoViewIfNeeded()
    await page.screenshot({path:'.playwright-cli/notice-reading-'+width+'.png',animations:'disabled'})
    await analyze(english+'\nUnless your request has changed.')
    if(await details.count())throw Error('Partial translation')
    await analyze('Internship orientation on 3 July 2032.\nCertificate request date: 1 July 2032\nInternship deadline: 4 July 2032')
    const dates=await result.locator('li').allTextContents()
    if(dates.length!==3||!dates[0].startsWith('Notice date')||!dates[1].startsWith('Certificate request date')||
      !dates[2].startsWith('Internship application deadline'))throw Error('Date roles '+dates)
  }
  if(faults.length)throw Error(faults.join(','))
  return 'PASS exact Tamil and Hindi readings, stale text cleared, partial matches withheld, distinct date roles, 1440 / 390 / 320, no provider requests'
}
