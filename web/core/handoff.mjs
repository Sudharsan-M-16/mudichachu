// Destinations belong to a single user gesture. Never infer them from a source
// note, save them to a task or include them in the server's approval request.
export function destination(channel,raw){
  if(!['gmail','mail','whatsapp'].includes(channel)||typeof raw!=='string')throw Error('Unknown destination.')
  if(raw==='')return ''
  if(channel==='whatsapp'){
    const number=raw.replace(/[ -]/g,'')
    if(!/^\+[1-9]\d{6,14}$/.test(number)){
      throw Error('Use + and the country code, or leave the number blank to choose a contact in WhatsApp.')
    }
    return number.slice(1)
  }
  // One ordinary mailbox, no display names, header delimiters or address lists.
  const [local,domain,...rest]=raw.split('@')
  const labels=domain?.split('.')
  if(raw.length>254||local.length>64||rest.length||!domain||labels.length<2||
    !/^[A-Za-z0-9_+-]+(?:\.[A-Za-z0-9_+-]+)*$/.test(local)||
    labels.some(label=>!/^[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?$/.test(label))){
    throw Error('Enter one email address, or leave it blank and add the recipient in your mail app.')
  }
  return raw
}

export function compose(channel,{approved,subject,body,copy},raw){
  const to=destination(channel,raw)
  if(approved!==true||!subject||!body||/[\r\n\u2028\u2029]/.test(subject)||
     copy!=='Subject: '+subject+'\n\n'+body)throw Error('Review this draft again.')
  const enc=encodeURIComponent
  if(channel==='whatsapp')return 'https://wa.me/'+to+'?text='+enc(copy)
  if(channel==='gmail'){
    return 'https://mail.google.com/mail/?view=cm&fs=1'+(to?'&to='+enc(to):'')+
      '&su='+enc(subject)+'&body='+enc(body)
  }
  // RFC 6068 requires CRLF in the body. Keep the address separator literal.
  return 'mailto:'+to.split('@').map(enc).join('@')+'?subject='+enc(subject)+
    '&body='+enc(body.replace(/\r\n?|\n/g,'\r\n'))
}
