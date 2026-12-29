// Fresh visitor, including the wide but short window of the reported issue.
async page=>{
  page.setDefaultTimeout(3400)
  const faults=[]
  const at=s=>page.locator(s)
  const check=(test,msg)=>{if(!test)throw Error(msg)}
  page.on('pageerror',e=>faults.push(e.message))
  page.on('request',r=>{if(['xhr','fetch'].includes(r.resourceType())||r.method()!=='GET')faults.push(r.method())})
  await page.emulateMedia({reducedMotion:'reduce'})
  await page.reload()
  await page.evaluate(()=>document.fonts.ready)
  for(const [width,height] of [[1871,782],[1440,900],[1024,768],[981,740],[820,720],[768,820],[390,790],[360,720],[320,640]]){
    await page.setViewportSize({width,height})
    await page.evaluate(()=>window.scrollTo(0,0))
    const dims=await page.evaluate(()=>{
      const rect=s=>document.querySelector(s)?.getBoundingClientRect()
      const usable=s=>rect(s)?.width>=44&&rect(s).height>=44&&rect(s).top>=0&&rect(s).bottom<=innerHeight
      return {
        first:['#capture','#taskAdd','#taskDraft','#voiceNote summary','#tryDeadline'].every(usable),
        overflow:document.documentElement.scrollWidth>innerWidth+1,
      }
    })
    check(dims.first&&!dims.overflow,'Missing first action at '+width+' '+JSON.stringify(dims))
    await page.screenshot({path:'.playwright-cli/desk-'+width+'.png',animations:'disabled'})
    check(!await at('#pickup').isVisible(),'Pickup visible before opening at '+width)
    await at('#pickupLink').click()
    await at('#pickup').waitFor()
    const slip=await page.evaluate(()=>{
      const rect=s=>document.querySelector(s)?.getBoundingClientRect()
      return {
        ticket:rect('.pickup-slip')?.width, heading:rect('.slip-head')?.height, ticketHeight:rect('.pickup-slip')?.height,
        overflow:document.documentElement.scrollWidth>innerWidth+1,
      }
    })
    check(slip.ticket>=250 && slip.heading<170 && slip.ticketHeight<640,'Collapsed collection instructions at '+width+' '+JSON.stringify(slip))
    check(!slip.overflow,'Pickup overflow at '+width)
    await at('#pickupBack').click()
    await at('#pickup').waitFor({state:'hidden'})
  }
  await at('#tourLink').click()
  await at('#tourPlay').click()
  await page.waitForFunction(()=>document.querySelector('#tourProgress')?.value>0,null,{timeout:1250})
  await page.waitForFunction(()=>document.querySelector('#video img').src.endsWith('conflict.png'),null,{timeout:5100})
  await at('#demo a[href="#experience"]').click()
  await at('#demo').waitFor({state:'hidden'})
  check(!await at('#demo').isVisible(),'Tour left open')
  check(await at('#tourPlay').textContent()==='Play screen tour','Offscreen playback')
  await at('#capture').fill('Collect my certificate')
  await at('#taskAdd').click()
  await at('#saved-0').waitFor()
  await page.reload()
  await at('#saved-0').waitFor()
  check(await at('.mc-focus').isVisible(),'Missing next step')
  check(await at('#saved-0').evaluate(el=>el.getBoundingClientRect().top<document.querySelector('#deskEntry').getBoundingClientRect().top),'Examples before saved work')
  await at('#newVoice').click()
  await at('#voiceNote [data-voice=record]').waitFor()
  await at('#menu').click()
  await at('button[data-view="Office Desk"]').click()
  check(!await at('#taskCount').isVisible(),'Student task count exposed in the office')
  await at('#myDesk').and(page.getByRole('link',{name:'My tasks',exact:true})).click()
  check(await at('#taskCount').isVisible()&&await at('#taskCount').innerText()==='1','Missing count back on the student desk')
  check(!await at('#voiceNote [data-voice=record]').isVisible(),'Recorder remained open')
  check(!faults.length,faults.join())
  return 'PASS first use at nine widths, playable tour, no requests to a service, save and resume'
}
