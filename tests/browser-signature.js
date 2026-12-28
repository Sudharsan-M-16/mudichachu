// Public sample. Exercise the letter, mobile navigation, input and keyboard without provider traffic.
async page=>{
  const issues=[]
  page.on('pageerror',e=>issues.push(e.name))
  page.on('request',r=>{
    if(r.method()!=='GET'||['xhr','fetch'].includes(r.resourceType()))issues.push(r.method())
  })
  page.setDefaultTimeout(3400)
  await page.emulateMedia({reducedMotion:'reduce'})
  const at=s=>page.locator(s)
  const requireThat=(v,msg)=>{if(!v)throw Error(msg)}
  await page.reload()
  await at('#taskDesk:not([inert])').waitFor()
  requireThat(await at('#deskEntry [lang=ta],.brand [lang=ta]').count()>0,'No Tamil identity')
  await at('#firstFlight').evaluate(n=>n.decode())
  await page.evaluate(()=>document.fonts.ready)
  const fit=async(label)=>{
    const bad=await page.evaluate(()=>{
      const small=[]
      for(const el of document.querySelectorAll('.mast a,.mast button,.compose :is(button,a,summary),#letterReading :is(button,a,summary)')){
        const {width,height,x}=el.getBoundingClientRect()
        if(width&&height&&(height<43.9||width<43.9||x<-.5||x+width>innerWidth+.5))small.push(el.id||el.tagName)
      }
      if(document.documentElement.scrollWidth>innerWidth+1)small.push('overflow')
      return small
    })
    requireThat(!bad.length,label+' '+bad.join())
  }
  for(const width of [320,360,390,430,768,1024,1440,1871,2240]){
    await page.setViewportSize({width,height:width>430?830:720})
    await fit('Arrival '+width)
    const ok=await page.evaluate(()=>{
      const box=q=>document.querySelector(q).getBoundingClientRect()
      const art=box('#firstFlight')
      const overlap=q=>{
        const r=box(q)
        return Math.min(r.right,art.right)>Math.max(r.left,art.left)+1&&Math.min(r.bottom,art.bottom)>Math.max(r.top,art.top)+1
      }
      return !['.compose h1','#captureHint','.notepad'].some(overlap) && box('#taskDraft').bottom<=innerHeight
    })
    requireThat(ok,'Art crossed words or the primary action was below the fold at '+width)
    await at('#voiceNote summary').click()
    await at('#deviceLanguage').waitFor()
    await fit('Voice '+width)
    await at('#voiceNote summary').press('Escape')
    await at('#deviceLanguage').waitFor({state:'hidden'})
    await at('#menu').click()
    await fit('Menu '+width)
    await page.keyboard.press('Escape')
    requireThat(await at('#menu').evaluate(n=>n===document.activeElement),'Menu return')
  }
  await page.setViewportSize({width:320,height:640})
  const source=at('#letterReading [lang=en]')
  await at('#letterReading summary').press('Enter')
  const translation=at('#letterReading p[lang=ta]')
  await translation.waitFor()
  requireThat((await translation.innerText()).includes('அடையாள அட்டை'),'No Tamil ID instruction')
  requireThat(await source.isVisible()&&(await source.innerText()).includes('student ID'),'English source was lost')
  await fit('Tamil')
  requireThat(await page.evaluate(()=>!localStorage.getItem('mudichachu:demo:tasks:v2')),'Reading created a task')
  await at('#capture').fill('I need a bonafide for my internship.')
  await at('#paste').click()
  requireThat(await at('#siteNoticeText').evaluate(n=>n===document.activeElement),'Missing notice focus')
  await at('#myDesk').click()
  requireThat((await at('#capture').inputValue()).endsWith('internship.'),'Navigation lost the note')
  await at('#taskDraft').press('Enter')
  await at('.mc-compose').waitFor()
  requireThat(!await at('#firstFlight').isVisible()&&!await at('#letterReading').isVisible(),'Introduction repeated on returning desk')
  await at('.mc-compose').getByRole('button',{name:'Back'}).click()
  requireThat(await at('#saved-0 .mc-focus .mc-owner').isVisible(),'One task needs one inline next action')
  requireThat(await at('.mc-focus:visible').count()===1&&!await at('.mc-focus b').count(),'Duplicate note above its own task')
  await at('#newTask').click()
  requireThat(await at('#capture').evaluate(n=>document.activeElement===n),'New task lost focus')
  await at('#capture').fill('Ask about a travel receipt.')
  await at('#taskAdd').click()
  await at('#saved-1').waitFor()
  requireThat(await at('.mc-focus:visible').count()===1&&await at('.mc-focus b').isVisible(),'Multiple tasks need a single recommendation')
  requireThat(!issues.length,'Unexpected traffic or browser error '+issues.join())
  return 'PASS 9 widths, capture, touch targets, keyboard, original with Tamil, notice and draft'
}
