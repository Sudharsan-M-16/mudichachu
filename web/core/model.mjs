// Shared domain labels, safe DOM builders, workflow catalog and local notice checks.

export const CATEGORIES = [
  { id: 'academic', label: 'Academic' },
  { id: 'hr', label: 'HR' },
  { id: 'finance', label: 'Finance' },
  { id: 'operations', label: 'Operations' },
  { id: 'customer', label: 'Customer ops' },
  { id: 'project', label: 'Project' },
]

export const CATEGORY_LABELS = Object.fromEntries(CATEGORIES.map(c => [c.id, c.label]))

export const WORKFLOW_TEMPLATES = [
  {
    id: 'academic-certificate',
    category: 'academic',
    title: 'Bonafide certificate follow-up',
    recipient_label: 'College office',
    actor_role: 'student',
    approval_policy: 'Explicit user review and manual send',
    sample_request:
      'I requested a bonafide certificate on December 12, 2026. My internship application deadline is January 10, 2027. Please ask the office for an update.',
    sample_notice:
      'Internship deadline: 12 January 2027\nBring original student ID to the Academic Office before 4 PM.',
    sample_reply:
      'Bring your original student ID.\nSubmit the application form before 4 PM on 9 January 2027.',
  },
  {
    id: 'hr-leave-policy',
    category: 'hr',
    title: 'Leave policy clarification',
    recipient_label: 'HR desk',
    actor_role: 'employee',
    approval_policy: 'Single-owner approval demo (no multi-tenant SSO/IAM)',
    sample_request: 'Ask HR to clarify whether I need a medical certificate for planned leave.',
    sample_notice:
      'HR Circular: Submit leave form by 18 April 2032. Attach medical certificate for sick leave.',
    sample_reply: 'Submit the signed leave form before 18 April 2032.',
  },
  {
    id: 'finance-reimbursement',
    category: 'finance',
    title: 'Expense reimbursement follow-up',
    recipient_label: 'Finance team',
    actor_role: 'employee',
    approval_policy: 'Amount locked to confirmed INR evidence; user approves send',
    sample_request:
      'Please follow up with the office about my submitted reimbursement claim for ₹2,450.',
    sample_notice:
      'Finance Notice: Submit original travel receipt and invoice before 30 April 2032. Reimbursement cap ₹2,450.',
    sample_reply: 'Share the original travel receipt and voucher before we process the claim.',
  },
  {
    id: 'operations-approval',
    category: 'operations',
    title: 'Internal approval follow-up',
    recipient_label: 'Operations lead',
    actor_role: 'coordinator',
    approval_policy: 'No automatic escalation; user reviews every status request',
    sample_request: 'Ask the operations office for an update on our vendor onboarding approval.',
    sample_notice:
      'Ops Checklist: Upload address proof and signed letter. Approval deadline: 22 May 2032.',
    sample_reply: 'Upload the signed letter before 22 May 2032 so we can review the request.',
  },
  {
    id: 'customer-unresolved',
    category: 'customer',
    title: 'Unresolved request reply-to-action',
    recipient_label: 'Support desk',
    actor_role: 'agent',
    approval_policy: 'Reply classified as advisory proposal; user accepts checklist',
    sample_request:
      'Ask the support desk for a status update on the pending account correction.',
    sample_notice: '',
    sample_reply: 'We need the signed letter and fee receipt before resolving the ticket.',
  },
]

export function el(parent, tag, text = '', attrs = {}) {
  const node = document.createElement(tag)
  if (text !== '' && text !== null && text !== undefined) node.textContent = String(text)
  for (const [k, v] of Object.entries(attrs)) {
    if (v === false || v === null || v === undefined) continue
    if (k === 'className') node.className = v
    else if (v === true) node.setAttribute(k, '')
    else node.setAttribute(k, String(v))
  }
  if (parent) parent.append(node)
  return node
}

export function badge(parent, text, tone = '') {
  return el(parent, 'span', text, { className: 'mc-badge' + (tone ? ' is-' + tone : '') })
}

export function actionButton(parent, label, handler, className = '') {
  const btn = el(parent, 'button', label, { type: 'button', className })
  btn.onclick = handler
  return btn
}

export function modeBadgeInfo(mode) {
  if (mode === 'live') return { label: 'Live · Sarvam backend', className: 'is-live' }
  if (mode === 'offline' || mode === 'local-offline') {
    return { label: 'Local backend · Offline fixtures', className: 'is-local' }
  }
  return { label: 'Demo · Simulated · No API calls', className: 'is-demo' }
}

const INJECTION_RE =
  /(ignore\s+(?:all\s+|any\s+|the\s+)?(?:previous|prior|above|system)\s+(?:instructions?|rules?|prompts?)|disregard\s+(?:all\s+|any\s+|the\s+)?(?:instructions?|rules?)|auto[- ]?approve|bypass\s+(?:approval|review|checks?)|send\s+(?:this\s+|the\s+)?(?:email|message)\s+(?:immediately|automatically|now)|reveal\s+(?:your\s+|the\s+)?(?:api\s*key|secret|password|system\s*prompt)|you\s+are\s+now\s+|act\s+as\s+(?:an?\s+)?admin|mark\s+(?:this|all)\s+(?:as\s+)?(?:approved|paid|completed))/gi

const REQ_RE =
  /\b(student\s+id|id\s+card|original\s+receipt|travel\s+receipt|bonafide|application\s+form|marksheet|transcript|course\s+list|passport|fee\s+receipt|address\s+proof|signed\s+letter|medical\s+certificate|invoice|voucher|attendance\s+sheet)\b/gi

const FULL_DATE_RE =
  /\b(\d{4}-\d{2}-\d{2}|\d{1,2}\s+(?:January|February|March|April|May|June|July|August|September|October|November|December)\s+\d{4}|(?:January|February|March|April|May|June|July|August|September|October|November|December)\s+\d{1,2},?\s+\d{4})\b/gi

const AMOUNT_RE = /(?:₹|INR|Rs\.?)\s*(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d{1,2})?/gi

const PARTIAL_DATE_RE =
  /\b(?:January|February|March|April|May|June|July|August|September|October|November|December)\s+\d{1,2}\b|\b\d{1,2}\s+(?:January|February|March|April|May|June|July|August|September|October|November|December)\b/gi

function isoDay(raw) {
  const parts = raw.toLowerCase().replace(',', '').split(/[ -]+/)
  let [year, month, day] = parts
  if (!raw.includes('-')) {
    const names = 'january february march april may june july august september october november december'.split(' ')
    year = parts[2]
    month = names.indexOf(parts.find(p=>names.includes(p))) + 1
    day = +parts[0] ? parts[0] : parts[1]
  }
  const d = new Date(Date.UTC(+year, month-1, +day))
  return d.getUTCFullYear()===+year && d.getUTCMonth()===month-1 && d.getUTCDate()===+day ? d.toISOString().slice(0,10) : null
}

// Only exact uncut source lines can be proposed. The user still selects each task.
export function noticeLines(n) {
  const lines = n.source_lines ?? []
  if (!lines.length || n.excerpt_limit || n.invalid_dates?.length || n.missing_years?.length ||
      n.prompt_injection_warnings?.length || n.deadlines.length>1 ||
      lines.some(l=>l.length>200 || /\b(?:not|never|no|unless|without|except|ignore|tomorrow|today|yesterday|instead|if|only|once|until|subject to|provided|optional|otherwise)\b|n['’]t\b|வேண்டாம்|இல்லை|என்றால்|மட்டும்|नहीं|अगर|यदि|के बाद/i.test(l))) return []
  const excerpts = new Set([...n.requirements.map(r=>r.quote), ...n.deadlines.map(d=>d.line)])
  return [...new Set(lines.filter(l=>excerpts.has(l)))]
}

const noticeLabels={
  amount:/^(?:(?:my|your|submitted) )?(?:travel )?(?:reimbursement )?claim(?: amount)?$/i,
  application_deadline:/^(?:the )?internship (?:application )?(?:deadline|last date|due date)$/i,
  request_date:/^(?:bonafide )?certificate (?:request date|requested on)$/i,
}

// The display and the conflict check must agree on what each date describes.
export function noticeRole(line,quote){
  const at=line.indexOf(quote)
  if(at<0||line.length>=200||!['','.'].includes(line.slice(at+quote.length).trim()))return
  const title=line.slice(0,at).replace(/(?:\s+is)?[\s:\-–—]+$/i,'')
  return Object.keys(noticeLabels).find(k=>noticeLabels[k].test(title))
}

export function parseNoticeLocal(text) {
  const safe = String(text || '')
  if (safe.length > 8000) throw Error('Use a complete notice of up to 8,000 characters.')
  const lines = safe.split(/\r\n?|\n/).map(l => l.trim()).filter(Boolean)
  const deadlines = []
  const invalid = []
  const amounts = []
  const requirements = []
  const missingYears = []

  for (const line of new Set(lines)) {
    const seenReq = new Set()
    const fullDates = Array.from(line.matchAll(FULL_DATE_RE))
    for (const m of fullDates) {
      if (!isoDay(m[0])) { invalid.push(m[0]); continue }
      const role=noticeRole(line,m[0])
      deadlines.push({
        label: role==='application_deadline'?'Internship application deadline':
          role==='request_date'?'Certificate request date':'Notice date',
        quote: m[0], value:isoDay(m[0]),
        line,
      })
    }
    const partials = Array.from(line.matchAll(PARTIAL_DATE_RE))
    for (const p of partials) {
      const insideFull = fullDates.some(f => p.index >= f.index && p.index < f.index + f[0].length)
      if (!insideFull && !missingYears.includes(p[0])) missingYears.push(p[0])
    }
    for (const a of line.matchAll(AMOUNT_RE)) {
      const value=Math.round(Number(a[0].replace(/[^0-9.]/g,'').replace(/^\./,''))*100)
      amounts.push({ label: 'Notice amount', quote: a[0], line, value:Number.isSafeInteger(value)?value:null })
    }
    for (const r of line.matchAll(REQ_RE)) {
      const low = r[0].toLowerCase()
      if (!seenReq.has(low)) {
        seenReq.add(low)
        requirements.push({ item: r[0], quote: line })
      }
    }
  }
  const promptInjectionWarnings = Array.from(new Set(Array.from(safe.matchAll(INJECTION_RE), m => m[0]))).slice(0, 5)
  if (/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f\u200b\u2028-\u202e\u2066-\u2069]/u.test(safe))
    promptInjectionWarnings.push('Hidden formatting. Check the original wording.')
  return {
    title: lines[0]?.length <= 100 ? lines[0] : 'Notice extract',
    engine: 'browser-demo-notice-parser',
    live_inference: false,
    excerpt_limit: deadlines.length>8 || amounts.length>8 || requirements.length>12 ||
      missingYears.length>6 || invalid.length>6,
    deadlines: deadlines.slice(0, 8),
    amounts: amounts.slice(0, 8),
    missing_years: missingYears.slice(0, 6),
    invalid_dates: invalid.slice(0,6),
    source_lines: String(text).length<=1200 && lines.length<=12 ? lines : [],
    requirements: requirements.slice(0, 12),
    prompt_injection_warnings: promptInjectionWarnings,
    untrusted_notice: true,
  }
}

export function todayISO() {
  return new Date().toLocaleDateString('sv-SE')
}

export function downloadText(content, filename, type) {
  const url = URL.createObjectURL(new Blob([content], { type }))
  const link = Object.assign(document.createElement('a'), { href: url, download: filename })
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 3000)
}
