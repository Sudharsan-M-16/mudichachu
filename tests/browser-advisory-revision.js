// Local offline backend only. Hold the real check until the email has changed.
async page=>{
  page.setDefaultTimeout(4000)
  const at=id=>page.locator('#'+id)
  const click=id=>at(id).click()
  const fail=message=>{throw Error(message)}
  const errors=[]
  page.on('pageerror',e=>errors.push(e.name))
  let calls=0
  page.on('request',r=>{
    if(r.url().endsWith('/api/verify/advisory'))calls++
    if(r.url().endsWith('/api/prism'))errors.push('provider')
  })
  if(new URL(page.url()).hostname!=='127.0.0.1'||!await page.getByText('Offline',{exact:true}).isVisible())fail('Offline fixture only')
  for(const width of [390,1440,320]){
    await page.setViewportSize({width,height:840})
    await click('reset')
    await page.waitForFunction(()=>document.querySelector('#example').selectedIndex===-1)
    await at('example').selectOption({index:0})
    await click('extract')
    await click('confirm')
    await at('advisoryBtn').waitFor()
    // Delay delivery, not the network. The server still evaluates the actual email.
    await page.evaluate(()=>{
      const fetch=window.fetch.bind(window)
      window.fetch=async(...args)=>{
        const result=await fetch(...args)
        if(args[0]==='/api/verify/advisory'){
          window.fetch=fetch
          await new Promise(done=>window.deliverCheck=done)
        }
        return result
      }
    })
    await click('advisoryBtn')
    await page.waitForFunction(()=>typeof window.deliverCheck==='function')
    await click('edit')
    await at('body').waitFor()
    await at('body').fill((await at('body').inputValue())+'\nI have attached the voucher.')
    await click('save')
    await at('warning').waitFor()
    await page.evaluate(async()=>{
      window.deliverCheck()
      delete window.deliverCheck
      await new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)))
    })
    if((await at('advisoryOut').textContent()).trim())fail('Stale advisory shown for edited text')
    await click('advisoryBtn')
    await at('advisoryOut').getByText(/Attachment or payment/).waitFor()
    if((await at('advisoryOut').innerText()).includes('Promise or decision'))fail('Attachment incorrectly labeled as promise')
    if(await at('ack').isChecked()||await at('copy').isVisible())fail('Check conferred authority')
    if(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1))fail('Overflow')
  }
  if(calls!==6||errors.length)fail(JSON.stringify({calls,errors}))
  return 'PASS late check discarded, current claim shown, acknowledgment separate at 390/1440/320'
}
