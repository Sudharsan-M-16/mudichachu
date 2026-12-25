async page=>{
  const at=id=>page.locator('#'+id)
  const click=id=>at(id).click({timeout:3000})
  const calls=[],errors=[],rejected=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('response',r=>{if(r.status()===422&&r.url().endsWith("/api/correct"))rejected.push(r.status());else if(!r.ok())errors.push(r.status())})
  page.on('request',r=>{if(r.url().endsWith('/api/hear'))calls.push(r.method())})
  const upload=async()=>{
    await click('summary')
    const before=calls.length
    const select=empty=>page.evaluate(empty=>{
      const buffer=new Uint8Array(empty?0:3244)
      if(!empty)buffer.set(Array.from(atob('UklGRqQMAABXQVZFZm10IBAAAAABAAEAgD4AAAB9AAACABAAZGF0YYAMAAA='),c=>c.charCodeAt(0)))
      const data=new DataTransfer()
      data.items.add(new File([buffer],'silence.wav',{type:'audio/wav'}))
      const input=document.querySelector('#file')
      input.files=data.files
      input.dispatchEvent(new Event('change'))
    },empty)
    await select(true)
    if(await at('sendAudio').isVisible())throw Error('Empty preview')
    await select(false)
    await page.waitForFunction(()=>document.querySelector('#preview').readyState>0,null,{timeout:2500})
    if(calls.length!==before)throw Error('Shared without consent')
    await click('sendAudio')
  }
  for(const width of [1440,390,320]){
    await page.setViewportSize({width,height:900})
    await page.reload()
    await page.getByText('Live',{exact:true}).waitFor({timeout:2500})
    await click('reset')
    await page.waitForFunction(()=>document.querySelector('#example').selectedIndex===-1)
    await upload()
    await at('sourceLabel').filter({hasText:'transcript'}).waitFor({timeout:2500})
    if(!await at('source').evaluate(e=>e===document.activeElement&&e.value.includes('December')))throw Error('Transcript')
    const number=at('heardValues').getByRole('button',{name:'12',exact:true})
    await number.press('Enter',{timeout:2000})
    if(!await at('source').evaluate(e=>e===document.activeElement&&e.value.slice(e.selectionStart,e.selectionEnd)==='12'))throw Error('Number selection')
    if(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth))throw Error('Transcript overflow')
    await page.screenshot({path:'.playwright-cli/mock-transcript-'+width+'.png',fullPage:true})
    await click('extract')
    await click('confirm')
    if(width===320){
      await at('recover').waitFor({timeout:2000})
      await click('recover')
      await at('composition').filter({hasText:'Basic draft'}).waitFor({timeout:2000})
    }
    await at('repair').waitFor({timeout:2500})
    await upload()
    await at('propose').filter({hasText:'voice'}).waitFor({timeout:2500})
    await click('propose')
    if(width===320){
      await at('repairHint').filter({hasText:'transcript'}).waitFor({timeout:2000})
      if(!await at('role').evaluate(e=>!e.disabled&&e===document.activeElement&&!e.value))throw Error('Unsafe role default')
      await page.screenshot({path:'.playwright-cli/mock-repair-320.png',fullPage:true})
      await at('role').selectOption('fact_2')
      await at('value').fill('January 17')
      await click('propose')
    }
    await at('change').filter({hasText:width===320?'Typed':'Spoken'}).waitFor({timeout:2500})
    await click('accept')
    await click('speak')
    await at('listen').waitFor({timeout:2500})
    if(await at('readback').locator('audio').count())throw Error('Premature audio')
    await click('listen')
    await page.waitForFunction(()=>document.querySelector('#readback audio')?.readyState>0,null,{timeout:3000})
    const text=await at('readback').textContent()
    if(!text.includes('17 January 2027')||!text.includes('12 December 2026'))throw Error('Wrong revision')
    await click('reviewed')
    await click('approve')
    await at('copy').waitFor({timeout:2500})
    await click('edit')
    await at('body').waitFor({timeout:2500})
    if(await at('copy').isVisible()||await at('readback').locator('audio').count())throw Error('Stale media')
  }
  if(errors.length||calls.length!==6||rejected.length!==1)throw Error(JSON.stringify([errors,calls]))
  return 'mock HTTP voice and correction passed at 1440, 390 and manual recovery at 320'
}
