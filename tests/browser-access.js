async page=>{
  const errors=[],samples=[]
  page.on("console",e=>{if(e.type()==="error")errors.push(e.text())})
  page.on('pageerror',e=>errors.push(e.message))
  page.on('response',r=>{if(r.status()>=400)errors.push(r.status())})
  page.on('request',r=>{if(new URL(r.url()).protocol.startsWith('http')&&new URL(r.url()).origin!==new URL(page.url()).origin)errors.push('External request')})
  await page.emulateMedia({reducedMotion:'reduce'})
  const at=id=>page.locator('#'+id)
  const click=id=>at(id).click({timeout:3000})
  const fit=async()=>{
    if(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth))throw Error('Overflow')
  }
  for(const width of [320,390,768,1024,1440]){
    await page.setViewportSize({width,height:900})
    await page.reload()
    await page.getByText('Offline',{exact:true}).waitFor({timeout:3000})
    const metrics=await page.evaluate(async()=>{
      const shifts=[]
      const obs=new PerformanceObserver(list=>shifts.push(...list.getEntries().filter(x=>!x.hadRecentInput)))
      obs.observe({type:'layout-shift',buffered:true})
      await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))
      obs.disconnect()
      const nav=performance.getEntriesByType('navigation')[0]
      return [innerWidth,Math.round(nav.loadEventEnd),shifts.reduce((n,x)=>n+x.value,0)]
    })
    await click('reset')
    await page.waitForFunction(()=>document.querySelector("#example").selectedIndex===-1)
    await click('extract')
    if(!await at('source').evaluate(e=>e===document.activeElement)||!await at('question').textContent())throw Error('Empty input')
    await at('example').selectOption({index:0})
    await at('source').focus()
    await page.keyboard.press('Tab')
    if(!await at('extract').evaluate(e=>e===document.activeElement&&getComputedStyle(e).outlineStyle==='solid'))throw Error('Keyboard focus')
    const begin=await page.evaluate(()=>performance.now())
    await page.keyboard.press('Enter')
    await at('confirm').waitFor({timeout:2500})
    samples.push([...metrics,Math.round(await page.evaluate(()=>performance.now())-begin)])
    await click('confirm')
    await click('edit')
    await at('body').waitFor({timeout:2500})
    if(await at('consent').isVisible()||await at('toRepair').isVisible())throw Error('Stale review')
    await at('body').fill(await at('body').inputValue()+'\nI have attached a receipt.\n'+'x'.repeat(1250))
    await click('save')
    await at('ack').waitFor({timeout:2500})
    await click('reviewed')
    if(await at('approve').isEnabled())throw Error('Missing acknowledgment')
    await page.evaluate(()=>document.documentElement.style.fontSize='200%')
    await fit()
    await page.evaluate(()=>document.documentElement.style.fontSize='')
    await click('reset')
    await at('source').waitFor()
  }
  if(errors.length)throw Error(JSON.stringify(errors))
  return samples
}
