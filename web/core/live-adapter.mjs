// Real backend-connected adapter for Live and Local Backend modes.
// Never silently falls back to simulated success on server errors.

export function createLiveAdapter({ getState }) {
  async function fetchJson(url, options = {}) {
    const r = await fetch(url, options)
    const data = await r.json().catch(() => {
      throw Error('Could not read server response. Reload to check your work.')
    })
    if (!r.ok) {
      if (getState?.()?.account && (r.status === 401 || data.error?.code === 'SESSION')) {
        window.dispatchEvent(new Event('session-ended'))
      }
      const msg =
        typeof data.error === 'string'
          ? data.error
          : data.error?.message || 'Request failed. Reload and check your work.'
      throw Error(msg)
    }
    if(url==='/api/tasks'&&Array.isArray(data.items)&&data.version!==undefined){
      // Client-only hold. Never write clock observations into the user's task.
      const server=Number(r.headers?.get?.('x-desk-time'))
      if(!Number.isSafeInteger(server)||Math.abs(Date.now()-server*1000)>30000){
        for(const task of data.items)task.clockSkew=true
      }
    }
    return data
  }

  function headers(extra = {}) {
    const nonce = getState?.()?.nonce
    return { ...(nonce ? { 'X-Nonce': nonce } : {}), ...extra }
  }

  return {
    mode: getState?.()?.mode === 'live' ? 'live' : 'local-offline',
    get live() {
      return getState?.()?.mode === 'live'
    },
    capabilities() {
      return fetchJson('/api/capabilities', { signal: AbortSignal.timeout?.(5000) })
    },
    workflows(category = '') {
      const q = category ? '?category=' + encodeURIComponent(category) : ''
      return fetchJson('/api/workflows' + q)
    },
    analyzeNotice(input) {
      if (input instanceof FormData) {
        return fetchJson('/api/notice/analyze', {
          method: 'POST',
          headers: headers(),
          body: input,
        })
      }
      return fetchJson('/api/notice/analyze', {
        method: 'POST',
        headers: headers({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ text: String(input || '') }),
      })
    },
    translate(text,target,keep=[]) {
      return fetchJson('/api/translate',{
        method:'POST',
        headers:headers({'Content-Type':'application/json'}),
        body:JSON.stringify({text,target,keep,consent:true}),
      })
    },
    advisoryCheck(subject, body) {
      return fetchJson('/api/verify/advisory', {
        method: 'POST',
        headers: headers({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ subject, body }),
      })
    },
    taskCommand(op, data = {}, version = 0) {
      return fetchJson('/api/tasks', {
        method: 'POST',
        headers: headers({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ op, version, ...data }),
      })
    },
  }
}
