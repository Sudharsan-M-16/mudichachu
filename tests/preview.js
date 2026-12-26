async page=>{
  // Run only against tests/voice_app.py. Its transport cannot reach Sarvam.
  const posts=[]
  page.on('request',req=>{if(req.method()==='POST')posts.push(req.url())})
  await page.reload()
  await page.getByText('Live',{exact:true}).waitFor({timeout:3000})
  await page.locator('#summary').click({timeout:3000})
  await page.locator('#file').waitFor({timeout:3000})
  // Use silence, never a speech sample.
  await page.evaluate(()=>{
    const bytes=new Uint8Array(3244)
    const header=atob('UklGRqQMAABXQVZFZm10IBAAAAABAAEAgD4AAAB9AAACABAAZGF0YYAMAAA=')
    bytes.set(Array.from(header,c=>c.charCodeAt(0)))
    const data=new DataTransfer()
    data.items.add(new File([bytes],'silence.wav',{type:'audio/wav'}))
    const input=document.getElementById('file')
    input.files=data.files
    input.dispatchEvent(new Event('change'))
  })
  await page.waitForFunction(()=>document.getElementById('preview').readyState>0,null,{timeout:2500})
  const url=await page.locator('#preview').getAttribute('src')
  if(!url?.startsWith('blob:')||!await page.locator('#sendAudio').isVisible())throw Error('Missing local preview')
  await page.locator('#discard').click()
  if(await page.locator('#preview').getAttribute('src')||await page.locator('#sendAudio').isVisible()||posts.length)throw Error('Preview retained or shared')
  return 'PASS silent WAV preview loaded and discarded with zero uploads'
}
