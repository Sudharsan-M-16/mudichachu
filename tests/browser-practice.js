// Device speech is a local test double. This does not rate pronunciation or comprehension.
async page=>{
  const faults=[]
  page.setDefaultTimeout(4200)
  page.on('request',r=>{if(['fetch','xhr'].includes(r.resourceType())||r.method()!=='GET')faults.push('dispatch')})
  page.on('pageerror',()=>faults.push('exception'))
  await page.emulateMedia({reducedMotion:'reduce'})
  await page.evaluate(()=>{
    window.heard=[]
    window.stops=0
    Object.defineProperty(window,'speechSynthesis',{configurable:true,value:{
      getVoices:()=>[{lang:'ta-IN',localService:false},{lang:'ta-IN',localService:true},{lang:'hi-IN',localService:false}],
      speak:u=>window.heard.push([u.text,u.voice.localService,u.lang]),
      cancel:()=>window.stops++,
    }})
    window.SpeechSynthesisUtterance=class{constructor(text){this.text=text}}
    if(navigator.mediaDevices)navigator.mediaDevices.getUserMedia=()=>{throw Error('recording')}
  })
  const hit=name=>page.getByRole('button',{name,exact:true}).click()
  await page.locator('[data-sample="expense"]').click()
  for(const op of ['inspect','confirm','approve','track'])await page.locator('[data-op="'+op+'"]').click()
  await page.locator('#saved-0').getByText('Travel reimbursement status',{exact:true}).first().waitFor()
  const before=await page.evaluate(()=>localStorage.getItem('mudichachu:demo:tasks:v2'))
  if(!before||JSON.parse(before).items.length!==1)throw Error('expected a saved claim before practice')
  for(const width of [1280,390,320]){
    await page.setViewportSize({width,height:910})
    await hit('At the counter')
    const lang=page.getByLabel('Phrase language')
    await lang.selectOption('ta')
    const area=page.locator('.mc-practice')
    await area.locator('summary').press('Enter')
    await area.getByText(/How much did you claim/).waitFor()
    await hit('Listen to the question')
    await hit('Reveal a reply')
    await area.getByText('₹2,450',{exact:true}).waitFor()
    await hit('Listen to the reply')
    await hit('Try again')
    if(await area.getByText('₹2,450',{exact:true}).isVisible())throw Error('answer still shown')
    await hit('Next question')
    await hit('Reveal a reply')
    await area.getByText(/அசல் ஆவணம்/).waitFor()
    await area.evaluate(e=>e.scrollIntoView({block:'start'}))
    await page.screenshot({path:'.playwright-cli/practice-'+width+'.png',animations:'disabled'})
    if(await page.getByRole('dialog').evaluate(e=>e.scrollWidth>e.clientWidth+1))throw Error('overflow')
    await lang.selectOption('hi')
    await area.locator('summary').click()
    await hit('Listen to the question')
    await area.getByText(/No matching local voice/).waitFor()
    await hit('Next question')
    await hit('Next question')
    await hit('Reveal a reply')
    await area.getByText(/लिख सकते हैं/).waitFor()
    await lang.selectOption('te')
    if(await area.count())throw Error('stale language')
    await page.keyboard.press('Escape')
    await page.getByRole('dialog').waitFor({state:'hidden'})
  }
  const {log,stops,desk}=await page.evaluate(()=>({log:window.heard,stops:window.stops,desk:localStorage.getItem('mudichachu:demo:tasks:v2')}))
  if(faults.length)throw Error(faults.join(','))
  if(desk!==before)throw Error('saved claim changed')
  if(log.length!==6||stops!==6||log.some(([text,local,lang])=>!local||lang!=='ta-IN'||/[0-9₹]/.test(text)))
    throw Error('unexpected readback')
  return 'PASS three sizes, local Tamil test voice, remote Hindi voice refused, turn changes stop speech and preserve task'
}
