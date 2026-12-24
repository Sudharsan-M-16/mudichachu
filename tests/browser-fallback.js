async page=>{
  await page.reload()
  await page.getByText('Offline',{exact:true}).waitFor({timeout:3000})
  const at=id=>page.locator('#'+id)
  const click=id=>at(id).click({timeout:3000})
  await click('reset')
  await page.waitForFunction(()=>document.querySelector('#example').selectedIndex===-1)
  await page.evaluate(()=>{
    Object.defineProperty(navigator.mediaDevices,'getUserMedia',{value:async()=>{throw new DOMException('Denied','NotAllowedError')}})
    Object.defineProperty(navigator.clipboard,'writeText',{value:async()=>{throw new DOMException('Denied','NotAllowedError')}})
    // Exercise the real capture component without enabling provider routes.
    document.getElementById('audio').hidden=false
  })
  await click('summary')
  await click('record')
  await page.getByText(/Recording unavailable/).waitFor({timeout:2000})
  await at('source').fill('Ask my professor.')
  await click('extract')
  await page.getByText(/What should you ask/).waitFor({timeout:2000})
  await at('source').fill('Ask my professor for a recommendation letter.')
  await click('extract')
  await click('confirm')
  await page.getByText('Review the details yourself').waitFor({timeout:3000})
  await click('reviewed')
  await click('approve')
  await click('copy')
  await at('fallback').waitFor({timeout:2000})
  if(!(await at('fallback').inputValue()).includes('Dear Professor,'))throw Error('Missing fallback')
  if(!(await at('status').textContent()).includes('blocked'))throw Error('False copy')
  await click('reset')
  await at('source').waitFor()
  return 'denied mic, typed clarification, general and denied clipboard passed'
}
