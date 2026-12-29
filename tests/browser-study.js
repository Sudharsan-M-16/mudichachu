async page=>{
  page.setDefaultTimeout(4200)
  const problems=[]
  await page.emulateMedia({reducedMotion:'reduce'})
  page.on('pageerror',e=>problems.push(e.name))
  page.on('request',r=>{if(r.method()!=='GET'||['xhr','fetch'].includes(r.resourceType()))problems.push('network')})
  const host=page.locator('#paperwork')
  await page.goto(page.url().split('#')[0]+'#paperwork')
  await page.evaluate(()=>document.fonts.ready)
  for(const width of [1440,768,390,320]){
    await page.setViewportSize({width,height:920})
    const items=host.locator('.study-options button')
    for(const [i,n] of [2,3,1,2].entries()){
      await items.nth(i).press('Enter')
      await host.getByText('Reveal the recorded match',{exact:true}).press('Enter')
      const marked=host.locator('.study-lines .matched')
      if(await marked.count()!==1)throw Error('expected one recorded match')
      const position=await marked.evaluate(el=>[...el.parentElement.children].indexOf(el)+1)
      if(position!==n)throw Error('visible rank')
      if(!await host.getByText(new RegExp('Line '+n+' of 3')).isVisible()||
        await host.locator('.study-lines li').count()!==3)throw Error('context lost')
      const comparison=host.locator('.study-result')
      await comparison.getByText('Local search · Line '+n+' of 3',{exact:true}).waitFor()
      await comparison.getByText(new RegExp('^Token Factory · Line '+n+' of 3 · ')).waitFor()
      if(await host.evaluate(e=>e.scrollWidth>e.clientWidth+1||document.documentElement.scrollWidth>innerWidth+1))throw Error('overflow '+width)
      if(i===1||i===3){
        await host.locator('.study-sheet').evaluate(el=>el.scrollIntoView({block:'center'}))
        await page.screenshot({path:'.playwright-cli/search-'+i+'-'+width+'.png',animations:'disabled'})
      }
      await host.getByText('Hide the match',{exact:true}).click()
      if(await marked.count()||await host.locator('.study-result').innerText())throw Error('old evidence')
    }
  }
  if(problems.length)throw Error(problems.join(','))
  return 'PASS recorded search, four queries in four layouts, keyboard, full context and zero POST or fetch'
}
