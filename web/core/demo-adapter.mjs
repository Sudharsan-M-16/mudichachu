// Keyless browser-local Demo adapter implementing the canonical runtime contract.
// Never sends network requests, never accesses live session cookies or credentials.
import { WORKFLOW_TEMPLATES, parseNoticeLocal } from './model.mjs'

const DEMO_KEY = 'mudichachu:demo:tasks:v2'

export function createDemoAdapter({ storage = globalThis.localStorage } = {}) {
  let version = 0
  let proposal = null
  let items = load()

  function load() {
    try {
      const raw = storage?.getItem(DEMO_KEY)
      if (!raw) return []
      const parsed = JSON.parse(raw)
      return Array.isArray(parsed.items) ? parsed.items : []
    } catch {
      return []
    }
  }

  function save() {
    version += 1
    try {
      storage?.setItem(DEMO_KEY, JSON.stringify({ schema_version: 1, version, items }))
    } catch {
      // Non-fatal in private browsing; state remains in memory for the current tab.
    }
  }

  function followUp(task) {
    const today = new Date().toLocaleDateString('sv-SE')
    if (task.stage === 'Completed') return { state: 'completed', suppressed: true, reason: 'Task completed' }
    if (task.outstanding?.length || (task.checked && task.checked.some(c => !c))) {
      return { state: 'action_required', suppressed: true, reason: 'Resolve checklist items first' }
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
    async capabilities() {
      return {
        mode: 'demo',
        live: false,
        persistence: { backend: 'browser-local-demo', durable: false, schema_version: 1 },
        products: {
          saaras: { status: 'simulated-demo', verified_live: true, role: 'Speech input runs only in authorized live backend' },
          sarvam_105b: { status: 'simulated-demo', verified_live: true, role: 'Fixed fictional examples and manual checklist previews' },
          bulbul: { status: 'simulated-demo', verified_live: true, role: 'Written Tamil only in Demo mode' },
          document_ai: { status: 'local-text-parser', verified_live: false, local_fallback: true, role: 'Client-side fictional notice text parser' },
          mayura: { status: 'contract-ready', verified_live: false, local_fallback: true, role: 'Translation contract verified offline only' },
          prism: { status: 'deterministic-cues', verified_live: false, local_fallback: true, role: 'Advisory claim cues only' },
        },
        languages: { 'en-IN': 'active', 'ta-IN': 'written-demo', 'hi-IN': 'contract-and-fallback-only' },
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
      const notice = parseNoticeLocal(text)
      return { notice, comparison: { matches: [], conflicts: [], notice_only: notice.deadlines, requires_user_choice: false } }
    },
    async taskCommand(op, data = {}) {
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
        if (!text) throw Error('Enter a task first.')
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
      if (op === 'lines' || op === 'suggest') {
        const text = String(data.text || '').trim()
        const quotes = text.split(/\r?\n/).map(s => s.trim()).filter(Boolean)
        if (!quotes.length) throw Error('Add at least one line.')
        proposal = {
          kind: op === 'lines' ? 'Proposed tasks (demo)' : 'manual review (demo)',
          quotes,
          index: op === 'suggest' ? data.index : null,
          source: text,
          tamil: '',
          preview: String(Date.now()),
        }
        return reply()
      }
      if (op === 'accept') {
        if (!proposal) throw Error('Preview first before saving.')
        const p = proposal
        proposal = null
        if (p.index === null) {
          for (const q of p.quotes) {
            items.push({
              text: q,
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
          if (t.reply) {
            const pending = t.reply.quotes.filter((_, idx) => !t.checked?.[idx])
            t.outstanding = Array.from(new Set([...(t.outstanding || []), ...pending]))
            t.prior = [...(t.prior || []), t.reply].slice(-4)
          }
          t.reply = { ...p, preview: undefined }
          t.checked = p.quotes.map(() => false)
          t.due = ''
          t.stage = 'Action required'
          t.history = [...(t.history || []), { event: 'accept (demo)', time: Math.floor(Date.now() / 1000) }].slice(-30)
        }
        save()
        return reply()
      }
      const t = items[data.index]
      if (!t) throw Error('Task not found.')
      if (op === 'delete') items.splice(data.index, 1)
      else if (op === 'priority') t.priority = !t.priority
      else if (op === 'category') t.category = data.category || 'academic'
      else if (op === 'archive') t.archived = !t.archived
      else if (op === 'schedule') t.due = data.text || ''
      else if (op === 'deadline') t.deadline = data.text || ''
      else if (op === 'waiting') t.stage = 'Waiting'
      else if (op === 'check') t.checked[data.part] = !t.checked[data.part]
      else if (op === 'resolve') t.outstanding.splice(data.part, 1)
      else if (op === 'complete') {
        if (t.outstanding?.length || (t.checked && !t.checked.every(Boolean))) {
          throw Error('Resolve all checklist items first.')
        }
        t.stage = 'Completed'
        t.due = ''
      }
      t.history = [...(t.history || []), { event: op + ' (demo)', time: Math.floor(Date.now() / 1000) }].slice(-30)
      save()
      return reply()
    },
  }
}
