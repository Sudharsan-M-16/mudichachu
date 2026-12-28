import {parseWindow} from './pickup.mjs'

// Use the live pickup result. The slip can still be missing from the bag.
export function collectionNote(view,person){
  if(person!=='proxy'||!['missing','later','ready'].includes(view?.state))return null
  const slip=view.docs.find(doc=>doc.conditional&&doc.applies&&
    doc.item==='collection slip'&&doc.kind==='signed')
  if(!slip)return null

  // A reviewed counter change can supersede the original slot text.
  const row=view.rows.find(row=>row.line===view.slotSource)
  const slot=parseWindow(row?.effective)
  if(!slot?.hours||slot.place!==view.place||slot.date!==view.date||slot.hours!==view.hours)return null

  return {source:slip.line,body:`Certificate collection slip (draft)

Certificate holder’s name ________________________________

Collector’s name _________________________________________

I ask the named collector to collect only my certificate on my behalf.

Pickup at ${slot.place} on ${slot.date}

Signature __________________________    Date ______________`}
}
