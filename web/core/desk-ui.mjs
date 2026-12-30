// Canonical unified Pending Desk, Capabilities, Workflows and Notice UI components.
// Safe DOM creation only (textContent / attributes). Never interprets untrusted text as HTML.
import {needsVerification,noticePreview,pickTask} from './notice-review.mjs'
import {firstDraft, relativeDatePhrase, insertExactDate} from './first-draft.mjs'
import {cases} from './demo-story.mjs'
import {checklist,earlierSource,unverified} from './next.mjs'
import {brief,nextFor as guidance,roles,sourceLabel,actionOwner} from './thread.mjs'
import {askPanel,briefing,guidePanel,labelStep,questionPreview,resourcePanel,renderSource} from './thread-ui.mjs'
import {readOnDevice,cancelReading} from './spoken.mjs'
import {revisionPanel} from './revisions.mjs'
import {templates,checkWording,readingGuide} from './staff-ui.mjs'
import {officeUpdates,pickupUpdates} from './announcement-ui.mjs'
import {publicShare} from './public-share.mjs'
import {pendingMove,currentStep} from './changes.mjs'
import {askDesk} from './ask-desk.mjs'
import {pickupCard} from './pickup-ui.mjs'
import {tripApplies} from './pickup.mjs'
import {sourcePanel} from './source-ui.mjs'
import {returnPanel} from './recheck-ui.mjs'
import {openVisit} from './visit.mjs'
import {reminder} from './demo-story.mjs'
import {
  CATEGORIES,
  CATEGORY_LABELS,
  actionButton,
  badge,
  downloadText,
  el,
  todayISO, noticeLines,
} from './model.mjs'

export function renderCapabilities(container, data) {
  if (!container || !data) return
  container.replaceChildren()
  const grid = el(container, 'div', '', { className: 'mc-cap-grid' })
  const products = data.products || {}
  const labels = {
    saaras: 'Saaras v4 (STT)',
    dictate: 'Dictate · staff replies',
    token_factory: 'Token Factory · source search',
    sarvam_105b: 'Sarvam 105B (LLM)',
    bulbul: 'Bulbul v3 (TTS)',
    document_ai: 'Document AI',
    mayura: 'Mayura (Translate)',
    prism: 'Prism (System-1)',
    content_studio: 'Content Studio · announcement review',
  }
  for (const [key, info] of Object.entries(products)) {
    const card = el(grid, 'div', '', { className: 'mc-cap-card' })
    el(card, 'strong', labels[key] || key)
    const liveVerified = Boolean(info.verified_live || info.local_pilot)
    const tone =
      info.status === 'live-configured'
        ? ''
        : liveVerified
          ? 'muted'
          : 'warn'
    badge(card, info.status, tone)
    el(card, 'small', info.role || '')
    el(
      card,
      'small',
      info.status==='dashboard-reviewed' ? 'Tested separately in the Content Studio dashboard' :
        liveVerified ? 'Tested in a separate local pilot' : 'Offline contract / fallback only',
    )
  }
  const langs = data.languages || {}
  const row = el(container, 'div', '', { className: 'mc-meta-row' })
  for (const [code, status] of Object.entries(langs)) {
    badge(row, `${code}: ${status}`, status === 'active' ? '' : 'muted')
  }
  if (data.persistence) {
    badge(
      row,
      `Storage: ${data.persistence.backend}${data.persistence.durable ? ' (durable)' : ' (browser-local)'}`,
      data.persistence.durable ? '' : 'warn',
    )
  }
}

export function renderWorkflowCatalog(container, workflows, onPick) {
  if (!container) return
  container.replaceChildren()
  const grid = el(container, 'div', '', { className: 'mc-wf-grid' })
  for (const wf of workflows || []) {
    const card = el(grid, 'div', '', { className: 'mc-wf-card' })
    const meta = el(card, 'div', '', { className: 'mc-meta-row' })
    badge(meta, CATEGORY_LABELS[wf.category] || wf.category, 'muted')
    badge(meta, wf.actor_role, '')
    el(card, 'strong', wf.title)
    el(card, 'small', `To: ${wf.recipient_label} · ${wf.approval_policy}`)
    if (onPick) {
      actionButton(card, 'Use template', () => onPick(wf), 'light')
    }
  }
}

export function renderNoticeAnalysis(container, payload, desk) {
  if (!container || !payload?.notice) return
  container.replaceChildren()
  const { notice, comparison } = payload
  const hasInjection = notice.prompt_injection_warnings?.length > 0
  const hasConflicts = comparison?.conflicts?.length > 0
  const box = el(container, 'div', '', {
    className:
      'mc-notice-result' + (hasInjection ? ' is-danger' : hasConflicts ? ' is-warn' : ''),
  })
  const head = el(box, 'div', '', { className: 'mc-meta-row' })
  el(head, 'strong', notice.title || 'Notice analysis')
  badge(head, notice.live_inference ? 'Document AI · Check the original' : 'Local text check', notice.live_inference ? '' : 'muted')
  if (notice.excerpt_limit) {
    el(box, 'p', 'Only some details fit here. Check the full notice for further dates, amounts and instructions before choosing a step.', {role:'alert'})
  }
  if (hasInjection) {
    el(
      box,
      'p',
      'Prompt-injection warning (treated strictly as untrusted text, never executed): ' +
        notice.prompt_injection_warnings.join('; '),
    )
  }
  if (hasConflicts) {
    el(box, 'p', 'These details disagree. Check the original wording before deciding which value to use.')
    const ul = el(box, 'ul')
    for (const c of comparison.conflicts) {
      el(
        ul,
        'li',
        `${c.label}: your request has “${c.request_quote}” and the notice says “${c.notice_quote}”.`,
      )
    }
  }
  if (notice.invalid_dates?.length) el(box, 'p', 'Check invalid values · '+notice.invalid_dates.join(', '))
  if (notice.missing_years?.length) {
    el(
      box,
      'p',
      'Missing year (will not guess): ' + notice.missing_years.join(', '),
    )
  }
  if (notice.deadlines?.length) {
    el(box, 'strong', 'Dates to check')
    const ul = el(box, 'ul')
    for (const d of notice.deadlines) {
      el(ul, 'li', `${d.label}: “${d.quote}” (${d.line})`)
    }
  }
  if (notice.amounts?.length) {
    el(box, 'strong', 'Amounts found')
    const ul = el(box, 'ul')
    for (const a of notice.amounts) {
      el(ul, 'li', `${a.label}: “${a.quote}” (${a.line})`)
    }
  }
  if (notice.requirements?.length) {
    el(box, 'strong', 'Documents mentioned')
    const ul = el(box, 'ul')
    for (const r of notice.requirements) {
      el(ul, 'li', `${r.item} — “${r.quote}”`)
    }
  }
  const candidates = noticeLines(notice)
  if(!hasInjection&&!hasConflicts&&notice.source_lines?.length)
    readingGuide(box,notice.source_lines.join('\n'))
  if (desk && candidates.length && !hasConflicts) {
    el(box,'small','Check the full notice for conditions before saving. Dates are never scheduled automatically.')
    actionButton(box,'Review as tasks →',()=>desk.reviewLines(candidates))
  } else if (notice.requirements?.length && !payload.steps_ref) {
    el(box,'small','Review the original wording. Resolve uncertainty and enter tasks manually.')
  }
  if(desk?.reviewNotice && payload.steps_ref){
    const destination=el(box,'div')
    actionButton(box,'Add to a saved request',()=>desk.reviewNotice(destination,payload.steps_ref),'light')
  }
  if (!notice.deadlines?.length && !notice.amounts?.length && !notice.requirements?.length) {
    el(box, 'p', 'No explicit dates with years, INR amounts or listed documents found.')
  }
}

export function renderAdvisory(container, advisory) {
  if (!container || !advisory) return
  container.replaceChildren()
  const box = el(container, 'div', '', {
    className:
      'mc-notice-result' +
      (advisory.overall === 'warning'
        ? ' is-danger'
        : advisory.overall === 'uncertain'
          ? ' is-warn'
          : ''),
  })
  const row = el(box, 'div', '', { className: 'mc-meta-row' })
  el(row, 'strong', 'Advisory claim check')
  badge(row, advisory.model==='sarvam-prism'?'Sarvam Prism':'Local wording check', advisory.overall === 'clear' ? '' : 'warn')
  if (advisory.model==='sarvam-prism') {
    for(const [name,check] of Object.entries(advisory.checks)) {
      el(box,'small',(name==='added_promise'?'Promise or decision':'Attachment or payment')+' · '+check.verdict+' · model score '+check.probability.toFixed(2))
    }
  }else{
    const labels={added_promise:'Promise or decision',added_attachment:'Attachment or payment',praise:'Personal praise'}
    for(const [name,label] of Object.entries(labels))
      if(advisory.checks?.[name]?.verdict==='warning')el(box,'small',label+' · Check this wording')
  }
  el(
    box,
    'p',
    advisory.overall === 'clear'
      ? 'No warning from this check. Review the full message yourself.'
      : 'Compare the flagged wording with your request and evidence before approving.',
  )
}

const activityLabels=new Map(Object.entries({
  complete:'Marked complete', superseded:'Replaced an earlier requirement', check:'Updated a checklist step', accept:'Saved a reply checklist',
  'accept (demo)':'Saved a sample reply checklist', schedule:'Updated reminder', waiting:'Marked as waiting',
  priority:'Changed priority', deadline:'Updated deadline', archive:'Changed archive status', resolve:'Resolved an earlier step',
  reopen:'Reopened task', cancel:'Cancelled task', 'planned (demo)':'Confirmed a sample plan',
  'added (demo)':'Added a sample task', 'saved approved response':'Saved an approved response'
}))
const activityLabel=event=>activityLabels.get(event)||event

// A requester action is the only source of this mark. A reply, an office
// decision and an entirely checked list are all still in progress.
export function postmark(parent, explanation){
  const mark=el(parent,'div','',{className:'mc-postmark'})
  const seal=el(mark,'span','',{className:'mc-seal','aria-hidden':true})
  el(seal,'span','✓')
  const message=el(mark,'div')
  el(message,'strong','முடிச்சாச்சு!',{lang:'ta'})
  el(message,'p',explanation)
  return mark
}

// In the browser-only workspace a visitor can take their own fictional
// request through both sides, with a separate preview and no network access.
function composeLocal(card,t,index,drafts,call,edit){
  const key='request'+index
  const saved=drafts.get(key)||t.privateDraft
  const panel=el(card,'div','',{className:'desk-note mc-compose',hidden:!edit})
  const suggestion=firstDraft(t.text)
  const heading=el(panel,'h4',suggestion.followUp?'Your follow-up':'Your draft')
  el(panel,'small',suggestion.kind==='manual'
    ? 'Write what you want to share. Remove any private details.'
    : 'Suggested wording from your note. Check the details before sharing.')
  const subject=el(el(panel,'label','Subject'),'input','',{type:'text',maxlength:120})
  subject.value=saved?.subject??suggestion.subject
  const body=el(el(panel,'label','Message'),'textarea','',{rows:8,maxlength:1200})
  body.value=saved?.body??suggestion.body
  const retain=()=>drafts.set(key,{subject:subject.value,body:body.value})
  const dateCheck = el(panel, 'div', '', {className: 'exact-date'})
  const prompt = el(dateCheck, 'label')
  const question = el(prompt, 'span')
  const date = el(prompt, 'input', '', {type: 'date', required: true, max: '9999-12-31'})
  const help = el(dateCheck, 'small', '')
  const target = () => [subject, body].find(field => relativeDatePhrase(field.value))
  function refreshDate() {
    const field = target()
    dateCheck.hidden = !field
    date.value = ''
    date.setCustomValidity('')
    if(!field)return
    const phrase=relativeDatePhrase(field.value)
    question.textContent='Which date did you mean by “'+phrase+'”?'
    help.textContent='Replace the first “'+phrase+'” in the '+(field===subject?'subject':'message')+', or edit it above.'
  }
  actionButton(dateCheck, 'Use this date', () => {
    const field = target()
    if (!field || !date.reportValidity()) return
    const updated = insertExactDate(field.value, date.value)
    if (!updated || updated.length > field.maxLength) {
      date.setCustomValidity('Check the date and leave room for it in the text above.')
      date.reportValidity()
      return
    }
    field.value = updated
    retain()
    refreshDate()
    field.focus()
  }, 'light')
  date.oninput = () => date.setCustomValidity('')
  subject.oninput = body.oninput = () => { retain(); refreshDate() }
  refreshDate()
  actionButton(panel,'Review message',()=>{
    if (target()) {
      date.focus()
      date.reportValidity()
      return
    }
    if(!card.isConnected)return
    retain()
    call('review_request',{index,...drafts.get(key)})
  })
  const start=actionButton(card,suggestion.followUp?'Write a follow-up':'Write first request',()=>{
    panel.hidden=false
    start.hidden=true
    subject.focus({preventScroll:true})
    card.scrollIntoView({block:'start'})
  })
  start.classList.add('mc-draft-start')
  start.hidden=edit
  actionButton(panel,'Back',()=>{panel.hidden=true;start.hidden=false;start.focus()},'light')
}

function requestPreview(parent,p,call){
  const title=el(parent,'h2','Check the full message',{tabindex:-1,className:'request-title'})
  const source=el(parent,'details','',{className:'mc-original'})
  el(source,'summary','Compare with my private note')
  el(source,'p',p.source,{dir:'auto'})
  el(parent,'strong',p.subject)
  el(parent,'blockquote',p.body)
  el(parent,'p','Approval saves this wording here. You can then submit to the simulated office or open a draft in another app.')
  actionButton(parent,'Approve message',()=>call('approve_request',{index:p.index,subject:p.subject,body:p.body,preview:p.preview}))
  actionButton(parent,'Edit message',()=>call('discard'),'light')
  return title
}

export function mountUnifiedDesk({ runtime, getState, onPrepared, onLayout }) {
  const get = id => document.getElementById(id)
  const desk = get('taskDesk')
  const list = get('deskTasks') || get('tasks')
  const preview = get('proposal')
  const capture = get('capture')
  const statusEl = get('taskStatus')
  if (!desk || !list || !preview || !capture || !statusEl) return null

  const live = runtime.live
  const account = getState?.()?.account
  async function freshDesk(items){
    if(working||currentProposal||lastItems!==items)return false
    const stamp=version
    const latest=await runtime.taskCommand('list',{},stamp)
    if(currentProposal||lastItems!==items||version!==stamp||latest.version!==stamp)return false
    // Use the newly read evidence even after a local reset that reused the same revision.
    return latest.items.length===items.length&&latest.items.every((t,i)=>t.text===items[i].text&&
      t.reply?.source===items[i].reply?.source&&t.ticket?.version===items[i].ticket?.version)
      ?latest.items:false
  }
  let version = 0
  let currentProposal = null
  let working = false
  let lastItems = []
  let activeFilter = 'all'
  let searchQuery = ''

  // Add filter & export toolbar without disturbing existing HTML IDs.
  let filterBar = get('taskFilterBar')
  if (!filterBar) {
    filterBar = document.createElement('div')
    filterBar.id = 'taskFilterBar'
    filterBar.className = 'mc-filter-bar'
    const search = el(filterBar, 'input', '', {
      type: 'search',
      id: 'taskSearch',
      placeholder: 'Search tasks, replies or documents',
      'aria-label': 'Search saved tasks',
      maxlength: '60',
    })
    const catSelect = el(filterBar, 'select', '', {
      id: 'taskCategoryFilter',
      'aria-label': 'Filter tasks by category',
    })
    el(catSelect, 'option', 'All categories', { value: 'all' })
    el(catSelect, 'option', 'Priority', { value: 'priority' })
    el(catSelect, 'option', 'Waiting', { value: 'waiting' })
    el(catSelect, 'option', 'Action required', { value: 'action' })
    el(catSelect,'option','Office visits',{value:'visit'})
    el(catSelect,'option','Clarification needed',{value:'clarify'})
    el(catSelect, 'option', 'Completed', { value: 'completed' })
    el(catSelect, 'option', 'Archived', { value: 'archived' })
    for (const c of CATEGORIES) el(catSelect, 'option', c.label, { value: 'cat:' + c.id })
    search.oninput = () => {
      searchQuery = search.value.trim().toLowerCase()
      renderCards(lastItems)
    }
    catSelect.onchange = () => {
      activeFilter = catSelect.value
      renderCards(lastItems)
    }
    list.before(filterBar)
  }

  let exportBtn = get('exportTasks')
  if (!exportBtn) {
    exportBtn = actionButton(
      null,
      'Export desk JSON',
      async () => {
        try {
          const data = await runtime.taskCommand('export', {}, version)
          downloadText(JSON.stringify(data, null, 2), 'mudichachu-desk-export.json', 'application/json')
          statusEl.textContent = `Exported ${data.count} saved task(s).`
        } catch (err) {
          statusEl.textContent = err.message
        }
      },
      'light',
    )
    exportBtn.id = 'exportTasks'
    get('eraseTasks')?.before(exportBtn)
  }

  const demo = runtime.mode === 'demo'
  let view = 'My Desk'
  const views = account ? ['My Desk', 'Activity', 'Settings'] : ['My Desk', 'Activity', 'Settings', 'Office Desk']
  const bar = el(null, 'div', '', {className:'mc-switch',role:'group','aria-label':'Workspace views'})
  const tabs = views.map(name => actionButton(bar, name, () => selectView(name)))
  // The public app puts secondary views in its header. Account views remain role-bound.
  bar.hidden=demo && !!onLayout
  if(!bar.hidden&&!account){
    const simulator=el(bar,'details','',{className:'mc-simulator'})
    el(simulator,'summary','Office simulation')
    simulator.append(tabs[views.indexOf('Office Desk')])
  }
  const editor = get('deskEntry')
  const controls = get('deskSettings')
  const context = el(null,'div','',{className:'mc-context'})
  const priority = el(null,'div','',{hidden:true})
  const alt = el(null,'div','',{id:'deskPane'})
  editor.before(bar, context, priority)
  list.after(alt)
  const drafts = new Map()
  const note = t => active(t) && needsVerification(t)?'Verify notice':active(t) && t.external ? 'Unverified reply to review' : active(t) && t.ticket?.pending ? 'Review office reply' : t.stage
  const active = t => !['Completed','Cancelled'].includes(t.stage)
  const when = n => new Date(n * 1000).toLocaleString()
  function selectView(name) {
    if (!views.includes(name)) return
    // A saved count or review prompt belongs only to the previous role.
    if (name!==view && [name,view].includes('Office Desk')) statusEl.textContent=''
    view = name
    renderCards(lastItems)
    if (desk.open || desk.tagName !== 'DETAILS') bar.scrollIntoView({block:'nearest'})
  }

  function panel(items) {
    tabs.forEach((b,i)=>b.setAttribute('aria-pressed',String(views[i] === view)))
    const home = view === views[0]
    const simulator=bar.querySelector('.mc-simulator')
    if(simulator&&view!=='Office Desk')simulator.open=false
    onLayout?.({ home, view, count: items.length, reviewing: Boolean(currentProposal) })
    for (const node of [editor, list, filterBar, preview]) node.hidden = !home
    filterBar.hidden = !home || !items.length
    filterBar.toggleAttribute('data-filtering',!!searchQuery||activeFilter!=='all')
    if(demo && onLayout)get('filters').textContent=searchQuery||activeFilter!=='all'?'Filtered':'Filter'
    controls.hidden = view !== 'Settings'
    priority.hidden=true
    priority.classList.remove('mc-focus')
    priority.replaceChildren()
    context.replaceChildren()
    alt.replaceChildren()
    const total = items.filter(active).length
    if (home) {
      const headline=total ? total + (total===1?' open task':' open tasks')
        : items.length?'No open tasks':'What’s on your mind?'
      el(context,demo?'h2':'h3',headline)
      el(context,'span', demo ? 'Fictional data only · Saved in this browser' : account ? 'Saved to your account · Only submitted requests reach '+account.unit : 'Personal workspace · Saved on this computer')
      if(total)briefing(context,items,showTask,currentProposal?null:()=>freshDesk(items))
      return true
    }
    if (view === 'Settings') {
      el(context,demo?'h2':'h3','Your data')
      return false
    }
    if (view === 'Activity') {
      el(context,demo?'h2':'h3','Recent activity')
      const events = items.flatMap(t => (t.history||[]).map(e=>({...e, title:t.text})))
        .reverse().sort((a,b)=>b.time-a.time)
      if (!events.length) el(alt,'p','Your saved changes will appear here.')
      for (const e of events) {
        const row = el(alt,'div','',{className:'mc-event'})
        el(row,'small',when(e.time))
        el(row,'strong',e.title)
        el(row,'span',activityLabel(e.event))
      }
      return false
    }
    el(context,demo?'h2':'h3','Office inbox')
    el(context,'span','Simulation · You’re playing the office. Return to My tasks to review the reply as the requester.')
    const queue = items.map((t,index)=>({t,index})).filter(({t})=>t.ticket)
      .sort((a,b)=>Number(active(b.t))-Number(active(a.t)) ||
        (a.t.ticket.deadline||'9999').localeCompare(b.t.ticket.deadline||'9999'))
    if (!queue.length) {
      el(alt,'p','Review a request, approve it and send the saved version to this simulated office.')
      actionButton(alt,'Back to My Desk',()=>selectView('My Desk'))
    }
    for (const {t,index} of queue) {
      const ticket = t.ticket
      const card = el(alt,'article','',{id:'office-item-'+index,className:'mc-office-entry',tabindex:-1})
      const meta = el(card,'div','',{className:'mc-meta-row'})
      el(meta,'strong','Office simulation')
      badge(meta,ticket.status)
      el(meta,'small','Revision '+ticket.version + (ticket.deadline ? ' · Application deadline '+ticket.deadline : ''))
      el(card,'h3',ticket.subject)
      el(card,'blockquote',ticket.body)
      for (const e of ticket.events) {
        el(card,'small',when(e.time)+' · '+e.status)
        if (e.text) el(card,'p',e.text)
        if (e.caption) el(card,'p',e.caption,{lang:'ta'})
      }
      if (!active(t)) el(card,'strong','This sample exchange is closed.')
      else if (ticket.status==='received') actionButton(card,'Mark as seen',()=>call('seen',{index}),'mc-office-next')
      else if (ticket.pending) actionButton(card,'Review reply in My Desk →',()=>showTask(index),'mc-office-next')
      else if (['seen','needs information'].includes(ticket.status)) {
        const decision = el(el(card,'label','Office decision'),'select','',{className:'mc-office-next'})
        for (const name of ['needs information','resolved','rejected']) el(decision,'option',name)
        const field = el(el(card,'label','Office reply · one item per line'),'textarea','',{rows:3,maxlength:1200})
        const key = 'office'+index
        field.value = drafts.get(key) || ''
        field.oninput = () => drafts.set(key,field.value)
        templates(card,field,decision)
        checkWording(card,field,decision,ticket.deadline||'')
        actionButton(card,'Use example',()=>{
          if(field.value.trim()&&!confirm('Replace the current reply with the example?'))return
          field.value = ticket.subject===cases.leave.subject ? cases.leave.reply : ticket.body.includes('₹') ? 'Bring the original receipt.\nInclude the signed claim form.' :
            'Bring your student ID.\nCollect the certificate at the academic office.'
          field.dispatchEvent(new Event('input',{bubbles:true}))
          field.focus()
        },'light')
        actionButton(card,'Return simulated reply',()=>call('respond',{index,text:field.value,decision:decision.value}))
      }
      if(active(t))officeUpdates(card,ticket,{simulated:true,save:(op,data)=>call(op,{index,...data})})
    }
    return false
  }

  function showTask(index) {
    searchQuery = ''
    activeFilter = 'all'
    get('taskSearch').value = ''
    get('taskCategoryFilter').value = 'all'
    selectView('My Desk')
    get('saved-'+index)?.focus()
  }

  function lockForCommand(op) {
    // The sample ships its action groups inert. Leave its plain text field
    // available while the initial browser-storage read finishes.
    if (op === 'list' && onLayout && desk.hasAttribute('aria-busy')) return () => {}
    // A list read never writes the note. On a slow connection the first tap
    // and keystrokes must still reach the newly revealed editor.
    if (op === 'list' && desk.tagName === 'DETAILS' && editor.contains(capture)) {
      const sections = [...desk.children].filter(node =>
        node !== editor && node !== statusEl && node.tagName !== 'SUMMARY' && !node.inert)
      const actions = editor.querySelectorAll('button:enabled')
      for (const node of sections) node.inert = true
      for (const action of actions) action.disabled = true
      const note = get('deskLoading')
      if (note) note.hidden = false
      return () => {
        for (const node of sections) node.inert = false
        for (const action of actions) action.disabled = false
        if (note) note.hidden = true
      }
    }
    desk.inert = true
    return () => { desk.inert = false }
  }

  async function call(op, data = {}, startDraft = false) {
    if (working) return
    working = true
    let savedCard
    const previousProposal=currentProposal
    const unlock = lockForCommand(op)
    statusEl.textContent = 'Checking…'
    try {
      const result = await runtime.taskCommand(op, data, version)
      preview.replaceChildren()
      const before = version
      version = result.version ?? version
      if (['prepare','begin'].includes(op) && onPrepared) {
        currentProposal = null
        await onPrepared(result)
        statusEl.textContent = op==='begin'?'Task opened for review.':'Linked draft opened in the editor for fresh review.'
        return
      }
      lastItems = result.items || []
      // List and discard can return a newer desk without a version check.
      // A numeric index may now refer to an entirely different recording.
      if (['erase','delete'].includes(op) || (['list','discard'].includes(op) && version!==before)) drafts.clear()
      if (op==='respond') drafts.delete('office'+data.index)
      if(['approve_request','edit_request'].includes(op)) drafts.delete('request'+data.index)
      if (op==='ask') drafts.delete('ask'+data.index)
      if(op==='accept' && previousProposal?.channel==='Unverified reply link')drafts.delete('clip'+previousProposal.index)
      if(['reject_reply','cancel'].includes(op))drafts.delete('clip'+data.index)
      if (op==='accept' && currentProposal?.purpose!=='notice') drafts.delete('reply'+currentProposal?.index)
      const acceptedSource = currentProposal?.source
      currentProposal = result.proposal
      if (op==='submit_ticket' && !account) {
        view = 'Office Desk'
      }
      if (['snapshot','save','add','accept','ask','question','issue_link','pickup_example'].includes(op)) {
        view = 'My Desk'
        activeFilter = 'all'
        searchQuery = ''
        get('taskSearch').value = ''
        get('taskCategoryFilter').value = 'all'
      }
      renderCards(lastItems)
      if(view==='Office Desk'&&['submit_ticket','seen','respond'].includes(op)){
        savedCard=get('office-item-'+data.index)
      }
      if (['add','erase'].includes(op) || (op==='accept' && data.choices && capture.value===acceptedSource)) {
        capture.value = ''
        desk.dispatchEvent(new Event('saved-capture'))
      }
      const p = result.proposal
      if(op==='issue_link' && result.reply_token)savedCard=runtime.showLink?.(get('saved-'+data.index),result.reply_token)
      if(op==='revoke_link'||op==='reject_reply')savedCard=get('saved-'+data.index)
      statusEl.textContent = demo && onLayout && (view==='Office Desk'||op==='list') ? '' : p
        ? 'Check against the original before saving.'
        : demo && !lastItems.length && op==='list' ? '' : lastItems.length + ' saved' + (account ? ' · '+account.handle : ' · Nothing sent')
      if(p?.purpose==='request'){
        savedCard=requestPreview(preview,p,call)
      }else if(p?.purpose==='notice'){
        savedCard=noticePreview(preview,p,lastItems[p.index],call,demo?'h2':'h3')
      }else if (p?.purpose==='question') {
        savedCard=questionPreview(preview,p,lastItems[p.index],call,demo?'h2':'h3')
      } else if (p) {
        const heading=el(preview, demo?'h2':'h3', p.kind==='fictional reply'?'Review the pickup instructions':p.kind || 'Proposed tasks',{tabindex:-1})
        if(op==='pickup_example')savedCard=heading
        // The sample already shows every original line beside its editable role.
        // Real replies can contain other context and always keep their full source open.
        if(demo && p.kind==='fictional reply'){
          el(preview,'p','Sample reply · Check the meaning of each line before saving.')
          const original=el(preview,'details','',{className:'mc-original'})
          el(original,'summary','Read the full reply')
          renderSource(original,p)
        }else{
          if(p.channel)el(preview,'p',p.channel+(p.transcribed?' · Includes your manual transcript':'')+' · Verify independently. Saving discards any attached audio.')
          renderSource(preview,p)
        }
        if(p.source_clock)el(preview,'small','Fixed Tamil phrase · AM or PM copied from the original. Confirm the day separately.')
        if (p.tamil) el(preview, 'p', p.tamil, { lang: 'ta' })
        if (p.translation_failed) el(preview,'p','Tamil wording could not be verified. Review the original steps below.',{className:'alert'})
        if (p.kind==='unclear') el(preview,'p','Confirm what the office needs before acting. No date has been assumed.')
        const ul = el(preview, 'ul')
        const fields = []
        const roleFields = []
        for (const q of p.quotes) {
          const line = el(ul,'li')
          if (p.index !== null) roleFields.push(labelStep(line,q,roleFields.length))
          else {
            const guide = p.guidance?.[fields.length]
            const label = el(line,'label')
            const keep = el(label,'input','',{type:'checkbox',checked:true})
            label.append(' Keep · '+q)
            const title = el(line,'input','',{'aria-label':'Task name '+(fields.length+1),maxlength:1200})
            title.value = q
            if (guide?.after != null) el(line,'small','After step '+(guide.after+1)+' · check the order if you drop a step.')
            if (guide?.clarify) el(line,'small','Check the condition or missing detail before acting.')
            if (guide?.values.length) el(line,'small','In this step · '+guide.values.join(' · '))
            keep.onchange = ()=>{ title.disabled = !keep.checked }
            fields.push(()=>keep.checked ? title.value : null)
          }
        }
        if (p.index === null) el(preview,'small','Each saved task keeps the full request as private context, including words you leave out here.')
        if (p.index !== null&&p.kind!=='fictional reply') {
          el(
            preview,
            'p',
            'Check each suggested label. A promise still needs confirmation. Saving clears the old reminder and keeps unresolved steps.',
          )
        }
        actionButton(preview, 'Confirm and save', () => call('accept', { preview: p.preview, ...(fields.length ? {choices:fields.map(f=>f())} : {roles:roleFields.map(s=>s.value)}) }))
        actionButton(preview, 'Discard proposal', () => call('discard'), 'light')
      }
      if (!['list','check','complete','resolve','priority','schedule','deadline','packing'].includes(op)) statusEl.scrollIntoView({ block: 'nearest' })
      if (p) preview.scrollIntoView({block:'center'})
      if(op==='edit_request'||(op==='discard'&&previousProposal?.purpose==='request')){
        const card=get('saved-'+(data.index??previousProposal.index))
        const form=card?.querySelector('.mc-compose')
        if(form){
          form.hidden=false
          form.nextElementSibling.hidden=true
          savedCard=form.querySelector('input')
        }
      }
      if(op==='approve_request')savedCard=get('saved-'+data.index)
      if(op==='discard' && previousProposal?.purpose==='question'){
        const form=get('saved-'+previousProposal.index)?.querySelector('.mc-question')
        if(form){form.open=true;savedCard=form.querySelector('input')}
      }
      if(['accept','ask'].includes(op) && previousProposal?.index!=null)savedCard=get('saved-'+previousProposal.index)
      if (['save','snapshot','add'].includes(op)) {
        const index = (op === 'save' ? getState().linked?.index : null) ?? (lastItems.length - 1)
        savedCard = get('saved-' + index)
        if(startDraft && op==='add' && demo){
          const form=savedCard?.querySelector('.mc-compose')
          if(form){
            form.hidden=false
            savedCard.querySelector('.mc-draft-start').hidden=true
          }
        }
      }
      return true
    } catch (error) {
      statusEl.textContent = error.message
      statusEl.scrollIntoView({block:'nearest'})
      return false
    } finally {
      unlock()
      working = false
      // A busy (inert) desk cannot receive keyboard focus until it is unlocked.
      if (savedCard) {
        const subject=startDraft && savedCard.querySelector('.mc-compose input')
        const review=op==='save'&&savedCard.querySelector('.mc-review-office')
        const target=subject||review||savedCard.querySelector('.mc-office-next')||savedCard
        target.focus({preventScroll:true})
        savedCard.scrollIntoView({block:'start'})
        if(review||target.classList.contains('mc-office-next'))target.scrollIntoView({block:'nearest'})
      }
    }
  }

  function matchesFilter(t) {
    if (searchQuery && ![...(t.changes||[]).map(c=>c.text),t.text,t.captured_title,t.ticket?.pending,t.reply?.source,t.deadline,t.due,
      ...(t.outstanding||[]),...(t.notices||[]).map(n=>n.source)].some(
        text=>typeof text==='string'&&text.toLowerCase().includes(searchQuery)))return false
    if (activeFilter === 'archived') return Boolean(t.archived)
    if (t.archived) return false
    if (activeFilter === 'all') return true
    if (activeFilter === 'priority') return Boolean(t.priority) && t.stage !== 'Completed'
    if (activeFilter === 'waiting') return t.stage === 'Waiting' || (active(t) && ['received','seen'].includes(t.ticket?.status))
    if (activeFilter === 'visit') return tripApplies(t)
    if (activeFilter === 'clarify') return active(t)&&actionOwner(guidance(t,todayISO()))==='Clarification needed'
    if (activeFilter === 'action') {
      if (!active(t)) return false
      return Boolean(t.ticket?.pending||t.external) || t.stage === 'Action required' || t.stage === 'Clarify' || Boolean(t.outstanding?.length)
    }
    if (activeFilter === 'completed') return t.stage === 'Completed'
    if (activeFilter.startsWith('cat:')) return (t.category || 'academic') === activeFilter.slice(4)
    return true
  }

  function nextAction(task,today){
    const hint=guidance(task,today)
    if(demo&&task.simulatedSubject&&!task.ticket&&task.stage==='Open'&&!task.reply&&
      !task.outstanding?.length&&!needsVerification(task)&&hint?.kind==='handoff'){
      return {...hint,text:'Check your approved message or try the office reply'}
    }
    if(demo&&hint?.kind==='plan'&&!task.body&&!task.reply&&!task.due&&!task.deadline&&task.stage==='Open'&&!task.ticket){
      return {...hint,text:task.privateDraft?'Finish your draft and review it':
        firstDraft(task.text).followUp?'Check your follow-up before sharing':'Write the request or set a reminder'}
    }
    return hint
  }

  function renderCards(items) {
    cancelReading()
    list.replaceChildren()
    if (!panel(items)) return
    const visible = items
      .map((t, index) => ({ t, index }))
      .filter(({ t }) => matchesFilter(t))
      .sort((a, b) => Number(Boolean(b.t.priority)) - Number(Boolean(a.t.priority)))
    if (!visible.length && items.length) {
      el(list, 'p', 'No tasks match the current search or filter.')
      return
    }
    const today=todayISO()
    const shown=new Set(visible.map(row=>row.index))
    const upcoming=brief(items,today).find(row=>shown.has(row.index))
    // For one result the next step belongs on the task itself. A jump link
    // only earns its space when there are other results to navigate past.
    const single=visible.length===1
    if (upcoming && !single && !currentProposal) {
      priority.hidden=false
      priority.classList.add('mc-focus')
      const {t,index}=upcoming
      const hint=nextAction(t,today)||upcoming.hint
      const text=el(priority,'div')
      el(text,'small','Next up · '+hint.text)
      const canDraft=demo && t.stage==='Open' && !t.ticket && !t.reply && !t.example &&
        !t.body && !t.messages?.length && !t.privateDraft && !needsVerification(t)
      el(text,'b',t.text)
      actionButton(priority,canDraft?'Continue writing':'Jump to task ↓',()=>{
        const card=get('saved-'+index)
        const start=card?.querySelector('.mc-draft-start')
        if(canDraft&&start){start.click();return}
        card?.focus({preventScroll:true})
        card?.scrollIntoView({block:'start'})
      })
    }
    visible.forEach(({ t, index }) => renderCard(t, index, single))
  }

  function renderCard(t, index, single) {
    const attach=(container,field,purpose,label)=>runtime.note?.(container,field,{purpose,target:index,version},label)
    const a = el(list, 'article','',{id:'saved-'+index,tabindex:'-1'})
    const act = async (op, data = {}) => {
      if(!await call(op, { index, ...data }))return
      // Rendering replaces the old inputs. Keep keyboard users on the same step.
      if(['check','resolve','complete','reopen','priority','category','schedule','deadline'].includes(op)){
        const card=get('saved-'+index)
        if(op==='complete')card?.querySelector('.mc-postmark')?.setAttribute('data-imprint','')
        const target=(op==='check' && card?.querySelectorAll('input[data-checklist-step]')[data.part]) || card
        if(target){
          target.focus({preventScroll:true})
          if(op==='check')target.scrollIntoView({block:'nearest'})
          else target.scrollIntoView({block:'start'})
        }else get('taskCategoryFilter')?.focus()
      }
    }
    const meta = el(a, 'div', '', { className: 'mc-meta-row' })
    badge(meta, note(t), t.stage === 'Completed' ? '' : t.stage === 'Clarify' ? 'warn' : 'muted')
    badge(meta, CATEGORY_LABELS[t.category || 'academic'] || t.category, 'muted')
    if (t.priority) badge(meta, 'Priority', 'warn')
    if (t.follow_up?.state === 'due_now' || t.follow_up?.state === 'deadline_passed') {
      badge(meta, t.follow_up.reason, 'error')
    } else if (t.follow_up?.suppressed && t.follow_up.state === 'recently_sent') {
      badge(meta, 'Marked sent <24h ago', 'muted')
    }

    el(a, 'h3', t.text)
    if(t.stage==='Completed'){
      const stamp=postmark(a,'You marked this task complete.')
      if(t.category==='academic')stamp.classList.add('mc-campus')
    }
    if(!active(t))pickupUpdates(a,t,{})
    if(active(t)){
      const hint=nextAction(t,todayISO())
      const next=el(a,'div','',{className:'mc-next'})
      if(hint){
        if(single&&!currentProposal)next.classList.add('mc-focus')
        el(next,'p',actionOwner(hint)+' · '+hint.text,{className:'mc-owner'})
      }
      if(!currentProposal){
        const canAsk=!t.carry?.some(row=>row.conflict)&&t.ticket?.version<18&&
          ['resolved','rejected','needs information'].includes(t.ticket.status)
        const editQuestion=question=>{
          const form=get('saved-'+index)?.querySelector('.mc-question')
          if(!form)return
          const input=form.querySelector('input')
          if(!input.value||confirm('Replace your draft question?')){
            input.value=question
            input.dispatchEvent(new Event('input'))
          }
          form.open=true
          input.focus()
          input.scrollIntoView({block:'center'})
        }
        const fresh=async()=>{
          if(!a.isConnected||lastItems[index]!==t)return
          const items=await freshDesk(lastItems)
          if(a.isConnected&&items)return items[index]
        }
        const compareUpdate=pickupUpdates(a,t,{attention:next,ask:canAsk?editQuestion:null,simulated:demo,save:async(op,data)=>{
          if(lastItems[index]!==t||currentProposal||!a.isConnected)return false
          const ok=await call(op,{index,...data})
          if(ok)requestAnimationFrame(()=>{
            const target=get('saved-'+index)
            if(target){
              const next=target.querySelector('.change-alert button,.mc-trip button')||target
              next.focus({preventScroll:true})
              target.scrollIntoView({block:'start'})
            }
          })
          return ok
        }})
        // The modal survives its own successful saves. Advance its reference
        // only on that exact command. Other renders still invalidate it.
        let packingTask=t
        const checkPickup=pickupCard(a,t,async packing=>{
          if(lastItems[index]!==packingTask)return {ok:false,error:'My Desk changed. Close this check and reopen your task.'}
          const ok=await call('packing',{index,packing})
          if(ok)packingTask=lastItems[index]
          return {ok,task:lastItems[index],error:statusEl.textContent,trigger:get('saved-'+index)?.querySelector('.mc-trip button')}
        },editQuestion,canAsk,(compareUpdate||hint?.kind==='steps')?next:null)
        askDesk(next,t,{fresh,checkPickup,compareUpdate,edit:canAsk||t.follow_up?.offer?editQuestion:null,
          voice:runtime.voiceQuestion?.({index,version})})
        const command=!demo&&getState?.()?.search_available?async(op,params)=>{
          if(lastItems[index]!==t||currentProposal||!a.isConnected)throw Error()
          const stamp=version
          const answer=await runtime.taskCommand(op,{index,...params},stamp)
          if(version!==stamp||lastItems[index]!==t||!a.isConnected)throw Error()
          return answer
        }:null
        returnPanel(a,t,canAsk?editQuestion:null)
        sourcePanel(a,t,{ask:canAsk?editQuestion:null,command})
      }
    }

    if (t.captured_title && t.captured_title!==t.text) el(a,'small','Saved as · '+t.captured_title)
    if (t.evidence) el(a,'small','Original words · '+t.evidence)
    if (t.context?.clarify) el(a,'p','Clarify this request before acting.')
    if (t.context?.depends_on) el(a,'p','Check first · '+t.context.depends_on)
    if (t.plan_source && t.plan_source!==t.evidence) {
      const context=el(a,'details')
      el(context,'summary','Full request')
      el(context,'blockquote',t.plan_source)
    }
    if (t.body) {
      const details = el(a, 'details')
      el(details, 'summary', 'Approved snapshot · read only')
      if(t.simulatedSubject)el(details,'strong',t.simulatedSubject)
      el(details, 'p', t.body)
      for (const f of t.facts || []) el(details, 'small', f.line + ' · “' + f.quote + '”')
    }
    if (t.messages?.length) {
      const sent = el(a, 'details')
      el(sent, 'summary', `Saved approved responses (${t.messages.length})`)
      for (const m of t.messages) {
        el(sent, 'strong', m.subject)
        el(sent, 'p', m.body)
      }
    }

    const done = !active(t)
    const firstRequest = !demo && !done && !t.body && !t.reply && !t.ticket &&
      !t.messages?.length && ['Open','Clarify'].includes(t.stage)
    function openEditor(op) {
      const s=getState()
      const source=get('source')?.value.trim()
      const custom=source && (live || !s.examples?.includes(source))
      if (s.notice_review) {
        get('noticeGate').scrollIntoView({block:'center'})
        statusEl.textContent='Resolve or set aside the current notice first.'
        return
      }
      if ((s.stage!=='input' || custom) && !confirm('Replace the current editor contents? Saved tasks will stay on your desk.')) return
      call(op,{index,revision:s.revision})
    }
    if(firstRequest)actionButton(a,'Write first request',()=>openEditor('begin'),'primary')
    function share(label, op, snapshot) {
      const panel=el(a,'div','',{className:'desk-note',hidden:true,tabindex:-1,role:'group','aria-label':label})
      // A response appends just its body to the existing office thread.
      // Its email subject stays in the student's saved copy.
      const reply=op==='share_response'
      if(reply)el(panel,'small','Reply to existing request')
      el(panel,'strong',reply?t.ticket.subject:snapshot.text)
      el(panel,'blockquote',snapshot.body)
      if(reply){
        el(panel,'small','Only your message will be added under your account name. The email subject stays private.')
      }else{
        const deadline=t.facts?.find(f=>f.role==='application_deadline')?.value
        el(panel,'small','Staff at '+account.unit+' will see your account name and this message.'+
          (deadline?' Application deadline · '+deadline+'.':'')+' Private tasks and source quotes stay with you.')
      }
      actionButton(panel,'Submit to '+account.unit,()=>act(op,{digest:snapshot.digest}),'primary')
      const open=actionButton(a,label,()=>{
        panel.hidden=false
        open.hidden=true
        panel.focus({preventScroll:true})
        panel.scrollIntoView({block:'start'})
      },'mc-review-office')
      actionButton(panel,'Back',()=>{panel.hidden=true;open.hidden=false;open.focus()},'light')
    }
    const blocked=needsVerification(t)
    if(demo && !currentProposal && !blocked && t.stage==='Open' && !t.ticket && !t.reply &&
      !t.example && !t.body && !t.messages?.length)composeLocal(a,t,index,drafts,call,!!t.privateDraft)
    if(blocked)el(a,'p','Check the notice against the approved request before sharing again.',{className:'desk-note'})
    if (t.ticket) {
      const ticket=t.ticket
      const destination=account ? 'Shared with '+ticket.unit : 'Simulated office'
      el(a,'small',destination+' · '+ticket.status+' · Revision '+ticket.version)
      if (account) {
        const timeline=el(a,'details')
        el(timeline,'summary','Shared history ('+ticket.events.length+')')
        for(const event of ticket.events){
          el(timeline,'small',when(event.time)+' · '+event.actor+' · '+event.status)
          if(event.text)el(timeline,'p',event.text)
        }
      }
      if (ticket.pending && !done) {
        el(a,'blockquote',ticket.pending)
        runtime.readIn?.(a,ticket.pending,'reply')
        actionButton(a,'Review office checklist',()=>act('suggest',{text:ticket.pending}))
        if(live)actionButton(a,'Share reply with Sarvam for analysis',()=>act('suggest',{ai:true,text:ticket.pending}),'light')
      } else if (account && !done) {
        const last=t.messages?.at(-1)
        if (ticket.status==='needs information') {
          if (!blocked && last && !last.shared && last.in_reply_to===ticket.version) share('Review response for office','share_response',last)
          else el(a,'p','The office needs more information. Open a response draft, review it and save your approval here.')
        } else if (['resolved','rejected'].includes(ticket.status)) {
          actionButton(a,'Reopen with office',()=>{
            if(confirm('Return the request to '+ticket.unit+' for review?'))act('reopen_ticket')
          },'light')
        } else el(a,'p','Waiting for the office. Refresh My Desk to check for replies.')
      }
      if(!blocked && !done && !ticket.pending && ticket.version<18 &&
          (t.follow_up?.offer||['resolved','rejected','needs information'].includes(ticket.status))
          && !(currentProposal?.purpose==='question' && currentProposal.index===index)){
        askPanel(a,t,act,drafts,index,attach)
      }
      if (!account) actionButton(a,'View Office Desk',()=>selectView('Office Desk'),'light')
    } else if (!done && !blocked && t.body && t.digest) {
      if (account){
        if(!t.link?.active&&!t.external)share('Review office submission','submit_ticket',t)
        if(!(t.external&&currentProposal?.channel&&currentProposal.index===index)){
          runtime.link?.(a,t,act,{index,version},drafts)
        }
      }
      else if(!currentProposal){
        if(t.simulatedSubject)el(a,'strong','Approved · '+t.simulatedSubject)
        actionButton(a,'Submit to simulated office →',()=>act('submit_ticket',{digest:t.digest}))
        if(t.simulatedSubject)actionButton(a,'Edit approved message',()=>act('edit_request',{digest:t.digest}),'light mc-edit-approved')
        if(demo && t.stage==='Open' && !t.reply && !t.outstanding?.length && !t.messages?.length){
          const stamp=version
          publicShare(a,()=>{
            if(working||currentProposal||view!=='My Desk'||version!==stamp)throw Error('Refresh My tasks.')
            return runtime.draftForApp(index,stamp,t)
          })
        }
      }
    }
    if(t.notices?.length){
      const saved=el(a,'details')
      el(saved,'summary','Saved notices ('+t.notices.length+')')
      for(const n of t.notices){
        el(saved,'small',n.channel+' · '+when(n.time))
        el(saved,'blockquote',n.source,{dir:'auto'})
      }
    }
    if (t.outstanding?.length) {
      revisionPanel(a,t)
      const box = el(a, 'div', '', { className: 'mc-outstanding' })
      el(box, 'strong', t.carry?.some(row=>row.channel)?'Outstanding requirements':'Unresolved items from earlier replies')
      t.outstanding.forEach((q, part) => {
        const row = el(box, 'div', '', { className: 'mc-meta-row' })
        el(row, 'span', currentStep(t,q,t.carry?.[part]))
        const earlier=earlierSource(t,part)
        if(earlier){
          const why=el(row,'details')
          el(why,'summary',roles[earlier.role]+' · '+(sourceLabel(earlier,q)||earlier.channel||'source'))
          renderSource(why,earlier)
        }
        if (!done) actionButton(row, earlier?.conflict?'I verified this detail':'Mark resolved', () => act('resolve', { part }), 'light')
        if(!done){
          const prompt=el(row,'div','',{hidden:true,className:'mc-supersede'})
          el(prompt,'p','Did a later instruction replace this step? Keep it in your history without marking it done.')
          const change=actionButton(prompt,'Confirm replacement',()=>act('resolve',{part,decision:'superseded'}))
          actionButton(prompt,'Keep open',()=>{prompt.hidden=true;start.hidden=false;start.focus()},'light')
          const start=actionButton(row,'Superseded',()=>{start.hidden=true;prompt.hidden=false;change.focus()},'light')
        }
      })
    }

    if (t.reply) {
      const line=el(a,'div','',{className:'mc-progress-head'})
      el(line,'strong',t.stage==='Clarify'?'Needs clarification':'Your checklist')
      const total=t.reply.quotes.length
      const checked=t.checked.filter(Boolean).length
      el(line,'span',checked+' of '+total+' done')
      el(a,'progress','',{max:total,value:checked,'aria-label':'Checklist progress'})
      const source=el(a,'details')
      if(t.reply.channel)el(a,'small',t.reply.channel+(t.reply.transcribed?' · Includes your typed transcript':''))
      el(source,'summary',unverified(t.reply)?'Check who wrote what':'Original reply · '+t.reply.kind)
      renderSource(source,t.reply)
      if (t.reply.translation_failed) el(a,'small','Tamil summary withheld. Check the original reply.')
      const updated=Boolean(t.reply.move||pendingMove(t))
      if(updated){
        if(active(t))el(a,'small','The pickup update affects this reply. Compare the originals before leaving.')
        else el(source,'small','This was the original reply. See Pickup updates for the change history.')
      }
      if(!updated&&!unverified(t.reply)&&!t.ticket?.pending&&!t.external?.pending){
        if(!done&&!blocked)readingGuide(a,t.reply.source)
        runtime.readIn?.(a,t.reply.source,'reply')
      }
      if (t.reply.tamil && !t.reply.translation_failed&&!updated){
        if(t.reply.source_clock)el(a,'small','Fixed Tamil phrase · Time copied from the original.')
        el(a, 'p', t.reply.tamil, { lang: 'ta' })
        readOnDevice(a,t.reply.tamil,'ta')
      }
      if(t.reply.roles?.some(r=>['status','promise','estimate'].includes(r)))el(a,'small','Check a reported outcome before ticking it.')
      if (t.stage === 'Clarify') {
        el(a, 'p', 'Ask which details are needed and when. Verify before marking resolved.')
      }
      if(!done)guidePanel(a,t)
      t.reply.quotes.forEach((q, part) => {
        const l = el(a, 'label')
        const box = el(l, 'input', '', { type: 'checkbox', 'data-checklist-step':true })
        box.checked = Boolean(t.checked?.[part])
        box.disabled = done || t.stage === 'Waiting'||Boolean(pendingMove(t))
        box.onchange = () => {
          box.checked = !box.checked
          act('check', { part })
        }
        l.className = 'mc-step'
        const role=t.reply.roles?.[part]
        const condition=role==='condition'
        const prefix=condition?(box.checked?'Checked':'Check'):(box.checked?'Done':'To do')
        const words=el(l,'span',prefix+' · '+currentStep(t,q,t.reply),{dir:'auto'})
        if(condition&&!done&&!box.checked)el(words,'small','Tick when you’ve done this or confirmed it doesn’t apply.')
        if(roles[role])el(words,'small',roles[role],{className:'mc-role'})
        const origin=sourceLabel(t.reply,q)
        if(origin)el(words,'small',origin)
      })
    }

    if (!done) {
      const ready = !pendingMove(t) && !t.external && !t.ticket?.pending && !t.outstanding?.length && (!t.checked || t.checked.every(Boolean))
      const today = todayISO()
      if (t.due) {
        el(a, 'p', (t.due <= today ? 'Follow up now · ' : 'Next check · ') + t.due)
      }
      if (t.deadline) {
        el(a, 'small', (t.deadline < today ? 'Deadline passed · ' : 'Deadline · ') + t.deadline)
      }
      const todo=checklist(t)
      if((t.body||todo.length) && !t.ticket?.pending && !t.external){
        actionButton(a,todo.length?'Take checklist with me':'At the counter',e=>openVisit(t,e.currentTarget),'light')
      }
      const hint=guidance(t,today)
      const pickup=hint?.reviewDate||(!hint?.promised?.elapsed&&hint?.promised)
      if(hint?.suggested || pickup) {
        const offer=el(a,'div','',{className:'mc-offer'})
        const explanation=el(offer,'div')
        const proposed=pickup?.suggested||hint.suggested
        const display=stamp=>new Intl.DateTimeFormat('en-IN',{
          day:'numeric',month:'short',year:'numeric',timeZone:'UTC',
        }).format(new Date(stamp+'T00:00:00Z'))
        el(explanation,'strong','Check back on '+display(proposed)+'?')
        if(pickup){
          const why=el(explanation,'details','',{className:'mc-reason'})
          el(why,'summary',(hint.promised?'One day after ':'One day before ')+display(pickup.date)+' · see reply')
          el(why,'div','“'+pickup.source+'”')
          if(t.reply?.move?.slot===pickup.source)el(why,'strong','You confirmed the new counter · '+t.reply.move.to)
        }else el(explanation,'div','One day before the deadline')
        actionButton(offer,'Review date',()=>{
          dates.open=true
          date.value=proposed
          hintText.textContent='Check the date, then save the reminder. No calendar event has been added.'
          date.focus()
        },'light')
      }
      const dates=el(a,'details','',{className:'mc-disclosure'})
      el(dates,'summary',t.due?'Change reminder or deadline':'Set a reminder or deadline')
      dates.open=t.stage==='Waiting' && !t.ticket?.pending && !t.due
      const hintText=el(dates,'small',t.due?'Changes here cannot update a copy in your calendar.':'',{role:'status'})
      const timing = el(dates,'div','',{className:'mc-timing'})
      const dateLabel = el(timing, 'label', 'Check again on ')
      const date = el(dateLabel, 'input', '', { type: 'date' })
      date.value = t.due || ''
      actionButton(timing, 'Save reminder date', () =>
        date.value ? act('schedule', { text: date.value }) : date.focus(),
      )
      if (t.due) {
        actionButton(dates, 'Cancel reminder', () => act('schedule'), 'light')
        actionButton(a, 'Download reminder', ()=>{
          try{
            downloadText(reminder(t.due,t.reminder),'follow-up.ics','text/calendar')
            statusEl.textContent='Calendar file prepared. Import it yourself. Check any earlier calendar copy if you reschedule or cancel.'
          }catch{
            statusEl.textContent='Cannot prepare this file. Cancel the reminder and save a new date.'
          }
        },'light')
      }

      const dlLabel = el(timing, 'label', 'Task deadline ')
      const dl = el(dlLabel, 'input', '', { type: 'date' })
      dl.value = t.deadline || ''
      actionButton(timing, 'Save deadline', () => act('deadline', { text: dl.value || '' }), 'light')

      if (!demo && !firstRequest && !t.ticket?.pending && !t.external) {
        actionButton(
          a,
          t.reply && t.stage !== 'Waiting' ? 'Open response draft' : 'Open follow-up draft',
          () => openEditor('prepare'),
          'light',
        )
      }
      if (t.stage !== 'Waiting' && ready && !(account && t.ticket)) actionButton(a, demo?'Simulate waiting':'I sent it · waiting', () => act('waiting'),demo?'mc-secondary':'')
      if (t.stage === 'Waiting' && !t.ticket && !t.external) {
        const follow = el(a, 'details')
        el(follow, 'summary', 'Follow-up suggestion')
        el(follow, 'p', 'Could you please update me on my earlier request regarding “' + t.text + '”?')
        el(follow, 'small', 'Suggestion only. Review in the request editor before sending.')
      }
      if(!t.ticket?.pending && !t.external){
        const form=el(a,'details','',{className:'mc-disclosure'})
        el(form,'summary',t.reply?'Add another reply':'Paste a reply')
        form.open=(t.stage==='Waiting' && !t.ticket) || drafts.has('reply'+index)
        const replyLabel = el(form, 'label', 'Office reply · one line per manual step')
        const reply = el(replyLabel, 'textarea', '', {maxlength:1200,rows:3})
        reply.value = drafts.get('reply'+index) || ''
        reply.oninput = ()=>drafts.set('reply'+index,reply.value)
        attach(form,reply,'reply','Use a voice note')
        const suggest=ai=>reply.value.trim()?act('suggest',{ai,text:reply.value}):reply.focus()
        actionButton(form,'Preview manual checklist',()=>suggest(false),'light')
        if(live) actionButton(form,'Share reply with Sarvam for analysis',()=>suggest(true))
      }
      const officeClosed = !t.ticket || ['resolved','rejected'].includes(t.ticket.status) ||
        (!account && t.ticket.status==='needs information')
      if (ready && officeClosed && !t.link?.active) actionButton(a, 'Complete task', () => act('complete'),demo&&!t.reply?'mc-secondary':'')
    } else {
      actionButton(a,'Reopen task',()=>act('reopen'))
      actionButton(a, t.archived ? 'Unarchive' : 'Archive', () => act('archive'), 'light')
    }

    // Keep the reviewed handoff in front. A first-time visitor can still find
    // reminders, the counter card and manual replies without taking a role.
    if(demo&&t.simulatedSubject&&!t.ticket&&!t.reply&&!blocked&&!done&&!t.outstanding?.length&&
        !t.notices?.length&&!t.due&&!t.deadline&&t.stage==='Open'&&!currentProposal){
      const edit=a.querySelector('.mc-share')||a.querySelector('.mc-edit-approved')
      if(edit){
        const extra=el(null,'details','',{className:'mc-other-options'})
        el(extra,'summary','Reminders, manual replies and completion')
        while(edit.nextElementSibling)extra.append(edit.nextElementSibling)
        if(drafts.has('reply'+index))extra.open=true
        a.append(extra)
      }
    }
    resourcePanel(a,t,demo,done?()=>{}:attach)
    if (t.history?.length) {
      const history = el(a, 'details')
      el(history, 'summary', `History (${t.history.length})`)
      for (const event of t.history) {
        el(history, 'p', new Date(event.time * 1000).toLocaleString() + ' · ' + activityLabel(event.event))
        if(event.channel)el(history,'small',event.channel)
        if(event.evidence)el(history,'blockquote',(event.done===false?'Reopened · ':'')+event.evidence)
      }
      for(const reply of t.prior||[]){
        if(reply.channel)el(history,'small',reply.channel)
        renderSource(history,reply)
      }
    }
    const manage=el(a,'details','',{className:'mc-disclosure'})
    el(manage,'summary','Manage task')
    if(!done){
      const category=el(el(manage,'label','Private category'),'select')
      for(const {id,label} of CATEGORIES)el(category,'option',label,{value:id})
      category.value=t.category||'academic'
      actionButton(manage,'Save category',()=>act('category',{category:category.value}),'light')
      actionButton(manage,t.priority?'Remove priority':'Set priority',()=>act('priority'),'light')
      actionButton(manage,'Cancel task',()=>{if(confirm(t.external||t.link?'Cancel this task, revoke access and discard any unreviewed reply and audio?':'Cancel this task and clear its reminder?'))act('cancel')},'light')
    }
    actionButton(manage, 'Delete task', () => {
      if (confirm(t.external?'Delete this task and the unverified reply?':account && t.ticket ? 'Delete this task and remove the office record?' : 'Delete this saved task?')) act('delete')
    },'mc-remove')
  }

  desk.hidden = false
  const track = get('track')
  if (track) track.hidden = runtime.mode === 'demo'
  let loading
  desk.ontoggle = () => {
    if (desk.open && !working && !currentProposal) loading=call('list')
  }
  const refresh = get('refreshTasks')
  if (refresh) refresh.onclick = () => call('list')
  const split = get('taskSplit')
  if (split) {
    split.hidden = !live
    split.onclick = () => call('plan', { ai: true, text: capture.value })
  }
  const addBtn = get('taskAdd')
  const draftBtn = get('taskDraft')
  if (draftBtn && demo) draftBtn.onclick = () => {
    if (!capture.value.trim()) {
      get('emptyTip').hidden=false
      capture.focus()
      return
    }
    const category=firstDraft(capture.value).kind==='reimbursement'?'finance':'academic'
    call('add', {text:capture.value,category}, true)
  }
  if (addBtn) addBtn.onclick = () => call('add', { text: capture.value })
  const linesBtn = get('taskLines')
  if (linesBtn) linesBtn.onclick = () => call('lines', { text: capture.value })
  const fromSource = get('fromSource')
  if (fromSource) {
    fromSource.onclick = () => {
      capture.value = get('source')?.value || ''
      capture.focus()
    }
  }
  if (track) {
    track.onclick = async () => {
      if (!getState().approved) return
      const digest = getState().digest
      desk.open = true
      await call('list')
      if (getState().approved && digest === getState().digest && await call('save', { digest })) {
        track.disabled = true
        track.textContent = 'Saved to My Desk'
        if(account && get('officeHint'))get('officeHint').textContent='This copy is on My Desk. Check the task for its sharing status.'
        statusEl.textContent = 'Saved to My Desk. No message sent.'
      }
      desk.scrollIntoView({block:'nearest'})
    }
  }
  const erase = get('eraseTasks')
  if (erase) {
    erase.onclick = () => {
      if (confirm(account ? 'Permanently delete all your tasks and their office records?' : 'Permanently delete all saved tasks in this browser?')) call('erase')
    }
  }
  const ready = (desk.open || desk.tagName !== 'DETAILS') ? call('list') : null
  async function reviewLines(lines) {
    if (working) return
    if (desk.tagName==='DETAILS' && !desk.open) {
      desk.open=true
      await new Promise(resolve=>desk.addEventListener('toggle',resolve,{once:true}))
      if (loading) await loading
    }
    selectView('My Desk')
    await call('lines',{text:lines.join('\n')})
  }
  async function reviewNotice(destination,ref){
    if(working)return
    destination.replaceChildren()
    if(currentProposal){
      el(destination,'p','Finish or discard the current proposal in My Desk first.')
      return
    }
    // The target is selected against this exact version. A desk refresh must
    // never silently redirect a notice to another item at the same index.
    if(!await call('list'))return
    const stamp=version
    const available=lastItems.map((t,index)=>({t,index})).filter(({t})=>
      active(t)&&!t.ticket?.pending&&!t.external&&!t.link?.active)
    if(!available.length){
      el(destination,'p','Save an open task in My Desk or review pending replies first.')
      return
    }
    pickTask(destination,available,async index=>{
      if(working)return
      if(desk.tagName==='DETAILS'&&!desk.open){
        desk.open=true
        await new Promise(resolve=>desk.addEventListener('toggle',resolve,{once:true}))
        if(loading)await loading
      }
      if(version!==stamp||currentProposal){
        destination.textContent='The desk changed. Choose the request again.'
        return
      }
      selectView('My Desk')
      await call('notice_steps',{index,preview:ref})
    })
  }
  async function pickupExample(text){
    if(!demo||working)return
    if(currentProposal){
      preview.scrollIntoView({block:'center'})
      preview.querySelector('h2,h3')?.focus()
      return
    }
    if(!await call('list'))return
    const index=lastItems.findIndex(t=>t.example==='pickup')
    if(index<0)await call('pickup_example',{text})
    else{
      showTask(index)
      if(lastItems[index].archived){
        get('taskCategoryFilter').value='archived'
        get('taskCategoryFilter').dispatchEvent(new Event('change'))
        get('saved-'+index)?.focus()
      }else if(lastItems[index].stage==='Open'&&!lastItems[index].reply)await call('suggest',{index,text})
    }
  }
  return { ready, refresh: () => call('list'), snapshot: story => call('snapshot',{story}), selectView, reviewLines, reviewNotice, pickupExample }
}
