async page=>{
  await page.reload()
  await page.getByText('Offline',{exact:true}).waitFor({timeout:3000})
  // Reveal the recorder in isolation. Use silence, never a speech sample.
  await page.evaluate(()=>{
    const panel=document.getElementById('audio')
    panel.hidden=false
    panel.open=true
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
  await page.locator('#discard').click()
  if(await page.locator('#preview').getAttribute('src'))throw Error('Preview retained')
  return 'silent WAV preview loaded and revoked'
}
