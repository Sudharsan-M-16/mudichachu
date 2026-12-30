// The app prepares a draft. Never send a message or open an external app in this test.
async page=>{
  const key='mudichachu:demo:tasks:v2'
  const button=name=>page.getByRole('button',{name,exact:true})
  const press=name=>button(name).click()
  const panel=page.locator('#saved-0 .mc-share')
  const recipient=panel.locator('input')
  const channel=panel.locator('select')
  const saved=()=>page.evaluate(key=>localStorage.getItem(key),key)
  const subject='சான்றிதழ் & प्रमाणपत्र + #3'
  const body='வணக்கம்,\n\nक्या मुझे पहचान पत्र लाना होगा?\nThank you & regards.'
  const copy='Subject: '+subject+'\n\n'+body
  const email='desk+demo@example.invalid'
  const handoffs=()=>page.evaluate(()=>window.testHandoffs)
  let intercepted=false
  await page.route('**/core/public-share.mjs',async route=>{
    const response=await route.fetch()
    const src=await response.text()
    const body=src.replace('location.assign(url)','window.testHandoffs.push([url])')
    intercepted=src!==body
    await route.fulfill({response,body})
  })
  await page.addInitScript(()=>{
    window.testHandoffs=[]
    window.open=(...args)=>{window.testHandoffs.push(args);return null}
    Object.defineProperty(navigator,'clipboard',{value:{writeText:async s=>{window.copied=s}}})
  })
  await page.emulateMedia({reducedMotion:'reduce'})
  for(const width of [1440,390,320]){
    await page.setViewportSize({width,height:844})
    await page.evaluate(key=>localStorage.removeItem(key),key)
    await page.reload()
    await page.locator('#capture').fill('Private reminder about a certificate')
    await page.locator('#taskAdd').click()
    await press('Write first request')
    const editor=page.locator('#saved-0 .mc-compose')
    await editor.getByLabel('Subject',{exact:true}).fill(subject)
    await editor.getByLabel('Message',{exact:true}).fill(body)
    await press('Review message')
    await button('Approve message').waitFor()
    if(await panel.count())throw Error('Share available before approval')
    await press('Approve message')
    const toggle=panel.locator('summary')
    await toggle.focus()
    await page.keyboard.press('Enter')
    await recipient.waitFor()
    const untouched=await saved()
    if(await panel.locator('blockquote').textContent()!==copy||(await handoffs()).length)throw Error('Preview or consent')
    await recipient.fill('desk@example.invalid?bcc=x')
    await press('Open in Gmail')
    if(await recipient.getAttribute('aria-invalid')!=='true'||(await handoffs()).length)throw Error('Address validation')
    await recipient.fill(email)
    await press('Open in Gmail')
    await channel.selectOption('mail')
    if(!intercepted||await recipient.inputValue())throw Error('Mail intercept missing or contact carried over')
    await recipient.fill(email)
    await press('Open in Mail app')
    await channel.selectOption('whatsapp')
    if(await recipient.inputValue())throw Error('Recipient survived channel change')
    await recipient.fill('+1 202 555 0100')
    await press('Open in WhatsApp')
    await press('Copy text')
    if(await page.evaluate(()=>window.copied)!==copy)throw Error('Copy differs')
    const links=await handoffs()
    if(links.length!==3||[0,2].some(i=>links[i][1]!=='_blank'||links[i][2]!=='noopener,noreferrer'))throw Error('Launch boundaries')
    const [g,m,w]=links.map(([url])=>new URL(url))
    if(g.origin!=='https://mail.google.com'||g.searchParams.get('to')!==email||
      g.searchParams.get('su')!==subject||g.searchParams.get('body')!==body)throw Error('Gmail')
    if(m.protocol!=='mailto:'||decodeURIComponent(m.pathname)!==email||
      m.searchParams.get('subject')!==subject||m.searchParams.get('body')!==body.replaceAll('\n','\r\n'))throw Error('Mail app')
    if(w.origin!=='https://wa.me'||w.pathname!=='/12025550100'||w.searchParams.get('text')!==copy)throw Error('WhatsApp')
    if(await saved()!==untouched)throw Error('Recipient persisted or task changed')
    if(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1))throw Error('Overflow '+width)
    await panel.screenshot({path:'.playwright-cli/share-'+width+'.png',animations:'disabled'})
    if(width===390){
      // A different tab has reopened the approval. The old panel must fail closed.
      await page.evaluate(key=>{
        const old=JSON.parse(localStorage.getItem(key))
        delete old.items[0].digest
        old.version++
        localStorage.setItem(key,JSON.stringify(old))
      },key)
      await press('Open in WhatsApp')
      await panel.getByRole('alert').waitFor()
      if((await handoffs()).length!==3||await panel.locator('button').count())throw Error('Stale launch')
    }else{
      await press('Edit approved message')
      await editor.locator('textarea').waitFor()
      if(await panel.count())throw Error('Launch survived edit')
    }
  }
  return 'PASS Three local draft formats at three widths, private-note and contact isolation, click-only paths, stale and edited drafts blocked'
}
