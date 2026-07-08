async function request(path, options) {
  const res = await fetch(path, options)
  if (!res.ok) {
    let detail = `${res.status} ${res.statusText}`
    try {
      const body = await res.json()
      if (body.detail) detail = typeof body.detail === 'string' ? body.detail : JSON.stringify(body.detail)
    } catch { /* non-JSON error body */ }
    throw new Error(detail)
  }
  return res.json()
}

export const submitRequest = (text) =>
  request('/agent', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ request: text }),
  })

export const getJob = (id) => request(`/history/${id}`)

export const getHistory = () => request('/history?page=1&page_size=50')

export const getHealth = () => request('/health')
