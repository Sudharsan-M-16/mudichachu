// Keyless browser-local Demo adapter implementing the canonical runtime contract.
// Never sends network requests, never accesses live session cookies or credentials.
import { WORKFLOW_TEMPLATES, parseNoticeLocal } from './model.mjs'

import {preflight} from './staff-check.mjs'
import {pendingMove,recordMove,decideMove} from './changes.mjs'
import {samplePickup} from './pickup.mjs'
import {retainNotice,noticeProposal,applyNotice,needsVerification} from './notice-review.mjs'
import {roles} from './thread.mjs'
import {relativeDatePhrase} from './first-draft.mjs'
import {restore, message, draft, facts, validateDay} from './demo-story.mjs'

const closed = t => ['Completed','Cancelled'].includes(t.stage)
const event = name => ({ event:name, time:Math.floor(Date.now()/1000) })
function check(ok, reason='Action unavailable. Refresh the desk and try again.') {
  if (!ok) throw Error(reason)
}
function setReminder(t,when){
  if(!when)delete t.reminder
  else if(!t.reminder)t.reminder={uid:crypto.randomUUID().replaceAll('-',''),sequence:0}
  else if(t.due!==when)t.reminder.sequence++
  t.due=when
}
function ticketAction(t, op, data) {
  let ticket = t.ticket
  if (op === 'submit_ticket') {
    check(!ticket && t.digest && t.digest === data.digest && t.body)
    // Only a reviewed line in the approved copy can supply a structured date.
    // The student's calendar stays editable and private after handoff.
    const deadline=t.facts?.find(f=>f.role==='application_deadline'&&t.body.split('\n').includes(f.line))
    ticket = t.ticket = {version:0, status:'received', pending:'', events:[],
      subject:t.simulatedSubject||t.text, body:t.body, digest:t.digest,deadline:deadline?.value||''}
  } else {
    check(ticket && !ticket.pending)
    if (op === 'seen') {
      check(ticket.status === 'received')
      ticket.status = 'seen'
    } else {
      check(['seen','needs information'].includes(ticket.status))
      check(['needs information','resolved','rejected'].includes(data.decision))
      const text = data.text.trim()
      check(text && text.length <= 1200 && text.split(/\r?\n/).length <= 12, 'Enter a reply of up to 12 lines.')
      check(!preflight(text).blocked,'Check the wording and remove private codes or hidden formatting.')
      ticket.status = data.decision
      ticket.pending = text
    }
  }
  check(ticket.version < 20, 'Ticket history is full.')
  ticket.version++
  ticket.events.push({status:ticket.status, time:event('').time, text:ticket.pending})
}
const DEMO_KEY = 'mudichachu:demo:tasks:v2'

export function createDemoAdapter({ storage } = {}) {
  if (storage === undefined) {
    try { storage = globalThis.localStorage } catch { storage = null }
  }
  let version = 0
  let proposal = null
  let recentNotice
  let items = []
  let damaged = false
  try { items = load() } catch { damaged = true }

  function readStored() {
    const raw = storage?.getItem(DEMO_KEY)
    if (!raw) return {version:0,items:[]}
    const parsed = JSON.parse(raw)
    check(Number.isSafeInteger(parsed.version) && Array.isArray(parsed.items) && parsed.items.length <= 40)
    check(parsed.items.every(t => typeof t?.text === 'string' && Array.isArray(t.history)))
    return parsed
  }

  function load() {
    const parsed=readStored()
    version = parsed.version
    return parsed.items
  }

  function save() {
    check(items.length <= 40, 'Your demo desk holds up to 40 tasks.')
    storage?.setItem(DEMO_KEY, JSON.stringify({schema_version:1, version:version+1, items}))
    version++
    proposal = null
  }

  function followUp(task) {
    const today = new Date().toLocaleDateString('sv-SE')
    if (task.stage === 'Completed') return { state: 'completed', suppressed: true, reason: 'Task completed' }
    if (task.outstanding?.length || (task.checked && task.checked.some(c => !c))) {
      return { state: 'action_required', suppressed: true, reason: 'Resolve checklist items first' }
    }
    if(task.ticket?.pending||closed(task)||needsVerification(task))return {state:'paused',suppressed:true,reason:'Review task first'}
    if(['seen','received'].includes(task.ticket?.status)&&task.ticket.version<18){
      const last=task.ticket.events.filter(e=>e.status!=='seen').at(-1)
      const asked=last?.status==='question'
      const age=Date.now()/1000-last?.time
      if(asked&&age<86400)return {state:'recently_sent',suppressed:true,reason:'Allow a day for a response'}
      const near=Date.parse(today)+86400000
      const fixed=task.facts?.find(f=>f.role==='application_deadline')?.value
      const close=Date.parse(task.deadline||fixed)<=near&&(task.deadline||age>=86400)
      if(last&&(task.due?task.due<=today:close||age>=3*86400)){
        const reason=task.due?'Follow-up date reached':close?'The request deadline is close or past':'Three days without an office reply'
        return {state:'due_now',suppressed:false,reason,offer:asked?'contact':'status',clears_due:!!task.due}
      }
    }
    if (task.deadline && task.deadline < today) {
      return { state: 'deadline_passed', suppressed: false, reason: 'Deadline passed' }
    }
    if (task.due && task.due <= today) {
      return { state: 'due_now', suppressed: false, reason: 'Follow-up date reached' }
    }
    if (task.due) return { state: 'scheduled', suppressed: true, reason: 'Next check on ' + task.due }
    return { state: 'ready', suppressed: false, reason: 'Ready to schedule or follow up' }
  }

  function reply() {
    return {
      items: items.map(t => ({ ...t, follow_up: followUp(t) })),
      version,
      proposal,
      schema_version: 1,
      mode: 'demo',
    }
  }

  return {
    mode: 'demo',
    live: false,
    // Stay in the explicit browser gesture. Re-read without advancing the
    // visible desk's version or overwriting an in-progress review.
    draftForApp(index,expected,shown) {
      const current=storage?readStored():{items,version}
      const t=current.items[index]
      check(!damaged&&!proposal&&Number.isInteger(index)&&expected===version&&
        current.version===expected&&t?.stage==='Open'&&!t.archived&&!t.ticket&&!t.reply&&
        !t.outstanding?.length&&!t.messages?.length&&!needsVerification(t))
      check(t.digest&&t.digest===shown.digest&&t.body===shown.body&&
        t.text===shown.text&&t.simulatedSubject===shown.simulatedSubject)
      // Saved examples already contain a subject line. A personal note must
      // never become the subject of an editable request.
      const subject=t.simulatedSubject||t.text
      const prefix='Subject: '+subject+'\n\n'
      check(t.simulatedSubject||t.body.startsWith(prefix))
      const body=t.simulatedSubject?t.body:t.body.slice(prefix.length)
      check(!subject.includes('\n')&&!preflight(subject).blocked&&!preflight(body).blocked)
      return {subject,body,copy:prefix+body,approved:true}
    },
    async capabilities() {
      return {
        mode: 'demo',
        live: false,
        persistence: { backend: 'browser-local-demo', durable: false, schema_version: 1 },
        products: {
          saaras: { status: 'simulated-demo', verified_live: true, role: 'Speech input runs only in authorized live backend' },
          token_factory: {status:'local-word-search',local_pilot:true,role:'Local word matching only. Semantic comparison requires an authorized backend.'},
          dictate: {status:'local-staff-only',local_pilot:true,role:'Compare spoken and formatted wording before sharing a staff reply.'},
          sarvam_105b: { status: 'simulated-demo', verified_live: true, role: 'Fixed fictional examples and manual checklist previews' },
          bulbul: { status: 'simulated-demo', verified_live: true, role: 'The demo uses text and available device voices. Bulbul playback needs a live backend.' },
          document_ai: { status: 'local-text-parser', verified_live: false, local_pilot: true, local_fallback: true, role: 'Client-side fictional notice text parser' },
          mayura: { status: 'fixed-guides', verified_live: false, local_pilot: true, local_fallback: true, role: 'Selected Tamil and Hindi readings here. Mayura translations require the local pilot.' },
          prism: { status: 'deterministic-cues', verified_live: false, local_pilot: true, local_fallback: true, role: 'Advisory claim cues only' },
          content_studio: { status: 'dashboard-reviewed', role: 'Compare your own English and Tamil clips here. The sample has no dubbing service.' },
        },
        languages: { 'en-IN': 'drafts and replies', 'ta-IN': 'Tamil and Tanglish certificate examples', 'hi-IN': 'Hindi certificate examples and step guides' },
        enterprise_model: 'single-owner-demonstration',
      }
    },
    async workflows(category = '') {
      return {
        model: 'single-owner-demonstration',
        workflows: category ? WORKFLOW_TEMPLATES.filter(w => w.category === category) : WORKFLOW_TEMPLATES,
      }
    },
    async analyzeNotice(text) {
      recentNotice = null
      const notice = parseNoticeLocal(text)
      recentNotice=retainNotice(notice,text)
      return { notice, steps_ref:recentNotice?.ref, comparison: { matches: [], conflicts: [], notice_only: notice.deadlines, requires_user_choice: false } }
    },
    async taskCommand(op, data = {}, expected = version) {
      const apply = () => execute(op, data, expected)
      return globalThis.window?.navigator?.locks
        ? navigator.locks.request(DEMO_KEY, apply) : apply()
    },
  }

  function execute(op, data, expected) {
    if (op === 'erase' && damaged) {
      storage?.removeItem(DEMO_KEY)
      damaged = false
      version = 0
      return reply()
    }
    check(!damaged, 'Saved demo data is unreadable. Delete saved tasks to reset.')
    if (storage) {
      const latest = load()
      items = latest
    }
    if (op === 'list') proposal = null
    else check(expected === version, 'This desk changed in another tab. Refresh before continuing.')
    const old = items
    items = structuredClone(items)
    try {
      return structuredClone(change(op, data))
    } catch (err) {
      items = old
      throw err
    }
  }

  function change(op, data) {
      if (op === 'pickup_example') {
        check(!items.some(t=>t.example==='pickup'),'Open your existing certificate pickup in My Desk.')
        check(data.text===samplePickup(),'The date has changed. Reload the example.')
        proposal={index:items.length,source:data.text,quotes:data.text.split('\n'),kind:'fictional reply',
          channel:'Fictional college office',preview:crypto.randomUUID()}
        return reply()
      }
      if (op === 'snapshot') {
        const [sample] = restore(JSON.stringify([data.story]))
        const body = message(sample)
        check(!items.some(t => t.body === body), 'This approval is already in My Desk.')
        const task = {text:draft(sample).subject, body, digest:crypto.randomUUID(),
          due:sample.due, deadline:['certificate','notice'].includes(sample.id) ? '2032-04-'+String(sample.day).padStart(2,'0') : '',
          category:sample.id==='expense'?'finance':sample.id==='leave'?'hr':'academic',stage:'Open',reply:null,
          facts:facts(sample).map(([, ,quote,line],i)=>({
            quote,line,role:sample.id==='expense'?'amount':i?'application_deadline':'request_date',
            value:sample.id==='expense'?245000:i?'2032-04-'+String(sample.day).padStart(2,'0'):'2032-03-18'
          })),history:[event('Saved approved sample')]}
        items.push(task)
        save()
        return reply()
      }
      if (op === 'list') return reply()
      if (op === 'discard') {
        proposal = null
        return reply()
      }
      if (op === 'export') {
        return { schema_version: 1, mode: 'demo', count: items.length, items }
      }
      if (op === 'erase') {
        items = []
        proposal = null
        save()
        return reply()
      }
      if (op === 'add') {
        const text = String(data.text || '').trim()
        check(text && text.length <= 1200,'Enter a task up to 1,200 characters.')
        items = [
          ...items,
          {
            text,
            stage: 'Open',
            due: '',
            deadline: '',
            category: data.category || 'academic',
            priority: Boolean(data.priority),
            archived: false,
            reply: null,
            outstanding: [],
            history: [{ event: 'added (demo)', time: Math.floor(Date.now() / 1000) }],
          },
        ]
        save()
        return reply()
      }
      // Approval only saves. Opening another app requires a separate action.
      if(['review_request','approve_request','edit_request'].includes(op)){
        const t=items[data.index]
        check(Number.isInteger(data.index)&&t?.stage==='Open'&&!t.archived&&!t.ticket&&!t.reply&&
          !t.messages?.length&&!t.example&&!needsVerification(t))
        if(op==='edit_request'){
          check(t.simulatedSubject&&t.body&&t.digest===data.digest&&!proposal)
          t.privateDraft={subject:t.simulatedSubject,body:t.body}
          delete t.simulatedSubject
          delete t.body
          delete t.digest
          t.history=[...t.history,event('Reopened simulated request')].slice(-30)
          save()
          return reply()
        }
        check(!t.body&&!t.digest)
        const {subject,body}=data
        check(typeof subject==='string'&&subject.length<=120&&!subject.includes('\n')&&
          !preflight(subject).blocked&&!preflight(body).blocked,
          'Check the subject and message. Remove private codes and hidden formatting. Use up to 12 lines.')
        check(!relativeDatePhrase(subject) && !relativeDatePhrase(body), 'Choose the exact date before review.')
        if(op==='review_request'){
          proposal={purpose:'request',index:data.index,subject,body,source:t.text,version,preview:crypto.randomUUID()}
          return reply()
        }
        const p=proposal
        check(p?.purpose==='request'&&p.preview===data.preview&&p.version===version&&
          p.index===data.index&&p.source===t.text&&p.subject===subject&&p.body===body,
          'The wording changed. Review the full message again.')
        delete t.privateDraft
        t.simulatedSubject=subject
        t.body=body
        t.digest=crypto.randomUUID()
        t.history=[...t.history,event('Approved simulated request')].slice(-30)
        save()
        return reply()
      }
      if(op==='notice_steps'){
        check(recentNotice && recentNotice.ref===data.preview && !data.text && !data.ai,'Analyze the notice again.')
        proposal=noticeProposal(items[data.index],recentNotice,data.index)
        return reply()
      }
      if(op==='question'||op==='ask'){
        const t=items[data.index], ticket=t?.ticket
        const q=String(data.text||'').trim()
        check(t && !closed(t) && ticket && !ticket.pending && ticket.version<18 && !needsVerification(t))
        const {offer,clears_due}=followUp(t)
        check(offer||['resolved','needs information','rejected'].includes(ticket.status))
        check(q && q.length<=500 && !/[\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069]/u.test(q),'Ask in a single line, up to 500 characters.')
        if(op==='question'){
          proposal={purpose:'question',offer,clears_due,source:q,index:data.index,preview:crypto.randomUUID(),ticket_version:ticket.version}
        }else{
          check(proposal?.purpose==='question' && proposal.index===data.index &&
            proposal.offer===offer && proposal.clears_due===clears_due &&
            proposal.ticket_version===ticket.version && proposal.preview===data.preview && proposal.source===data.text)
          delete t.packing
          if(clears_due)setReminder(t,'')
          ticket.status='received'
          ticket.version++
          ticket.events.push({...event(''),status:'question',text:q})
          t.history=[...t.history,event(offer?'Office simulation · follow-up':'Office simulation · question')].slice(-30)
          save()
        }
        return reply()
      }
      if (op === 'lines' || op === 'suggest') {
        const text = String(data.text || '').trim()
        const quotes = text.split(/\r?\n/).map(s => s.trim()).filter(Boolean)
        check(quotes.length && quotes.length <= 12 && text.length <= 1200, 'Use 1 to 12 lines and up to 1,200 characters.')
        if (op==='suggest') check(items[data.index] && !closed(items[data.index]))
        proposal = {
          kind: op === 'lines' ? 'Proposed tasks (demo)' : 'manual review (demo)',
          quotes,
          index: op === 'suggest' ? data.index : null,
          source: text,
          tamil: '',
          preview: crypto.randomUUID(),
        }
        return reply()
      }
      if (op === 'accept') {
        if (!proposal || ['question','request'].includes(proposal.purpose)) throw Error('Preview first before saving.')
        const p = proposal
        check(!data.preview || data.preview === p.preview)
        if(p.kind==='fictional reply'){
          check(data.preview===p.preview&&p.index===items.length&&!items.some(t=>t.example==='pickup'))
          check(p.source===samplePickup(),'The example date changed. Discard this preview and reload.')
          items.push({example:'pickup',text:'Certificate pickup · example',category:'academic',
            stage:'Open',due:'',deadline:'',outstanding:[],reply:null,history:[]})
        }
        if(p.purpose==='notice'){
          check(recentNotice?.ref===p.ref,'Analyze the notice again.')
          applyNotice(items[p.index],p,data)
          delete items[p.index].packing
          save()
          return reply()
        }
        if (p.index === null) {
          const titles = data.choices ?? p.quotes
          check(titles.length === p.quotes.length && titles.some(q => q !== null), 'Choose at least one request.')
          const unique = new Set()
          for (const [i,title] of titles.entries()) {
            if (title === null) continue
            const q = title.trim()
            check(q && q.length <= 1200 && !unique.has(q.toLowerCase()), 'Use distinct, nonempty task names.')
            unique.add(q.toLowerCase())
            items.push({
              text: q, evidence:p.quotes[i],
              stage: 'Open',
              due: '',
              deadline: '',
              category: 'academic',
              priority: false,
              archived: false,
              reply: null,
              outstanding: [],
              history: [{ event: 'planned (demo)', time: Math.floor(Date.now() / 1000) }],
            })
          }
        } else {
          const t = items[p.index]
          if (!t) throw Error('Task not found.')
          check(!closed(t))
          if(data.roles){
            check(Array.isArray(data.roles)&&data.roles.length===p.quotes.length&&data.roles.every(k=>Object.hasOwn(roles,k)))
            p.roles=data.roles
          }
          if (t.ticket?.pending === p.source) {
            p.ticket_version=t.ticket.version
            t.ticket.pending = ''
          }
          if (t.reply) {
            t.outstanding ||= []
            t.carry ||= t.outstanding.map(q=>({role:'action',source:q}))
            t.reply.quotes.forEach((q,i)=>{
              if(!t.checked[i]&&!t.outstanding.includes(q)){
                t.outstanding.push(q)
                t.carry.push({role:t.reply.roles?.[i]||'action',source:t.reply.source,
                  recorded:t.reply.recorded,ticket_version:t.reply.ticket_version,move:t.reply.move})
              }
            })
            check(t.outstanding.length <= 36, 'Resolve older checklist items first.')
            t.prior = [...(t.prior || []), t.reply].slice(-4)
          }
          delete t.packing
          t.reply = { ...p, recorded:event('').time, preview: undefined }
          t.checked = p.quotes.map(() => false)
          setReminder(t,'')
          t.stage = 'Action required'
          t.history = [...(t.history || []), { event: 'accept (demo)', time: Math.floor(Date.now() / 1000) }].slice(-30)
        }
        save()
        return reply()
      }
      const t = items[data.index]
      if (!t) throw Error('Task not found.')
      const detail={}
      if(!['packing','check','priority','schedule'].includes(op))delete t.packing
      const ready = !pendingMove(t) && !t.ticket?.pending && !t.outstanding?.length && (!t.checked || t.checked.every(Boolean))
      if (op === 'delete') items.splice(data.index, 1)
      else if (op === 'archive') { check(closed(t)); t.archived = !t.archived }
      else if (op === 'reopen') {
        check(closed(t))
        t.stage = t.previous_stage || 'Open'
        t.archived = false
        delete t.previous_stage
      } else {
        check(!closed(t))
        if(op==='submit_ticket')check(!proposal&&!needsVerification(t),'Verify the notice conflict before sharing.')
        if (['submit_ticket','seen','respond'].includes(op)) ticketAction(t,op,data)
        else if(op==='record_update'||op==='announce'){
          check(!preflight(data.text).blocked&&(!data.caption||!preflight(data.caption).blocked))
          recordMove(t,data,op==='announce',check,event('').time)
          op='Recorded pickup update'
        }else if(op==='decide_update'){
          decideMove(t,data,check,event('').time)
          op=data.decision==='apply'?'Confirmed counter change':'Set aside pickup update'
        }
        else if (op === 'packing') {
          const count=(t.outstanding?.length||0)+(t.reply?.quotes.length||0)
          const {packed,current,person}=data.packing||{}
          check(count && !pendingMove(t) && !t.ticket?.pending && Array.isArray(packed) && packed.length<=48 &&
            Object.keys(data.packing).length===3 && typeof current==='boolean' &&
            ['self','proxy','unknown'].includes(person) && new Set(packed).size===packed.length &&
            packed.every(i=>Number.isInteger(i)&&i>=0&&i<count))
          t.packing={packed:[...packed],person,current,time:event('').time}
          op='Saved personal pickup check'
        }
        else if (op === 'cancel') {
          t.previous_stage = t.stage
          t.stage = 'Cancelled'
          setReminder(t,'')
        } else if (op === 'priority') t.priority = !t.priority
        else if (op === 'category') t.category = data.category || 'academic'
        else if (op === 'schedule' || op === 'deadline') {
          if (data.text) validateDay(data.text)
          if(op==='schedule')setReminder(t,data.text||'')
          else t.deadline=data.text||''
          check(!t.deadline || !t.due || t.due<=t.deadline,'Schedule the reminder by the deadline.')
        } else if (op === 'waiting') {
          check(ready && t.stage !== 'Waiting')
          t.stage = 'Waiting'
        } else if (op === 'check') {
          check(!pendingMove(t)&&t.stage!=='Waiting' && typeof t.checked?.[data.part]==='boolean')
          t.checked[data.part] = !t.checked[data.part]
          detail.evidence=t.reply.quotes[data.part]
          detail.done=t.checked[data.part]
        } else if (op === 'resolve') {
          check(t.outstanding?.[data.part])
          check(['resolved','superseded',''].includes(data.decision||''))
          detail.evidence=t.outstanding[data.part]
          t.outstanding.splice(data.part,1)
          t.carry?.splice(data.part,1)
          op=data.decision||op
        } else if (op === 'complete') {
          check(!['received','seen'].includes(t.ticket?.status), 'Review the office response first.')
          check(ready, 'Resolve all checklist items first.')
          t.stage = 'Completed'
          setReminder(t,'')
        } else throw Error('Unknown desk action.')
      }
      const name = ['submit_ticket','seen','respond'].includes(op) ? 'Office simulation · '+t.ticket.status : op
      t.history = [...(t.history || []), {...event(name),...detail}].slice(-30)
      save()
      return reply()
  }
}
