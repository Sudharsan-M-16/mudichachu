// Time to actual visible wording on a cold visit with a pasted fictional note.
async page=>{
  const result=[]
  for(let trial=0;trial<3;trial++){
    const context=await page.context().browser().newContext({
      viewport:{width:390,height:844},isMobile:true,deviceScaleFactor:2})
    try{
      const tab=await context.newPage()
      const cdp=await context.newCDPSession(tab)
      await cdp.send('Network.enable')
      await cdp.send('Network.setCacheDisabled',{cacheDisabled:true})
      await cdp.send('Emulation.setCPUThrottlingRate',{rate:4})
      await cdp.send('Network.emulateNetworkConditions',{offline:false,latency:150,downloadThroughput:200000,uploadThroughput:93750})
      // Sample in the page so Playwright's action/navigation wait cannot
      // turn a pre-load measurement into a post-load one.
      await tab.addInitScript(()=>{
        const start=()=>{
          const field=document.querySelector('#capture')
          if(!field?.offsetWidth)return requestAnimationFrame(start)
          field.value='I asked for my bonafide last Friday. Internship closes tomorrow. Can my sister collect it?'
          field.dispatchEvent(new Event('input',{bubbles:true}))
          let route,wording
          const inspect=()=>{
            if(!route){
              const button=['earlyDraft','taskDraft'].map(id=>document.getElementById(id))
                .find(el=>el?.offsetWidth&&!el.disabled&&!el.closest('[inert]'))
              if(button){route=button.id;button.click()}
            }
            const content=document.querySelector('#quickDraft[open] blockquote,.mc-compose:not([hidden]) textarea')
            if(!wording&&content?.offsetWidth&&(content.value||content.textContent).includes('tomorrow')){
              wording=Math.round(performance.now())
            }
            if(wording&&document.querySelector('#taskDesk:not([aria-busy])')){
              window.draftTiming={route,wording,desk:Math.round(performance.now())}
            }else if(performance.now()<15000)requestAnimationFrame(inspect)
          }
          requestAnimationFrame(inspect)
        }
        requestAnimationFrame(start)
      })
      await tab.goto(page.url(),{waitUntil:'commit'})
      await tab.waitForFunction(()=>window.draftTiming,null,{timeout:16000})
      result.push(await tab.evaluate(()=>window.draftTiming))
    }finally{await context.close()}
  }
  return result
}
