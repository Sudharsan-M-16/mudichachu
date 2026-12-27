// The small second story follows an actual local exchange using fictional records.
async page=>{
  page.setDefaultTimeout(3900)
  const errors=[]
  const ok=(value,label)=>{if(!value)throw Error(label)}
  const origin=new URL(page.url()).origin
  page.on('pageerror',e=>errors.push(e.name))
  page.on('request',r=>{
    if(r.method()!=='GET'||new URL(r.url()).origin!==origin||['xhr','fetch'].includes(r.resourceType()))errors.push(r.resourceType())
  })
  await page.emulateMedia({reducedMotion:'reduce'})
  const tour=page.locator('#demo')
  const slide=tour.locator('img')
  const at=async key=>{
    await slide.evaluate(n=>n.decode())
    ok((await slide.getAttribute('src')).endsWith('/'+key+'.webp'),'Missing '+key)
    ok((await slide.getAttribute('alt')).length>=20,'No description')
    ok(await slide.evaluate(n=>n.naturalWidth===1500&&n.naturalHeight===1000&&n.width>=270),'Broken frame')
  }
  await page.setViewportSize({width:1440,height:820})
  await page.locator('#tourLink').click()
  const story=tour.getByRole('link',{name:'Window change'})
  await story.click()
  ok(page.url().endsWith('#window-tour'),'No stable story link')
  await page.reload()
  await story.waitFor()
  ok(await story.getAttribute('aria-current')==='page','Missing selected story')
  await at('packed')
  await page.screenshot({path:'.playwright-cli/tour-desktop.png'})
  const play=tour.getByRole('button',{name:'Play screen tour'})
  await play.click()
  await page.waitForFunction(()=>document.querySelector('#video img').src.endsWith('/clip.webp'),null,{timeout:6100})
  await tour.getByRole('button',{name:'Pause tour'}).click()
  await at('clip')
  const next=tour.getByRole('button',{name:'Next screen'})
  await next.focus()
  for(const [size,id] of [[1024,'hold'],[390,'ask'],[320,'compare'],[768,'collected'],[980,'packed']]){
    await page.setViewportSize({width:size,height:820})
    await page.keyboard.press('Enter')
    await at(id)
    ok(await next.evaluate(n=>n===document.activeElement),'Lost keyboard focus')
    ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'Overflow')
    if(size<400)await page.screenshot({path:'.playwright-cli/tour-'+size+'.png',fullPage:true})
  }
  await page.locator('#tourPrev').click()
  ok((await tour.locator('#tourDescription').innerText()).includes('collected'),'Missing outcome')
  await play.click()
  await at('packed')
  await tour.getByRole('link',{name:'Request'}).click()
  await play.waitFor()
  ok((await slide.getAttribute('src')).endsWith('capture.png'),'Wrong first story')
  await page.goBack()
  await at('packed')
  await tour.getByRole('link',{name:/Try the pickup/}).click()
  await page.locator('#pickup').waitFor()
  ok(!await tour.isVisible()&&page.url().endsWith('#pickup'),'Wrong exit')
  ok(!errors.length,errors.join(' '))
  return 'PASS pickup tour direct link, 6 frames, playback, keyboard, history, phone, no external requests'
}
