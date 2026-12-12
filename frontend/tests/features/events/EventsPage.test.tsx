import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import EventsPage from '../../../src/features/events/pages/EventsPage'
import { listEvents, type TicketEvent } from '../../../src/lib/api'

const logout = vi.fn()

vi.mock('../../../src/features/auth/context/AuthContext', () => ({
  useAuth: () => ({ logout }),
}))
vi.mock('../../../src/lib/api', () => ({ listEvents: vi.fn() }))

function buildEvent(overrides: Partial<TicketEvent> = {}): TicketEvent {
  return {
    id: '1',
    event_code: 'ROCK-1',
    name: 'Rock Night',
    venue: 'City Arena',
    category: 'concert',
    starts_at: '2099-01-01T18:00:00Z',
    ticket_price: '499.00',
    capacity: 100,
    available_seats: 40,
    ...overrides,
  }
}

function renderPage() {
  render(
    <MemoryRouter>
      <EventsPage />
    </MemoryRouter>,
  )
}

async function findCard(name: string) {
  const heading = await screen.findByRole('heading', { name })
  return within(heading.closest('article')!)
}

describe('EventsPage', () => {
  beforeEach(() => vi.resetAllMocks())

  it('shows each upcoming event with its details', async () => {
    vi.mocked(listEvents).mockResolvedValue([buildEvent()])
    renderPage()

    const card = await findCard('Rock Night')

    expect(card.getByText('City Arena')).toBeInTheDocument()
    expect(card.getByText('₹499.00')).toBeInTheDocument()
    expect(card.getByText('40 seats left')).toBeInTheDocument()
    expect(card.getByRole('button', { name: 'Book' })).toBeEnabled()
  })

  it('disables booking when an event is sold out', async () => {
    vi.mocked(listEvents).mockResolvedValue([
      buildEvent({ available_seats: 0 }),
    ])
    renderPage()

    const card = await findCard('Rock Night')

    expect(card.getByRole('button', { name: 'Sold out' })).toBeDisabled()
  })

  it('disables booking when an event has started', async () => {
    vi.mocked(listEvents).mockResolvedValue([
      buildEvent({ starts_at: '2000-01-01T18:00:00Z' }),
    ])
    renderPage()

    const card = await findCard('Rock Night')

    expect(card.getByRole('button', { name: 'Started' })).toBeDisabled()
  })

  it('explains when there are no upcoming events', async () => {
    vi.mocked(listEvents).mockResolvedValue([])
    renderPage()

    expect(
      await screen.findByText('No upcoming events yet.'),
    ).toBeInTheDocument()
  })

  it('shows the API error when events cannot load', async () => {
    vi.mocked(listEvents).mockRejectedValue(new Error('Server unavailable'))
    renderPage()

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Server unavailable',
    )
  })

  it('logs the user out', async () => {
    vi.mocked(listEvents).mockResolvedValue([])
    renderPage()

    await userEvent.setup().click(
      screen.getByRole('button', { name: 'Log out' }),
    )

    expect(logout).toHaveBeenCalled()
  })
})
