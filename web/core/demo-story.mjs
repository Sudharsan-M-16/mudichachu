// Canonical replayable fictional stories for Demo mode (zero backend, zero API calls).
export const cases = {
  certificate: {
    title: 'Bonafide certificate',
    recipient: 'College office',
    category: 'Student',
    request:
      'Office-la March 18, 2032 bonafide certificate ketten. Internship application deadline April 9, 2032. Status mattum kelunga.',
    intent: 'Ask for a status update only.',
    subject: 'Bonafide certificate follow-up',
    ask: 'Could you please let me know the status of my request?',
    reply: 'Your certificate is ready. Please bring your student ID to collect it.',
    translation:
      'சான்றிதழ் தயாராக இருக்கு. வாங்கப் போகும்போது மாணவர் அடையாள அட்டையை எடுத்துட்டுப் போங்க.',
    check: 'Take my student ID and collect the certificate',
  },
  expense: {
    title: 'Travel reimbursement',
    recipient: 'Finance team',
    category: 'Workplace',
    request: 'I submitted my travel claim for ₹2,450. Please ask Finance for an update.',
    intent: 'Check a submitted claim. Do not assume approval.',
    subject: 'Travel reimbursement status',
    ask: 'Could you please let me know the status of my travel claim?',
    reply: 'We need the original travel receipt before we can review your claim.',
    translation: 'பயணச் செலவைச் சரிபார்க்க அசல் ரசீது வேணும்னு கேக்குறாங்க.',
    check: 'Provide the original receipt to Finance',
  },
  letter: {
    title: 'Recommendation letter',
    recipient: 'Professor',
    category: 'Student',
    request: 'Higher studies-ku recommendation letter venum. Professor-kitta polite-ah kelunga.',
    intent: 'Ask whether the professor is willing to write a letter.',
    subject: 'Request for a recommendation letter',
    ask: 'Would you be willing to write a letter of recommendation for my application?',
    reply: 'Please share your course list so I can consider the request.',
    translation: 'எந்தப் படிப்புகளுக்கு விண்ணப்பிக்கிறீங்கன்னு பட்டியல் கேக்குறாங்க.',
    check: 'Share the course list with my professor',
  },
  leave: {
    title: 'Planned leave',
    recipient: 'HR team',
    category: 'Workplace',
    request: 'Leave-ku enna form venum? Dates change aana enna pannanum? HR-kitta kelunga.',
    intent: 'Ask which form is needed and what to do if the dates change.',
    subject: 'Planned leave documents',
    ask: 'Which form do I need for planned leave, and what should I do if my dates change?',
    reply: 'Please send the signed leave form.\nIf your dates change, notify HR.\nWe will reply by 6 May 2034.',
    translation: 'கையொப்பமிட்ட விடுப்புப் படிவத்தை அனுப்புங்கள். தேதிகள் மாறினால் மனிதவளத் துறைக்குத் தெரிவியுங்கள். 6 மே 2034க்குள் பதில் தருவார்கள்.',
    check: 'Send the signed form, notify HR if dates change and check for their reply.',
  },
}
cases.notice = {
  ...cases.certificate,
  title: 'Conflicting deadline',
  request: cases.certificate.request.replace('April 9', 'April 15'),
}

export const stages = {
  captured: 'Captured',
  conflict: 'Needs information',
  facts: 'Ready to confirm',
  review: 'Awaiting approval',
  preview: 'Check the change',
  approved: 'Ready for action',
  waiting: 'Waiting for response',
  reply: 'Action required',
  completed: 'Completed',
  cancelled: 'Cancelled',
}

const transitions = {
  captured: { inspect: 'facts' },
  conflict: { mine: 'facts', notice: 'facts' },
  facts: { confirm: 'review' },
  review: { approve: 'approved', correct: 'preview' },
  preview: { apply: 'review', back: 'review' },
  approved: { correct: 'preview', wait: 'waiting', nudge: 'review' },
  waiting: { reply: 'reply', nudge: 'review' },
  reply: { check: 'reply', complete: 'completed', respond: 'review' },
}

export function start(id) {
  if (typeof id !== 'string' || !Object.hasOwn(cases, id)) throw Error('Unknown story')
  return {
    id,
    stage: 'captured',
    day: id === 'notice' ? 15 : 9,
    variant: 'initial',
    checked: false,
    due: '',
    priority: false,
    archived: false,
    history: [],
  }
}

export function step(t, op) {
  const { id, stage, variant } = t
  const terminal = ['completed', 'cancelled'].includes(stage)
  let next = transitions[stage]?.[op]
  const a = { ...t, history: [...t.history, op] }
  if (op === 'cancel' && !terminal) next = 'cancelled'
  if (op === 'archive' && terminal) {
    next = stage
    a.archived = !t.archived
  }
  if (op === 'priority' && !terminal) {
    next = stage
    a.priority = !t.priority
  }
  if (op.startsWith('due:') && ['approved', 'waiting'].includes(stage)) {
    const value = op.slice(4)
    if (value) validateDay(value)
    next = stage
    a.due = value
  }
  if (!Object.hasOwn(stages, next) || a.history.length > 200) throw Error('Action unavailable')
  if (op === 'inspect' && id === 'notice') next = 'conflict'
  if (op === 'correct' && (id !== 'certificate' || t.day !== 9 || variant !== 'initial')) {
    throw Error('No editable deadline')
  }
  if (op === 'notice' || op === 'apply') a.day = 12
  if (op === 'nudge') {
    if (variant !== 'initial') throw Error('Follow-up already prepared')
    a.variant = 'follow-up'
  }
  if (op === 'respond') a.variant = 'response'
  if (op === 'check') a.checked = !t.checked
  if (op === 'complete' && !t.checked) throw Error('Check the outstanding task first')
  if (['reply', 'cancel', 'complete', 'nudge', 'correct'].includes(op)) a.due = ''
  a.stage = next
  return a
}

export function facts(t) {
  if (['letter','leave'].includes(t.id)) return []
  if (t.id === 'expense') {
    return [
      [
        'Submitted amount',
        '₹2,450',
        '₹2,450',
        'I submitted a travel reimbursement claim for ₹2,450.',
      ],
    ]
  }
  return [
    [
      'Certificate requested',
      '18 March 2032',
      'March 18, 2032',
      'I requested a bonafide certificate on 18 March 2032.',
    ],
    [
      'Internship deadline',
      t.day + ' April 2032',
      t.day === 12
        ? t.id === 'notice'
          ? 'Notice · April 12, 2032'
          : 'Correction · April 12'
        : 'April ' + t.day + ', 2032',
      'My internship application deadline is ' + t.day + ' April 2032.',
    ],
  ]
}

export function draft(t) {
  const c = cases[t.id]
  const follow = t.variant === 'follow-up'
  const response = t.variant === 'response'
  const intro = response
    ? 'Thank you for your reply.'
    : follow
      ? 'I wanted to check in about my earlier request.'
      : t.id === 'leave'
        ? 'I would like to check the leave procedure.'
        : t.id === 'letter'
          ? 'I am applying for further studies.'
          : t.id === 'expense'
            ? 'I am following up on my travel expenses.'
            : 'I am following up on my certificate request.'
  const ask = response
    ? {
        leave: 'How should I share the signed leave form?',
        expense: 'How should I submit the original receipt?',
        letter: 'How would you prefer to receive the course list?',
      }[t.id] || 'When can I bring my student ID to collect the certificate?'
    : c.ask
  return {
    subject: (response ? 'Re: ' : follow ? 'Follow-up: ' : '') + c.subject,
    greeting: 'Dear ' + ({ expense: 'Finance Team', letter: 'Professor', leave: 'HR Team' }[t.id] || 'Office Team') + ',',
    intro,
    lines: facts(t),
    ask,
  }
}

export function message(t) {
  if (t.stage !== 'approved') throw Error('Review and approve the current draft first')
  const d = draft(t)
  return [
    'Subject: ' + d.subject,
    d.greeting,
    d.intro,
    d.lines.map(f => f[3]).join('\n'),
    d.ask,
    'Thank you.',
  ]
    .filter(Boolean)
    .join('\n\n')
}

export function tamil(t) {
  const text =
    t.id === 'leave'
      ? 'விடுப்புக்கு எந்தப் படிவம் தேவை, தேதிகள் மாறினால் என்ன செய்ய வேண்டும் என்று கேட்கிறீர்கள்.'
      : t.id === 'expense'
        ? '₹2,450 பயணச் செலவுக்கான பணம் எப்போ கிடைக்கும்னு கேக்குறீங்க.'
        : t.id === 'letter'
          ? 'மேல்படிப்புக்கு பரிந்துரைக் கடிதம் எழுத முடியுமான்னு பேராசிரியரிடம் கேக்குறீங்க.'
          : '18 March 2032 அன்று சான்றிதழ் கேட்டீங்க. இன்டர்ன்ஷிப் விண்ணப்பிக்க கடைசி நாள் ' +
            t.day +
            ' April 2032. சான்றிதழ் என்ன ஆச்சுன்னு மட்டும் கேக்குறீங்க.'
  return (t.variant === 'follow-up' ? 'மறுபடியும் நினைவூட்டுறீங்க. ' : '') + text
}

export function conflicts(values) {
  return facts(start('certificate')).flatMap(([role, expected], i) =>
    expected === values[i] ? [] : [role + ' should be ' + expected],
  )
}

export function restore(json) {
  if (typeof json !== 'string' || json.length > 24000) throw Error()
  const list = JSON.parse(json)
  if (!Array.isArray(list) || list.length > Object.keys(cases).length || new Set(list.map(x => x.id)).size !== list.length) {
    throw Error()
  }
  return list.map(t => {
    if (!Array.isArray(t.history) || t.history.length > 200) throw Error()
    const a = t.history.reduce(step, start(t.id))
    if (JSON.stringify(t) !== JSON.stringify(a)) throw Error()
    return a
  })
}

export function validateDay(day) {
  if (
    day.startsWith('0000') ||
    !/^\d{4}-\d\d-\d\d$/.test(day) ||
    new Date(day + 'T00:00:00Z').toISOString().slice(0, 10) !== day
  ) {
    throw Error('Choose a valid date')
  }
}

export function reminder(day, event) {
  validateDay(day)
  if(event!==undefined && (!event || typeof event.uid!=='string' || !/^[a-f0-9]{32}$/.test(event.uid)
    || !Number.isSafeInteger(event.sequence) || event.sequence<0 || event.sequence>2147483647)){
    throw Error('Save the reminder date again before exporting.')
  }
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Mudichachu//Desk//EN',
    'BEGIN:VEVENT',
    'UID:' + (event?.uid || crypto.randomUUID()) + '@mudichachu.local',
    'SEQUENCE:' + (event?.sequence ?? 0),
    'DTSTAMP:' + new Date().toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z',
    'DTSTART;VALUE=DATE:' + day.replaceAll('-', ''),
    'SUMMARY:Follow up on my request',
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    'DESCRIPTION:Review my next step',
    'TRIGGER:PT9H',
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
    '',
  ].join('\r\n')
}
