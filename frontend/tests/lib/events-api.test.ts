import { afterEach, describe, expect, it, vi } from 'vitest'
import { listEvents, searchEvents } from '../../src/lib/api'

describe('listEvents', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    sessionStorage.clear()
  })

  it('requests events with the stored access token', async () => {
    sessionStorage.setItem('access_token', 'secret')
    const fetchMock = vi
      .fn()
      .mockResolvedValue({ ok: true, json: async () => [] })
    vi.stubGlobal('fetch', fetchMock)

    await listEvents()

    const [url, options] = fetchMock.mock.calls[0]
    expect(url).toMatch(/\/api\/events$/)
    expect(options.headers.get('Authorization')).toBe('Bearer secret')
  })
})

describe('searchEvents', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('sends the filters as query parameters', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue({ ok: true, json: async () => [] })
    vi.stubGlobal('fetch', fetchMock)

    await searchEvents({ name: 'rock night', min_price: '0' })

    expect(fetchMock.mock.calls[0][0]).toMatch(
      /\/api\/events\/search\?name=rock\+night&min_price=0$/,
    )
  })
})
