// Run on a built copy, before interacting. CDP timings are laboratory observations.
async page=>{
  const errors=[],samples=[]
  for(const width of [1440,390,390,390]){
    const mobile=width===390
    const context=await page.context().browser().newContext({viewport:{width,height:mobile?844:960},isMobile:mobile,deviceScaleFactor:mobile?2:1})
    try{
      const tab=await context.newPage()
      const cdp=await context.newCDPSession(tab)
      await cdp.send('Network.enable')
      await cdp.send('Network.setCacheDisabled',{cacheDisabled:true})
      if(mobile){
        await cdp.send('Emulation.setCPUThrottlingRate',{rate:4})
        await cdp.send('Network.emulateNetworkConditions',{offline:false,latency:150,downloadThroughput:200000,uploadThroughput:93750})
      }
      tab.on('response',r=>{if(r.status()>=400)errors.push('HTTP '+r.status())})
      tab.on('request',r=>{
        if(['fetch','xhr'].includes(r.resourceType()) || new URL(r.url()).origin!==new URL(page.url()).origin)errors.push('Unexpected request')
      })
      tab.on('pageerror',e=>errors.push(e.name))
      await tab.addInitScript(()=>{
        let start=0,last=0,sum=0
        window.metrics={cls:0,lcp:null}
        new PerformanceObserver(list=>{
          for(const e of list.getEntries())if(!e.hadRecentInput){
            if(e.startTime-last>1000||e.startTime-start>5000){start=e.startTime;sum=0}
            last=e.startTime;sum+=e.value
            window.metrics.cls=Math.max(window.metrics.cls,sum)
          }
        }).observe({type:'layout-shift',buffered:true})
        new PerformanceObserver(list=>{
          const e=list.getEntries().at(-1)
          window.metrics.lcp=e.startTime
          window.metrics.element=e.element?.tagName
        }).observe({type:'largest-contentful-paint',buffered:true})
      })
      await tab.goto(page.url(),{waitUntil:'load',timeout:15500})
      await tab.evaluate(()=>document.fonts.ready)
      await tab.waitForTimeout(1800)
      const result=await tab.evaluate(()=>({
        width:innerWidth,...window.metrics,ready:Math.round(performance.getEntriesByType('navigation')[0].loadEventEnd),
        bytes:Math.round([...performance.getEntriesByType('navigation'),...performance.getEntriesByType('resource')].reduce((s,r)=>s+r.transferSize,0)),
      }))
      if(!result.lcp||result.width!==width)throw Error('Incomplete performance observation')
      samples.push(result)
    }finally{await context.close()}
  }
  if(errors.length)throw Error(errors.join(' '))
  return samples
}
