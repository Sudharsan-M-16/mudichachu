// Real public interface. Fictional date, local sample bulletin, no hosted service.
async page=>{
  page.setDefaultTimeout(5000)
  const errors=[]
  page.on('pageerror',e=>errors.push(e.name))
  page.on('request',r=>{if(['fetch','xhr'].includes(r.resourceType())||r.method()!=='GET')errors.push('transport')})
  await page.clock.setFixedTime(new Date('2032-04-10T11:15:00+05:30'))
  await page.addInitScript(()=>{
    const speech=window.bulletinTest={spoken:[],stops:0}
    window.SpeechSynthesisUtterance=class{constructor(text){this.text=text}}
    const synth={
      getVoices:()=>[{localService:false,lang:'en-IN'},{localService:true,lang:'en-IN'}],
      speak:u=>speech.spoken.push([u.text,u.voice.localService]),cancel:()=>speech.stops++
    }
    Object.defineProperty(window,'speechSynthesis',{value:synth,configurable:true})
  })
  const button=(name,scope=page)=>scope.getByRole('button',{name,exact:true})
  const hit=async(name,scope)=>button(name,scope).click()
  const dialog=page.getByRole('dialog')
  const card=page.locator('#saved-0')
  const check=async(tag,width)=>{
    if(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1||
        [...document.querySelectorAll('dialog[open],.change-alert')].some(n=>n.scrollWidth>n.clientWidth+1)))throw Error('overflow '+tag)
    await page.screenshot({path:'.playwright-cli/update-'+tag+'-'+width+'.png',animations:'disabled'})
  }
  for(const width of [1440,390,320]){
    await page.setViewportSize({width,height:830})
    await page.evaluate(()=>localStorage.removeItem('mudichachu:demo:tasks:v2'))
    await page.reload()
    await page.locator('#pickupLink').click()
    await page.locator('#pickupTry').click()
    await hit('Confirm and save')
    await hit('Check an office video',card)
    await hit('Play sample bulletin',dialog)
    // Both windows must stay readable, including at the smaller phone type size.
    const contrast=await dialog.locator('.bulletin-frame').evaluate(frame=>{
      function luminance(color){
        const [r,g,b]=color.match(/[\d.]+/g).slice(0,3).map(value=>{
          const v=Number(value)/255
          return v<=.04045?v/12.92:((v+.055)/1.055)**2.4
        })
        return .2126*r+.7152*g+.0722*b
      }
      const bg=luminance(getComputedStyle(frame).backgroundColor)
      return Array.from(frame.querySelectorAll('.counter-diff b'),node=>{
        const fg=luminance(getComputedStyle(node).color)
        return (Math.max(fg,bg)+.05)/(Math.min(fg,bg)+.05)
      })
    })
    if(contrast.length!==2||contrast.some(v=>!(v>=4.5)))throw Error('bulletin contrast '+contrast)
    const reviewed=dialog.getByLabel('I checked the full English transcript',{exact:false})
    await reviewed.check()
    const field=dialog.getByLabel('English transcript',{exact:true})
    const sample=await field.inputValue()
    const words=width===390?sample.replace('3','three').replace('5','five'):sample
    const compare=button('Compare with my checklist',dialog)
    const bounds=await dialog.boundingBox(), action=await compare.boundingBox()
    if(action.y+action.height>bounds.y+bounds.height)throw Error('primary action below fold at '+width)
    if(await page.evaluate(()=>bulletinTest.spoken.length))throw Error('automatic speech')
    await hit('Hear sample',dialog)
    const audio=await page.evaluate(()=>bulletinTest.spoken)
    if(audio.length!==1||audio[0][0]!==sample||!audio[0][1])throw Error('device speech')

    await field.fill(words+' Only for staff.')
    if(await reviewed.isChecked())throw Error('review survived edit')
    if(!await page.evaluate(()=>bulletinTest.stops))throw Error('speech persisted across edit')
    await hit('Replay bulletin',dialog)
    if(await field.inputValue()!==words+' Only for staff.')throw Error('replayed over an edit')
    if(width===390){
      await dialog.getByText('Use a clip on this device',{exact:true}).click()
      await reviewed.check()
      await dialog.locator('input[type=file]').first().evaluate(input=>{
        const data=new DataTransfer()
        data.items.add(new File(['bad'],'broken.mp4',{type:'video/mp4'}))
        input.files=data.files
        input.dispatchEvent(new Event('change',{bubbles:true}))
      })
      await dialog.getByText(/Choose a WAV or MP4 under 2 MB/).waitFor()
      if(await field.inputValue()!==words+' Only for staff.'||await reviewed.isChecked()||!await compare.isDisabled())throw Error('lost draft or approval retained')
      await dialog.getByText('Use a clip on this device',{exact:true}).click()
    }
    await field.fill(words)
    await reviewed.check()
    await check('sample',width)
    await hit('Compare with my checklist')
    const alert=card.locator('.change-alert')
    await alert.getByText('Window 5',{exact:true}).waitFor()
    const next=card.locator('.mc-next')
    if(await next.getByRole('button').first().innerText()!=='Compare update')
      throw Error('The first action bypassed a new office instruction')
    for(const name of ['Compare update','Ask my desk','Check pickup']){
      if(await next.getByRole('button',{name,exact:true}).count()!==1)throw Error('Missing or duplicated hold action '+name)
    }
    const holdButtons=next.getByRole('button')
    const sizes=await holdButtons.evaluateAll(nodes=>nodes.map(n=>{
      const {width,height}=n.getBoundingClientRect()
      return {width,height,overflow:n.scrollWidth>n.clientWidth+1}
    }))
    if(sizes.some(s=>s.height<44||s.width<44||s.overflow))throw Error('Change action is small or clipped')
    if(!await next.getByText(/on hold/i).isVisible()||await card.locator('.mc-trip').count())
      throw Error('A separate preparation prompt competes with the change')
    if(await alert.locator('.counter-diff').count()!==1)throw Error('Missing window evidence')
    await alert.evaluate(e=>e.scrollIntoView({block:'center'}))
    await check('difference',width)
    await hit('Check pickup')
    await dialog.getByText('Not ready · check the update',{exact:true}).waitFor()
    if(await button('Save pickup check').count()||await dialog.locator('.bag-ticket').count())throw Error('stale visit')
    await hit('Close',dialog)
    await page.reload()
    await hit('Compare update',card)
    await dialog.getByText('Window 3',{exact:true}).waitFor()
    await dialog.getByText('Window 5',{exact:true}).waitFor()
    if(!await button('Use Window 5').isDisabled())throw Error('unreviewed move')
    await dialog.getByLabel('I confirmed',{exact:false}).check()
    await check('review',width)
    await hit('Use Window 5')
    await card.locator('label.mc-step').filter({hasText:'at Window 5'}).waitFor()
    await hit('Check pickup')
    await dialog.locator('.bag-ticket').getByText('Window 5').waitFor()
    await dialog.getByLabel('Who are you collecting for?').selectOption('self')
    await dialog.getByLabel('original student ID').check()
    await dialog.getByLabel('I checked the source',{exact:false}).check()
    await hit('Save pickup check')
    await dialog.getByText('Ready for pickup').waitFor()
    await check('ready',width)
    await hit('Close',dialog)
    await card.getByText('Pickup updates (1)',{exact:true}).click()
    await card.getByText(words,{exact:true}).first().waitFor()
    if(await card.locator('.mc-step input:checked').count())throw Error('automatic completion')
  }
  if(errors.length)throw Error('Unexpected errors or network '+errors)
  return 'PASS sample playback with installed voice double, English number words, replay preserves edits, 3 → 5, reload, hold, explicit review, packing and original history at three sizes'
}
