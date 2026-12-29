// Open the bare Pages URL with Playwright CLI in a fresh profile.
async page=>{
  const base=page.url().split('#')[0]
  const at=s=>page.locator(s)
  const check=(value,message)=>{if(!value)throw Error(message)}
  const saved=()=>page.evaluate(()=>localStorage.getItem('mudichachu:demo:tasks:v2'))
  const faults=[]
  page.setDefaultTimeout(5000)
  page.on('pageerror',e=>faults.push(e.name))
  page.on('request',r=>{if(r.method()!=='GET'||['xhr','fetch'].includes(r.resourceType()))faults.push('unexpected request')})
  await page.emulateMedia({reducedMotion:'reduce'})
  await at('#taskDesk:not([aria-busy])').waitFor()
  for(const [i,note] of ['Bonafide for a summer internship','Ask about my travel receipt'].entries()){
    await at('#capture').fill(note)
    await at('#taskAdd').click()
    await at('#saved-'+i).waitFor()
  }
  const original=await saved()
  check(original&&original.includes('travel receipt'),'Missing saved tasks')
  const art=at('#firstFlight')
  const headingCount=()=>page.getByRole('heading',{level:1}).count()
  const welcome=async width=>{
    await at('#taskDesk:not([aria-busy])').waitFor()
    await art.evaluate(n=>n.decode())
    const fit=await art.evaluate(n=>{
      const r=n.getBoundingClientRect()
      return r.width>110&&r.top>=0&&r.bottom<=innerHeight+1&&document.documentElement.scrollWidth<=innerWidth+1
    })
    check(fit&&await art.isVisible(),'Illustration missing from returning welcome at '+width)
    check(await headingCount()===1&&await at('.opening h1').isVisible(),'Missing welcome heading')
    check(await at('#taskCount').innerText()==='2'&&await at('#taskCount').isVisible(),'Missing count')
    check(await saved()===original,'Opening welcome rewrote saved tasks')
  }
  for(const [width,height] of [[1440,900],[390,844],[320,680]]){
    await page.setViewportSize({width,height})
    await page.goto(base)
    await page.reload()
    await page.evaluate(()=>document.fonts.ready)
    await welcome(width)
    await page.screenshot({path:'.playwright-cli/returning-'+width+'.png',animations:'disabled'})
    await at('#capture').fill('Unfinished Tamil note · எனது விண்ணப்பம்')
    await at('#myDesk').press('Enter')
    await at('#newTask').waitFor()
    check(!await art.isVisible()&&await headingCount()===1,'My tasks lost its focused layout')
    check((await at('#saved-0').innerText()).includes('internship')&&(await at('#saved-1').innerText()).includes('travel receipt'),'Missing task')
    check(await at('#resume').evaluate(n=>n.getBoundingClientRect().bottom<=innerHeight),'Task controls out of reach')
    await page.goBack()
    await page.waitForFunction(()=>location.hash===''&&document.querySelector('#firstFlight').offsetWidth>0)
    await welcome(width)
    await page.goForward()
    await page.waitForFunction(()=>location.hash==='#experience'&&!document.querySelector('#firstFlight').offsetWidth)
    await at('.brand').press('Enter')
    await welcome(width)
    check((await at('#capture').inputValue()).endsWith('எனது விண்ணப்பம்'),'Navigation lost unfinished note')
    await at('#myDesk').click()
    await at('#newTask').click()
    check(await at('#capture').evaluate(n=>n===document.activeElement),'New task lost focus')
    check(await saved()===original,'Switching views altered saved data')
  }
  check(!faults.length,faults.join(', '))
  return 'PASS illustrated return, task count, keyboard, Back and Forward, preserved note and exact stored tasks at 1440, 390 and 320 px'
}
