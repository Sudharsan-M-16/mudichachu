async page=>{
 const violations=[]
 const start=page.url().split('#')[0]
 const origin=new URL(start).origin
 page.setDefaultTimeout(8000)
 page.on('request',r=>{if(new URL(r.url()).origin!==origin||r.method()!=='GET'||['xhr','fetch'].includes(r.resourceType()))violations.push(r.resourceType())})
 page.on('pageerror',e=>violations.push(e.name))
 page.on('websocket',()=>violations.push('socket'))
 await page.emulateMedia({reducedMotion:'reduce'})
 const names=['Saaras','Dictate','Token Factory','Sarvam 105B','Bulbul','Document AI','Mayura','Prism','Voice Agents','Cowork','Content Studio']
 for (const width of [1440,390,320]){
   await page.setViewportSize({width,height:880})
   await page.goto(start+'#evidence')
   const section=page.locator('#evidence')
   const control=section.locator('summary').filter({hasText:'What’s still being tested?'})
   if(!(await section.getByText('Voice Agents',{exact:true}).isVisible()))await control.press('Enter')
   const text=await section.innerText()
   if(names.some(name=>!text.includes(name))||!text.includes('no Sarvam calls')||!text.includes('simulator')||
      !text.includes('9/11')||!text.includes('Content Studio dashboard')||!text.includes('Window 3 to Window 5')||
      text.includes('no verified output')||await section.locator('audio,video').count())throw Error('wrong status')
   if(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth))throw Error('overflow '+width)
   if(await page.locator('iframe').count())throw Error('Unexpected embed')
   await control.press('Enter')
   await page.goto(start+'#how')
   if(!/simulated office/.test(await page.locator('#how').innerText()))throw Error('missing boundary')
   if(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth))throw Error('how '+width)
 }
 if(violations.length)throw Error(JSON.stringify(violations))
 return 'PASS provider boundaries, screen tour fallback, 11 statuses, zero calls and 3 viewports'
}
