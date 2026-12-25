async page=>{
  const at=id=>page.locator('#'+id)
  const click=id=>at(id).click({timeout:2500})
  for(const width of [1440,390,320]){
    await page.setViewportSize({width,height:900})
    await page.reload()
    await click('reset')
    await page.waitForFunction(()=>document.querySelector('#example').selectedIndex===-1)
    await at('example').selectOption({index:0})
    await click('extract')
    await page.locator('#compareForm summary').click()
    await at('noticeLine').fill('Internship deadline: 12 January 2027')
    if(await at('confirm').isEnabled())throw Error('unchecked notice')
    await click('compare')
    await at('useNotice').waitFor({timeout:2500})
    if(await at('confirm').isEnabled()||await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth))throw Error('conflict gate or overflow')
    await page.screenshot({path:'.playwright-cli/notice-'+width+'.png',fullPage:true})
    await click('useNotice')
    await click('confirm')
    await at('paper').getByText(/12 January 2027/).waitFor({timeout:2500})
    if(!(await at('paper').innerText()).includes('12 December 2026'))throw Error('wrong role')
  }
  return 'notice passed'
}
