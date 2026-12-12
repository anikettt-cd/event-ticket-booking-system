import { afterEach, describe, expect, it, vi } from 'vitest'
import { bookEvent } from '../../src/lib/api'

describe('bookEvent', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('posts the number of tickets for the event', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue({ ok: true, json: async () => ({}) })
    vi.stubGlobal('fetch', fetchMock)

    await bookEvent('abc', 2)

    const [url, options] = fetchMock.mock.calls[0]
    expect(url).toMatch(/\/api\/events\/abc\/book$/)
    expect(options.method).toBe('POST')
    expect(options.body).toBe('{"tickets":2}')
  })
})
