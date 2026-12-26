import {readOnDevice,cancelReading} from './core/spoken.mjs'
import {counterLanguage} from './core/visit.mjs'
import {el,actionButton} from './core/model.mjs'
import {renderNoticeAnalysis} from './core/desk-ui.mjs'

const $=id=>document.getElementById(id)
const languages={ta:'தமிழ் · Tamil',hi:'हिन्दी · Hindi',bn:'বাংলা · Bengali',gu:'ગુજરાતી · Gujarati',
  kn:'ಕನ್ನಡ · Kannada',ml:'മലയാളം · Malayalam',mr:'मराठी · Marathi',od:'ଓଡ଼ିଆ · Odia',pa:'ਪੰਜਾਬੀ · Punjabi',te:'తెలుగు · Telugu'}


export function translation(parent,source,runtime,context='text') {
  if(!runtime?.translations || !source?.trim())return
  const panel=el(parent,'details','',{className:'translate-panel'})
  el(panel,'summary','Read this '+context+' in another language')
  const form=el(panel,'div')
  const select=el(el(form,'label','Reading language'),'select')
  for(const [code,name] of Object.entries(languages))el(select,'option',name,{value:code})
  select.value=counterLanguage()==='or'?'od':counterLanguage()
  const privacy=el(form,'details')
  el(privacy,'summary','Keep names unchanged')
  const names=el(el(privacy,'label','Names to keep · one per line'),'textarea','',{rows:2,maxlength:323,autocomplete:'off',spellcheck:'false'})
  el(privacy,'small','Use up to four exact names from the English text. The server substitutes markers for these names in this translation only. It cannot undo earlier sharing.')
  el(form,'small','Mayura receives the remaining English text. This reading aid can miss conditions or change the meaning.')
  const button=actionButton(form,'Share with Mayura',async()=>{
    if(button.disabled)return
    button.disabled=select.disabled=names.disabled=true
    cancelReading()
    result.textContent='Translating…'
    try{
      const keep=names.value.split(/\r?\n/).map(v=>v.trim()).filter(Boolean)
      const data=await runtime.translate(source,select.value+'-IN',keep)
      if(!panel.isConnected)return
      result.replaceChildren()
      const language=select.value==='od'?'or':select.value
      const missed=data.review_words?.length
      const needsReview=missed||!['hi','ta'].includes(language)
      if(needsReview){
        const warning=el(result,'div','',{className:'word-review'})
        el(warning,'strong',missed?'Compare these words with the original':'Meaning needs review')
        if(missed)el(warning,'p',data.review_words.join(' · '))
        el(warning,'small',missed?'These details may be missing, added or in a different order. Use the original until you can check the meaning.':'There’s no vocabulary check for this language. Ask a fluent reader before acting.')
      }
      el(result,'b','Original instruction')
      el(result,'p',source,{className:'translation-source',lang:'en'})
      let target=result
      if(needsReview){
        target=el(result,'details')
        el(target,'summary','Inspect uncertain wording')
      }else el(result,'b','Suggested wording')
      el(target,'p',data.text,{lang:language})
      if(!needsReview&&!data.locked?.length)readOnDevice(target,data.text,language)
      if(data.locked?.length){
        el(target,'b','Read together with these original details')
        for(const value of data.locked)el(target,'p',value,{lang:'en'})
      }
      el(result,'small','Mayura · Reading aid only. No task or date changed.')
    }catch(error){result.textContent=error.message}
    finally{select.disabled=button.disabled=names.disabled=false}
  },'light')
  const result=el(panel,'div','',{role:'status'})
  if(source.length>1000){
    button.disabled=true
    result.textContent='This passage is over the 1,000-character limit. Review the original.'
    return
  }
  names.oninput=()=>{cancelReading();result.replaceChildren()}
  panel.addEventListener('toggle',()=>{if(!panel.open)cancelReading()})
  select.onchange=()=>{cancelReading();counterLanguage(select.value==='od'?'or':select.value);result.replaceChildren()}
}

function limitImage(bytes){
  const view = new DataView(bytes)
  let width=0,height=0
  if(bytes.byteLength>=24 && view.getUint32(0)===0x89504e47 && view.getUint32(4)===0x0d0a1a0a){
    width=view.getUint32(16)
    height=view.getUint32(20)
  }else if(bytes.byteLength>6 && view.getUint16(0)===0xffd8){
    for(let i=2;i+10<bytes.byteLength;){
      if(view.getUint8(i)!==0xff)break
      const marker=view.getUint8(i+1)
      if([0xc0,0xc1,0xc2].includes(marker)){
        height=view.getUint16(i+5)
        width=view.getUint16(i+7)
        break
      }
      const length=view.getUint16(i+2)
      if(length<2)break
      i+=length+2
    }
  }
  if(!width||!height||width*height>16000000)throw Error('Choose a PNG or JPEG up to 16 megapixels, or paste the notice text.')
}

async function renderPage(file){
  if(file.size>5_000_000)throw Error('Choose a file up to 5 MB.')
  limitImage(await file.arrayBuffer())
  const bitmap=await createImageBitmap(file)
  try{
    const canvas=document.createElement('canvas')
    const longest=Math.max(bitmap.width,bitmap.height)
    for(const size of [1600,1280,960,720]){
      const scale=Math.min(size/longest,1)
      canvas.width=Math.round(bitmap.width*scale)
      canvas.height=Math.round(bitmap.height*scale)
      const ctx=canvas.getContext('2d',{alpha:false})
      ctx.fillStyle='white'
      ctx.fillRect(0,0,canvas.width,canvas.height)
      ctx.drawImage(bitmap,0,0,canvas.width,canvas.height)
      const png=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'))
      if(png && png.size<=1_000_000)return {canvas,png}
    }
    throw Error('Crop to the relevant page or paste the notice text.')
  }finally{bitmap.close()}
}

export function noticeTools(runtime,desk,apply,onReview){
  const file=$('noticeDocFile')
  const button=$('analyzeNoticeBtn')
  const status=$('noticeLabStatus')
  const out=$('noticeLabOut')
  const text=$('noticeDocText')
  const consent=$('documentConsent')
  let prepared,sequence=0
  function clear(){
    sequence++
    prepared=null
    out.replaceChildren()
    $('pagePreview').replaceChildren()
    $('sharePage').hidden=true
    $('removePage').hidden=!file.files.length
    consent.checked=false
    status.textContent=''
    button.disabled=false
    button.textContent='Analyze notice'
  }
  text.oninput=()=>{file.value='';clear()}
  file.onchange=async()=>{
    clear()
    const choice=file.files?.[0],version=sequence
    if(!choice||/\.txt$/i.test(choice.name))return
    button.disabled=true
    status.textContent='Preparing a local preview…'
    try{
      const image=await renderPage(choice)
      if(version!==sequence)return
      prepared=image.png
      image.canvas.setAttribute('aria-label','Local preview of the selected notice. Compare the extracted details with this image.')
      $('pagePreview').append(image.canvas)
      $('sharePage').hidden=false
      status.textContent='Check the preview for private details before sharing.'
      button.textContent='Share page with Document AI'
    }catch(error){if(version===sequence)status.textContent=error.message}
  }
  consent.onchange=()=>{button.disabled=!consent.checked||!prepared}
  $('removePage').onclick=()=>{file.value='';clear();text.focus()}
  button.onclick=async()=>{
    if(button.disabled)return
    const version=++sequence
    const choice=file.files?.[0]
    button.disabled=true
    out.replaceChildren()
    let payload=text.value
    onReview(true)
    file.disabled=text.disabled=$('removePage').disabled=true
    try {
      if(choice){
        payload=new FormData()
        if(prepared){
          if(!consent.checked)throw Error('Review the page and confirm before sharing.')
          payload.append('file',prepared,'notice.png')
          payload.append('consent','yes')
          payload.append('language',$('pageLanguage').value)
        }else{
          if(!/\.txt$/i.test(choice.name)||choice.size>100000)throw Error('Use a short .txt file or paste text.')
          payload.append('file',choice)
        }
      }
      status.textContent=prepared?'Reading one page with Document AI. This can take up to 30 seconds…':'Reading your text locally…'
      const data=await runtime.analyzeNotice(payload)
      if(version!==sequence)return
      onReview(false,data)
      renderNoticeAnalysis(out,data,desk)
      const notice=data.notice
      if(notice.citations){
        const refs=el(out,'details','',{className:'citations'})
        el(refs,'summary','Source excerpts · page 1')
        for(const item of notice.citations){
          el(refs,'b',item.field+' · page '+item.page)
          el(refs,'blockquote',item.text)
        }
      }
      if(data.link){
        const panel=el(out,'div','',{className:'compare-offer'})
        el(panel,'span','Check the source first. Decide which value to keep on the next screen.')
        actionButton(panel,'Compare with my request',async()=>{
          await apply('attach',{preview:data.link,review:true})
        },'primary')
      }
      if(data.notice_review && !data.link){
        actionButton(out,'Go to unresolved notice',()=>{
          $('noticeGate').scrollIntoView({block:'center'})
          $(data.notice_review.comparable?'reviewNotice':'dismissNotice').focus()
        })
      }
      if(!notice.prompt_injection_warnings?.length)translation(out,notice.source_lines.join('\n'),runtime,'notice')
      status.textContent=notice.live_inference?'Document AI read one page. Check each excerpt against the preview.':'Local text check complete. Review any differences.'
    }catch(error){
      if(version===sequence)status.textContent=error.message
    }finally{
      file.disabled=text.disabled=$('removePage').disabled=false
      onReview(false)
      if(version===sequence){
        if(prepared)consent.checked=false
        button.disabled=Boolean(prepared)
      }
    }
  }
  return ()=>{file.value='';text.value='';clear()}
}
