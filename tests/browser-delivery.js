// Only loopback requests. Observe the composed URLs without launching any app.
async page=>{
  const base=new URL(page.url())
  if(base.hostname!=='127.0.0.1')throw Error('Use the local fixture')
  const errors=[], external=[]
  const code=await page.evaluate(async()=>await (await fetch('/app.js')).text())
  if(!code.includes('location.assign('))throw Error('mail transport changed')
  const devices=[
    {viewport:{width:1440,height:900}},
    ...[390,320].map(width=>({viewport:{width,height:780},hasTouch:true,isMobile:true,
      userAgent:'Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Mobile Safari/537.36'}))
  ]
  for(const options of devices){
    const ctx=await page.context().browser().newContext({...options,serviceWorkers:'block'})
    try{
      const p=await ctx.newPage()
      p.on('pageerror',()=>errors.push('page'))
      p.setDefaultTimeout(4500)
      const el=id=>p.locator('#'+id)
      const hit=id=>options.hasTouch?el(id).tap():el(id).click()
      let outgoing=0
      await ctx.route('**/*',async r=>{
        if(new URL(r.request().url()).origin!==base.origin){
          external.push('outside');return r.abort()
        }
        if(r.request().method()==='POST'&&/case\+demo|12025550179/.test(r.request().postData()||''))outgoing++
        // Replace only the final custom-protocol dispatch, never call an installed mail client.
        if(r.request().url()===base.origin+'/app.js'){
          return r.fulfill({contentType:'application/javascript',body:code.replaceAll('location.assign(','window.__mail(')})
        }
        return r.continue()
      })
      await ctx.addInitScript(()=>{
        window.links=[]
        window.__mail=url=>window.links.push(url)
        window.open=()=>({opener:null,location:{replace:url=>window.links.push(url)},close(){}})
      })
      await p.goto(base.origin)
      await hit('extract');await hit('confirm')
      await hit('edit')
      const subject='சான்றிதழ் & आवेदन + #A?'
      const text='Hi + வணக்கம், नमस्ते!\n\nPlease check A&B = 50%? #office 📄'
      await el('subject').fill(subject)
      await el('body').fill((await el('body').inputValue())+'\n\n'+text)
      await hit('save');await hit('reviewed')
      if(await el('ack').isVisible())await hit('ack')
      await hit('approve')
      await el('copy').waitFor()
      const email='case+demo@example.org'
      if(!await el('emailTo').count())throw Error('No recipient field for approved email')
      await el('emailTo').fill(email)
      await el('phoneTo').fill('+1 202 555 0179')
      for(const [i,id] of ['gmail','mail','whatsapp'].entries()){
        await hit(id)
        await p.waitForFunction(n=>window.links.length===n,i+1)
      }
      const {links,state,overflow}=await p.evaluate(async()=>({
        links:window.links,state:await (await fetch('/api/state')).json(),
        overflow:document.documentElement.scrollWidth>innerWidth+1
      }))
      const [gmail,mail,chat]=links.map(s=>new URL(s))
      if(overflow || !state.body.endsWith(text) || state.subject!==subject)throw Error('altered text or overflow')
      if(gmail.origin!=='https://mail.google.com'||gmail.searchParams.get('to')!==email||
         gmail.searchParams.get('su')!==subject||gmail.searchParams.get('body')!==state.body)throw Error('Gmail')
      if(mail.protocol!=='mailto:'||decodeURIComponent(mail.pathname)!==email||
         mail.searchParams.get('subject')!==subject||mail.searchParams.get('body')!==state.body.replaceAll('\n','\r\n'))throw Error('Mail')
      if(chat.origin!=='https://wa.me'||chat.pathname!=='/12025550179'||
         chat.searchParams.get('text')!=='Subject: '+subject+'\n\n'+state.body)throw Error('WhatsApp')
      if(outgoing||JSON.stringify(state).includes(email))throw Error('recipient sent to server')
      if(options.viewport.width===1440){
        await p.evaluate(()=>{window.savedOpen=window.open;window.open=()=>null})
        await hit('whatsapp')
        if(!(await el('delivery').textContent()).includes('blocked'))throw Error('no popup recovery')
        await p.evaluate(()=>{window.open=window.savedOpen})
        // Change the address while the server re-checks the draft.
        await p.route('**/api/copy',async r=>{
          await p.evaluate(()=>{document.querySelector('#emailTo').value='changed@example.org'})
          await r.continue()
        },{times:1})
        await hit('gmail')
        await p.getByText('The draft or recipient changed.',{exact:false}).waitFor()
        if(await p.evaluate(()=>window.links.length)!==3)throw Error('recipient changed during validation')
      }
      await el('emailTo').fill('a@b.net?bcc=c@d.net')
      await hit('gmail')
      if(await el('emailTo').getAttribute('aria-invalid')!=='true')throw Error('bad address')
      await el('phoneTo').fill('+91abc')
      if(!await el('emailTo').evaluate(n=>n.nextElementSibling.textContent.includes('one email')&&
          n.getAttribute('aria-describedby').includes(n.nextElementSibling.id)))throw Error('missing inline email warning')
      await hit('whatsapp')
      if(await el('phoneTo').getAttribute('aria-invalid')!=='true')throw Error('bad phone')
      if(!await el('phoneTo').evaluate(n=>n.nextElementSibling.textContent.includes('country code')&&
          document.activeElement===n))throw Error('missing inline phone warning')
      await el('phoneTo').fill('')
      if(await el('phoneTo').evaluate(n=>n.nextElementSibling.textContent||n.hasAttribute('aria-invalid')))throw Error('warning did not clear')
      await hit('edit')
      await el('editor').waitFor()
      if(await el('finish').isVisible()||await el('emailTo').inputValue()||await el('phoneTo').inputValue())throw Error('stale destination')
      await p.evaluate(()=>document.querySelector('#gmail').click())
      if(await p.evaluate(()=>window.links.length)!==3)throw Error('draft opened after edit')
      await hit('save')
      await el('reviewed').waitFor()
      if(await el('reviewed').isChecked()||await el('finish').isVisible())throw Error('approval not cleared')
      if(options.viewport.width===390){
        await hit('reviewed')
        if(await el('ack').isVisible())await hit('ack')
        await hit('approve')
        await el('copy').waitFor()
        const edited=await p.evaluate(async()=>{
          const state=await(await fetch('/api/state')).json()
          return (await fetch('/api/edit',{method:'POST',headers:{'Content-Type':'application/json','X-Nonce':state.nonce},
            body:JSON.stringify({revision:state.revision,subject:state.subject,body:state.body+' Thanks.'})})).status
        })
        if(edited!==200)throw Error('other-tab edit failed')
        const stale=p.waitForResponse(r=>r.url().endsWith('/api/copy'))
        await hit('whatsapp')
        if((await stale).status()!==409)throw Error('old digest accepted')
        await p.waitForSelector('#desk[aria-busy=false]')
        if(await p.evaluate(()=>window.links.length)!==3)throw Error('stale share')
        if(await el('finish').isVisible()||await el('fallback').isVisible())throw Error('stale approval still offered')
      }
    }finally{await ctx.close()}
  }
  if(errors.length||external.length)throw Error('Page errors or unexpected external requests')
  return 'PASS three channels, desktop and two Android touch viewports, no external dispatch'
}
