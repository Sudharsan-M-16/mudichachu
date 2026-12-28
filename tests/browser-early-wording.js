// Hold the full desk offline while the local draft helper remains available.
async page=>{
  const url=page.url().split('#')[0]
  page.setDefaultTimeout(3500)
  for(const width of [320,390,1440]){
    await page.setViewportSize({width,height:760})
    await page.evaluate(()=>localStorage.clear())
    let release
    const hold=new Promise(resolve=>{release=resolve})
    await page.route('**/app.mjs',async r=>{await hold;await r.continue()})
    try{
      await page.goto(url,{waitUntil:'commit'})
      const note='I asked for my bonafide last Friday. Internship closes tomorrow. Can my sister collect it?'
      await page.locator('#capture').fill(note)
      const preview=page.getByRole('button',{name:'Preview wording',exact:true})
      await preview.press('Enter')
      const box=page.getByRole('dialog',{name:'Suggested wording'})
      await box.getByText(/tomorrow/).first().waitFor()
      if(!await box.getByRole('button',{name:'Back to note'}).evaluate(b=>b===document.activeElement))throw Error('Missing dialog focus')
      const body=await box.locator('blockquote').textContent()
      if(!body.includes('tomorrow')||await box.evaluate(d=>d.scrollWidth>d.clientWidth))throw Error('Preview mismatch')
      if(await page.evaluate(()=>localStorage.length))throw Error('Unexpected save')
      await page.screenshot({path:'.playwright-cli/wording-'+width+'.png'})
      await page.keyboard.press('Escape')
      await page.locator('#capture').fill('My password is testing')
      if(await preview.isVisible())throw Error('Private wording exposed')
      await page.locator('#capture').fill(note)
      await preview.click()
      release()
      await box.getByRole('button',{name:'Save and edit draft'}).click()
      if(await page.locator('.mc-compose textarea').inputValue()!==body)throw Error('Draft changed')
      if(await page.locator('#proposal blockquote').count())throw Error('Unexpected review')
    }finally{release();await page.unroute('**/app.mjs')}
  }
  return 'PASS early preview, private wording, escape, editable handoff, no auto-save'
}
