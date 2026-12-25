// Canonical unified Pending Desk, Capabilities, Workflows and Notice UI components.
// Safe DOM creation only (textContent / attributes). Never interprets untrusted text as HTML.
import {
  CATEGORIES,
  CATEGORY_LABELS,
  actionButton,
  badge,
  downloadText,
  el,
  todayISO,
} from './model.mjs'

export function renderCapabilities(container, data) {
  if (!container || !data) return
  container.replaceChildren()
  const grid = el(container, 'div', '', { className: 'mc-cap-grid' })
  const products = data.products || {}
  const labels = {
    saaras: 'Saaras v4 (STT)',
    sarvam_105b: 'Sarvam 105B (LLM)',
    bulbul: 'Bulbul v3 (TTS)',
    document_ai: 'Document AI',
    mayura: 'Mayura (Translate)',
    prism: 'Prism (System-1)',
  }
  for (const [key, info] of Object.entries(products)) {
    const card = el(grid, 'div', '', { className: 'mc-cap-card' })
    el(card, 'strong', labels[key] || key)
    const liveVerified = Boolean(info.verified_live)
    const tone =
      info.status === 'live-configured' || info.status === 'gated-authorized'
        ? ''
        : liveVerified
          ? 'muted'
          : 'warn'
    badge(card, info.status, tone)
    el(card, 'small', info.role || '')
    el(
      card,
      'small',
      liveVerified ? 'Live-verified previously' : 'Offline contract / fallback only',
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

export function renderNoticeAnalysis(container, payload) {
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
  badge(head, notice.engine || 'local-parser', notice.live_inference ? '' : 'muted')
  if (hasInjection) {
    el(
      box,
      'p',
      'Prompt-injection warning (treated strictly as untrusted text, never executed): ' +
        notice.prompt_injection_warnings.join('; '),
    )
  }
  if (hasConflicts) {
    el(box, 'p', 'Conflicts detected against your confirmed request. Choose which date applies:')
    const ul = el(box, 'ul')
    for (const c of comparison.conflicts) {
      el(
        ul,
        'li',
        `${c.label}: your request has “${c.request_quote}” (${c.request_value}) vs notice “${c.notice_quote}” (${c.notice_value}).`,
      )
    }
  }
  if (notice.missing_years?.length) {
    el(
      box,
      'p',
      'Missing year (will not guess): ' + notice.missing_years.join(', '),
    )
  }
  if (notice.deadlines?.length) {
    el(box, 'strong', 'Deadlines found')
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
    el(box, 'strong', 'Required documents checklist')
    const ul = el(box, 'ul')
    for (const r of notice.requirements) {
      el(ul, 'li', `${r.item} — “${r.quote}”`)
    }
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
  badge(row, advisory.model || 'deterministic', advisory.overall === 'clear' ? '' : 'warn')
  el(
    box,
    'p',
    advisory.overall === 'clear'
      ? 'No added promises, guarantees or attachment cues detected. Review remaining wording yourself.'
      : 'Flagged claim or attachment wording. Confirm whether you actually meant this before approving.',
  )
}

export function mountUnifiedDesk({ runtime, getState, onPrepared }) {
  const get = id => document.getElementById(id)
  const desk = get('taskDesk')
  const list = get('tasks')
  const preview = get('proposal')
  const capture = get('capture')
  const statusEl = get('taskStatus')
  if (!desk || !list || !preview || !capture || !statusEl) return null

  const live = runtime.live
  let version = 0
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
      placeholder: 'Search saved tasks',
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
    el(catSelect, 'option', 'Completed', { value: 'completed' })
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

  async function call(op, data = {}) {
    if (working) return
    working = true
    desk.inert = true
    statusEl.textContent = 'Checking…'
    preview.replaceChildren()
    try {
      const result = await runtime.taskCommand(op, data, version)
      version = result.version ?? version
      if (op === 'prepare' && onPrepared) {
        await onPrepared(result)
        statusEl.textContent = 'Linked draft opened in the editor for fresh review.'
        return
      }
      lastItems = result.items || []
      renderCards(lastItems)
      if (['add', 'accept', 'erase'].includes(op)) capture.value = ''
      const p = result.proposal
      statusEl.textContent = p
        ? 'Check against the original before saving.'
        : lastItems.length + ' saved · Nothing sent'
      if (p) {
        el(preview, 'h3', p.kind || 'Proposed tasks')
        el(preview, 'blockquote', p.source)
        if (p.tamil) el(preview, 'p', p.tamil, { lang: 'ta' })
        const ul = el(preview, 'ul')
        for (const q of p.quotes) el(ul, 'li', q)
        if (p.index !== null) {
          el(
            preview,
            'p',
            'Accepting this reply clears the old reminder and keeps any unresolved previous items.',
          )
        }
        actionButton(preview, 'Confirm and save', () => call('accept', { preview: p.preview }))
        actionButton(preview, 'Discard proposal', () => call('discard'))
      }
      if (op !== 'list') statusEl.scrollIntoView({ block: 'nearest' })
    } catch (error) {
      statusEl.textContent = error.message
    } finally {
      desk.inert = false
      working = false
    }
  }

  function matchesFilter(t) {
    if (searchQuery && !String(t.text || '').toLowerCase().includes(searchQuery)) return false
    if (activeFilter === 'all') return !t.archived
    if (activeFilter === 'priority') return Boolean(t.priority) && t.stage !== 'Completed'
    if (activeFilter === 'waiting') return t.stage === 'Waiting'
    if (activeFilter === 'action') {
      return t.stage === 'Action required' || t.stage === 'Clarify' || Boolean(t.outstanding?.length)
    }
    if (activeFilter === 'completed') return t.stage === 'Completed'
    if (activeFilter.startsWith('cat:')) return (t.category || 'academic') === activeFilter.slice(4)
    return true
  }

  function renderCards(items) {
    list.replaceChildren()
    const visible = items
      .map((t, index) => ({ t, index }))
      .filter(({ t }) => matchesFilter(t))
      .sort((a, b) => Number(Boolean(b.t.priority)) - Number(Boolean(a.t.priority)))
    if (!visible.length && items.length) {
      el(list, 'p', 'No tasks match the current search or filter.')
      return
    }
    visible.forEach(({ t, index }) => renderCard(t, index))
  }

  function renderCard(t, index) {
    const a = el(list, 'article')
    const act = (op, data = {}) => call(op, { index, ...data })
    const meta = el(a, 'div', '', { className: 'mc-meta-row' })
    badge(meta, t.stage, t.stage === 'Completed' ? '' : t.stage === 'Clarify' ? 'warn' : 'muted')
    badge(meta, CATEGORY_LABELS[t.category || 'academic'] || t.category, 'muted')
    if (t.priority) badge(meta, 'Priority', 'warn')
    if (t.follow_up?.state === 'due_now' || t.follow_up?.state === 'deadline_passed') {
      badge(meta, t.follow_up.reason, 'error')
    } else if (t.follow_up?.suppressed && t.follow_up.state === 'recently_sent') {
      badge(meta, 'Sent <24h ago', 'muted')
    }

    el(a, 'h3', t.text)

    if (t.body) {
      const details = el(a, 'details')
      el(details, 'summary', 'Approved snapshot · read only')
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

    const done = t.stage === 'Completed'
    if (t.outstanding?.length) {
      const box = el(a, 'div', '', { className: 'mc-outstanding' })
      el(box, 'strong', 'Unresolved items from earlier replies')
      t.outstanding.forEach((q, part) => {
        const row = el(box, 'div', '', { className: 'mc-meta-row' })
        el(row, 'span', q)
        if (!done) actionButton(row, 'Mark resolved', () => act('resolve', { part }), 'light')
      })
    }

    if (t.reply) {
      el(a, 'p', 'Reply · ' + t.reply.kind)
      el(a, 'blockquote', t.reply.source)
      if (t.reply.tamil) el(a, 'p', t.reply.tamil, { lang: 'ta' })
      if (t.stage === 'Clarify') {
        el(a, 'p', 'Ask which details are needed and when. Verify before marking resolved.')
      }
      t.reply.quotes.forEach((q, part) => {
        const l = el(a, 'label')
        const box = el(l, 'input', '', { type: 'checkbox' })
        box.checked = Boolean(t.checked?.[part])
        box.disabled = done || t.stage === 'Waiting'
        box.onchange = () => {
          box.checked = !box.checked
          act('check', { part })
        }
        l.append(' Resolved · ' + q)
      })
    }

    if (!done) {
      const ready = !t.outstanding?.length && (!t.checked || t.checked.every(Boolean))
      const today = todayISO()
      if (t.due) {
        el(a, 'p', (t.due <= today ? 'Follow up now · ' : 'Next check · ') + t.due)
      }
      if (t.deadline) {
        el(a, 'small', (t.deadline < today ? 'Deadline passed · ' : 'Deadline · ') + t.deadline)
      }
      const dateLabel = el(a, 'label', 'Check again on ')
      const date = el(dateLabel, 'input', '', { type: 'date' })
      date.value = t.due || ''
      actionButton(a, 'Save reminder date', () =>
        date.value ? act('schedule', { text: date.value }) : date.focus(),
      )
      if (t.due) actionButton(a, 'Cancel reminder', () => act('schedule'))

      const dlLabel = el(a, 'label', 'Task deadline ')
      const dl = el(dlLabel, 'input', '', { type: 'date' })
      dl.value = t.deadline || ''
      actionButton(a, 'Save deadline', () => act('deadline', { text: dl.value || '' }), 'light')

      actionButton(a, t.priority ? 'Remove priority' : 'Set priority', () => act('priority'), 'light')
      if (runtime.mode !== 'demo') {
        actionButton(
          a,
          t.reply && t.stage !== 'Waiting' ? 'Open response draft' : 'Open follow-up draft',
          () => call('prepare', { index, revision: getState().revision }),
          'light',
        )
      }
      if (t.stage !== 'Waiting' && ready) actionButton(a, 'I sent it · waiting', () => act('waiting'))
      if (t.stage === 'Waiting') {
        const follow = el(a, 'details')
        el(follow, 'summary', 'Follow-up suggestion')
        el(follow, 'p', 'Could you please update me on my earlier request regarding “' + t.text + '”?')
        el(follow, 'small', 'Suggestion only. Review in the request editor before sending.')
      }
      const replyLabel = el(a, 'label', 'Office reply · one line per manual step')
      const reply = el(replyLabel, 'textarea', '', { maxlength: '1200' })
      actionButton(a, 'Preview manual checklist', () => act('suggest', { text: reply.value }))
      if (live) {
        actionButton(a, 'Share reply with Sarvam for analysis', () =>
          act('suggest', { ai: true, text: reply.value }),
        )
      }
      if (ready) actionButton(a, 'Complete task', () => act('complete'))
    } else {
      actionButton(a, t.archived ? 'Unarchive' : 'Archive', () => act('archive'), 'light')
    }

    if (t.history?.length) {
      const history = el(a, 'details')
      el(history, 'summary', `History (${t.history.length})`)
      for (const event of t.history) {
        el(history, 'p', new Date(event.time * 1000).toLocaleString() + ' · ' + event.event)
      }
      for (const reply of t.prior || []) el(history, 'blockquote', reply.source)
    }
    actionButton(a, 'Delete task', () => {
      if (confirm('Delete this saved task?')) act('delete')
    })
  }

  desk.hidden = false
  const track = get('track')
  if (track) track.hidden = runtime.mode === 'demo'
  desk.ontoggle = () => {
    if (desk.open && !working) call('list')
  }
  const refresh = get('refreshTasks')
  if (refresh) refresh.onclick = () => call('list')
  const split = get('taskSplit')
  if (split) {
    split.hidden = !live
    split.onclick = () => call('plan', { ai: true, text: capture.value })
  }
  const addBtn = get('taskAdd')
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
      if (getState().approved && digest === getState().digest) await call('save', { digest })
      desk.scrollIntoView()
    }
  }
  const erase = get('eraseTasks')
  if (erase) {
    erase.onclick = () => {
      if (confirm('Permanently delete all saved tasks in this browser?')) call('erase')
    }
  }
  return { refresh: () => call('list') }
}
