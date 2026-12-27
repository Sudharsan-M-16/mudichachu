// Supply a fictional configuration and intercept every player request in the browser.
async page=>{
  page.setDefaultTimeout(4000)
  const seen=[],errors=[]
  page.on('pageerror',e=>errors.push(e.name))
  const origin=new URL(page.url()).origin
  let url='https://youtu.be/aaaaaaaaaaa'
  await page.route('**/*',r=>{
    const u=new URL(r.request().url())
    if(u.origin===origin){
      if(!u.pathname.endsWith('/config.mjs'))return r.continue()
      return r.fulfill({contentType:'text/javascript',body:'export const youtubeURL = '+JSON.stringify(url)})
    }
    seen.push(u.href)
    return r.fulfill({contentType:'text/html',body:'<html lang="en"><title>Intercepted</title><main>Offline test</main></html>'})
  })
  await page.reload()
  await page.locator('#tourLink').click()
  const open=page.getByRole('button',{name:'Watch on YouTube'})
  await open.waitFor()
  if(seen.length)throw Error('Third party request before choosing video')
  await page.locator('#tourPlay').click()
  await open.click()
  await page.frameLocator('iframe').getByText('Offline test',{exact:true}).waitFor()
  if(await page.locator('#tourPlay').textContent()!=='Play screen tour')throw Error('Screen tour playing under video')
  await page.keyboard.press('Escape')
  await page.locator('iframe').waitFor({state:'detached'})
  if(!await open.evaluate(n=>n===document.activeElement))throw Error('Focus lost')
  await page.locator('#window-tour').click()
  await open.click()
  await page.frameLocator('iframe').getByText('Offline test',{exact:true}).waitFor()
  await page.goBack()
  await page.locator('iframe').waitFor({state:'detached'})
  url='https://example.invalid/watch?v=aaaaaaaaaaa'
  await page.reload()
  await page.locator('#tourPlay').waitFor()
  if(await open.count())throw Error('Unexpected host accepted')
  if(errors.length||seen.length!==2||seen.some(u=>u!=='https://www.youtube-nocookie.com/embed/aaaaaaaaaaa?cc_load_policy=1'))throw Error('Unexpected player requests '+seen.length+' or script errors '+errors.join(','))
  return 'PASS opt-in player test double, both tours preserved, escape, history, host restriction, no network to player'
}
