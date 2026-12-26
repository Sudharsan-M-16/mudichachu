// Playwright CLI on an offline loopback server only. STT transport + device voice are test doubles.
async page=>{
  if(!page.url().startsWith('http://127.0.0.1:'))throw Error('Requires isolated offline app')
  page.setDefaultTimeout(4000)
  await page.setViewportSize({width:360,height:800})
  const faults=[],shares=[]
  page.on('pageerror',e=>faults.push(e.name))
  page.on('request',r=>{
    if(r.url().startsWith('https:')||(r.method()!=='GET'&&!r.url().endsWith('/api/desk/voice')))faults.push('unexpected traffic')
  })
  await page.route('**/api/desk/voice',async route=>{
    const req=route.request()
    const form=req.postData()||''
    if(form.includes('dictate')){
      shares.push(['staff','engine','en-IN','attempt','consent','yes','capture.wav'].every(x=>form.includes(x)))
      const transcript='please bring form B we will respond by 16 March'
      const candidate=shares.length===3?'Please bring form B.\nWe will respond by 16 March.':''
      await route.fulfill({json:{engine:'Dictate',transcript,candidate}})
      return
    }
    shares.push(['purpose','reply','attempt','version','target','hi-IN','consent','yes','capture.wav'].every(part=>form.includes(part))&&!form.includes('personal-file'))
    // Simulate one rejected clip followed by a deliberate new action. No network.
    const body=shares.length===1?{}:{transcript:'रसीद लाएँ।'}
    await route.fulfill({status:shares.length===1?422:200,json:body})
  })
  await page.evaluate(async()=>{
    const {addNote}=await import('/thread-voice.js')
    const {readOnDevice}=await import('/core/spoken.mjs')
    window.testVoice=[]
    const voices=[{localService:false,lang:'hi-IN'}]
    Object.defineProperty(window,'speechSynthesis',{value:{
      cancel:()=>window.testVoice.push('cancel'),
      getVoices:()=>voices,
      speak:u=>window.testVoice.push(u.voice.localService?'local':'remote')
    }})
    window.SpeechSynthesisUtterance=class{constructor(text){this.text=text}}
    window.localVoice=()=>voices.push({localService:true,lang:'hi-IN'})
    const field=document.createElement('textarea')
    field.maxLength=100
    field.id='test-note'
    field.value='Keep this line.'
    const parent=document.body.appendChild(document.createElement('section'))
    parent.id='note-fixture'
    parent.append(field)
    addNote(parent,field,{purpose:'reply',target:0,version:1},{mode:'live',nonce:'test-only'},'Test note consent')
    addNote(parent,field,{purpose:'staff',target:'fixture',version:2},{mode:'live',dictate:true,nonce:'test-only'},'Staff voice')
    addNote(parent,field,{purpose:'staff',target:'fixture',version:2},{mode:'live',nonce:'test-only'},'No dictation allowance')
    readOnDevice(parent,'रसीद लाएँ।','hi','Test speech')
  })
  const hit=name=>page.getByRole('button',{name,exact:true}).click()
  const form=page.locator('#note-fixture')
  await hit('Test speech')
  await form.getByText('No matching local voice.',{exact:false}).waitFor()
  if((await page.evaluate(()=>window.testVoice)).length)throw Error('Used default remote voice')
  await page.evaluate(()=>window.localVoice())
  await hit('Test speech')
  await hit('Stop reading')
  if((await page.evaluate(()=>window.testVoice.join(',')))!=='local,cancel')throw Error('Wrong device voice')
  await hit('Test note consent')
  const dialog=page.locator('dialog.thread-voice')
  const file=dialog.locator('input[type=file]')
  const upload=async seconds=>file.evaluate((e,s)=>{
    const sampleRate=16000,bytes=s*2*sampleRate
    const d=new DataView(new ArrayBuffer(bytes+44))
    const t=(i,s)=>[...s].forEach((c,n)=>d.setUint8(i+n,c.charCodeAt(0)))
    t(0,'RIFF')
    t(8,'WAVEfmt ')
    t(36,'data')
    for(const [i,v] of [[4,bytes+36],[16,16],[24,sampleRate],[28,2*sampleRate],[40,bytes]])d.setUint32(i,v,true)
    for(const [i,v] of [[20,1],[22,1],[32,2],[34,16]])d.setUint16(i,v,true)
    const transfer=new DataTransfer()
    transfer.items.add(new File([d.buffer],'personal-file.wav',{type:'audio/wav'}))
    e.files=transfer.files
    e.dispatchEvent(new Event('change',{bubbles:true}))
  },seconds)
  const consent=dialog.getByRole('checkbox')
  const send=dialog.getByRole('button',{name:'Share this clip with Saaras'})
  await upload(21)
  await dialog.getByText('Could not read the entire clip',{exact:false}).waitFor()
  if(await send.isVisible()||shares.length)throw Error('Long clip usable')
  await upload(1)
  await send.waitFor()
  if(await send.isEnabled())throw Error('Missing consent')
  await consent.click()
  await dialog.locator('select').selectOption('hi-IN')
  if(await send.isEnabled()||await consent.isChecked())throw Error('Consent survived language change')
  await consent.click()
  await send.click()
  await dialog.getByText('Transcription stopped.',{exact:false}).waitFor()
  if(shares.length!==1||await send.isEnabled())throw Error('Retry')
  await consent.click()
  await send.click()
  await dialog.getByText('Saaras transcript',{exact:false}).waitFor()
  if(await page.locator('#test-note').inputValue()!=='Keep this line.')throw Error('Applied without review')
  await dialog.locator('textarea').fill('मूल रसीद लाएँ।')
  await hit('Use reviewed text')
  if(await page.locator('#test-note').inputValue()!=='Keep this line.\nमूल रसीद लाएँ।')throw Error('Edited transcript lost')
  if(shares.join(',')!=='true,true'||faults.length)throw Error('Invalid form, script error or network')
  await hit('No dictation allowance')
  if(await dialog.getByLabel('Transcription service').count())throw Error('Unavailable service shown')
  await hit('Close')
  await hit('Staff voice')
  await upload(1)
  await send.waitFor()
  await consent.click()
  await dialog.getByLabel('Transcription service').selectOption('dictate')
  const dictate=dialog.getByRole('button',{name:'Share this clip with Dictate'})
  if(await dictate.isEnabled()||await consent.isChecked())throw Error('Consent survived service change')
  await dialog.getByLabel('Spoken language').selectOption('en-IN')
  await consent.click()
  await dictate.click()
  const candidate=dialog.getByRole('button',{name:'Use formatted wording'})
  await candidate.waitFor()
  if(!((await dialog.locator('textarea').inputValue()).startsWith('please bring')))throw Error('Applied formatted text automatically')
  for(const width of [320,390,1280]){
    await page.setViewportSize({width,height:880})
    await candidate.scrollIntoViewIfNeeded()
    if(await dialog.evaluate(e=>e.scrollWidth>e.clientWidth+1))throw Error('Dialog overflow')
    await page.screenshot({path:'.playwright-cli/voice-review-'+width+'.png'})
  }
  await candidate.click()
  if(!((await dialog.locator('textarea').inputValue()).startsWith('Please bring form B.')))throw Error('No text to review')
  await dialog.locator('textarea').fill('Edited by staff.')
  if(await candidate.isEnabled())throw Error('Can overwrite a manual correction')
  await upload(1)
  await dictate.waitFor()
  if(await candidate.isVisible()||(await dialog.locator('textarea').inputValue())!=='Edited by staff.')throw Error('Old comparison or edit lost')
  await consent.click()
  await page.evaluate(()=>{window.confirm=q=>{window.replacement=q;return true}})
  await dictate.click()
  await dialog.getByText('Formatting withheld',{exact:false}).waitFor()
  if(!(await page.evaluate(()=>window.replacement?.startsWith('Replace the words'))))throw Error('Overwrote edit without asking')
  if(await candidate.isVisible())throw Error('Degraded formatting shown')
  await dialog.locator('textarea').fill('Please bring form C.')
  await hit('Use reviewed text')
  if(!(await page.locator('#test-note').inputValue()).endsWith('Please bring form C.'))throw Error('Staff correction lost')
  if(shares.join(',')!=='true,true,true,true'||faults.length)throw Error('Invalid service, traffic or consent')
  return 'PASS private preview, long file rejected, consent invalidation, mocked failure without retry, on-device only speech, staff service choice, review, hidden unsafe formatting and manual correction'
}
