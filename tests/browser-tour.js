// Built public site, with no video configured. The interactive screen tour stays local.
async page=>{
  const failures=[]
  page.setDefaultTimeout(3500)
  page.on('request',request=>{
    const u=new URL(request.url())
    if(['fetch','xhr'].includes(request.resourceType())||u.hostname!==new URL(page.url()).hostname)failures.push('unexpected service')
  })
  page.on('pageerror',e=>failures.push(e.name))
  const tour=page.locator('#demo')
  await page.emulateMedia({reducedMotion:'reduce'})
  await page.locator('.lead a[href="#demo"]').click()
  const next=tour.getByRole('button',{name:'Next screen'})
  const prev=tour.getByRole('button',{name:'Previous screen'})
  const poster=tour.locator('img')
  await next.focus()
  for(const [index,id] of ['conflict','review','office','takeaway','complete','capture'].entries()){
    await page.setViewportSize({width:[1440,1280,1024,768,390,320][index],height:880})
    await page.keyboard.press('Enter')
    await poster.evaluate(n=>n.decode())
    if(!((await poster.getAttribute('src')).includes(id)))throw Error('Wrong step '+id)
    if(!await next.evaluate(n=>n===document.activeElement))throw Error('Lost keyboard focus')
    if(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth))throw Error('Overflow')
  }
  await prev.click()
  if(!(await tour.locator('#tourDescription').innerText()).includes('student'))throw Error('Missing completion')
  const play=tour.getByRole('button',{name:'Play screen tour'})
  await play.click()
  await tour.getByRole('button',{name:'Pause tour'}).click()
  await play.waitFor()
  if(failures.length)throw Error(failures.join(' '))
  return 'PASS six real local screenshots, keyboard, play and pause, subdirectory, no third-party or API requests'
}
