async page=>{
  const at=id=>page.locator('#'+id)
  const click=id=>at(id).click({timeout:3000})
  for(const width of [1440,390,320]){
    await page.setViewportSize({width,height:900})
    await page.reload()
    await click('reset')
    await page.waitForFunction(()=>document.querySelector('#example').selectedIndex===-1)
    await at('example').selectOption({index:1})
    await click('extract')
    await click('confirm')
    await click('edit')
    await at('subject').fill('Claim & status + #update?')
    await click('save')
    await click('reviewed')
    await click('approve')
    await at('finish').waitFor({timeout:3000})
    await page.evaluate(()=>{
      window.links=[]
      window.open=()=>({location:{replace:url=>window.links.push(url)}})
      const create=URL.createObjectURL
      URL.createObjectURL=blob=>{window.ics=blob.text();return create(blob)}
    })
    await click('gmail')
    await click('whatsapp')
    await page.waitForFunction(()=>window.links.length===2)
    const ok=await page.evaluate(async()=>{
      const state=await(await fetch('/api/state')).json()
      const [g,w]=window.links.map(u=>new URL(u))
      return g.origin==='https://mail.google.com'&&g.searchParams.get('su')===state.subject&&g.searchParams.get('body')===state.body&&w.origin==='https://wa.me'&&w.searchParams.get('text')==='Subject: '+state.subject+'\n\n'+state.body&&document.documentElement.scrollWidth<=innerWidth
    })
    if(!ok)throw Error('handoff mismatch or overflow')
    await page.locator('#finish summary').click()
    await at('when').fill('2032-04-12')
    await Promise.all([page.waitForEvent('download',{timeout:3000}),click('calendar')])
    if(!(await page.evaluate(()=>window.ics)).includes('DTSTART;VALUE=DATE:20320412'))throw Error('calendar')
    await click('nudge')
    await at('finish').waitFor({state:'hidden',timeout:3000})
    if(await at('reviewed').isChecked()||!await at('approve').isDisabled())throw Error('approval carried over')
    await click('reviewed')
    await click('approve')
    await at('finish').waitFor({timeout:3000})
    await click('edit')
    await at('editor').waitFor({timeout:3000})
    if(await at('finish').isVisible())throw Error('stale')
  }
  return 'three widths passed'
}
