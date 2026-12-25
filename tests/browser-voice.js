async page=>{
  const at=id=>page.locator('#'+id)
  const click=id=>at(id).click({timeout:3000})
  const calls=[],errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('response',r=>{if(!r.ok())errors.push(r.status())})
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
  for(const width of [1440,390]){
    await page.setViewportSize({width,height:900})
    await page.reload()
    await page.getByText('Live',{exact:true}).waitFor({timeout:2500})
    await click('reset')
    await page.waitForFunction(()=>document.querySelector('#example').selectedIndex===-1)
    await upload()
    await at('sourceLabel').filter({hasText:'transcript'}).waitFor({timeout:2500})
    if(!await at('source').evaluate(e=>e===document.activeElement&&e.value.includes('December')))throw Error('Transcript')
    await click('extract')
    await click('confirm')
    await at('repair').waitFor({timeout:2500})
    await upload()
    await at('propose').filter({hasText:'voice'}).waitFor({timeout:2500})
    await click('propose')
    await at('change').filter({hasText:'Spoken'}).waitFor({timeout:2500})
    await click('accept')
    await click('speak')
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
  if(errors.length||calls.length!==4)throw Error(JSON.stringify([errors,calls]))
  return 'mock HTTP voice and correction passed at 1440 and 390'
}
