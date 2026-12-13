
import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import FeaturedEventsSlider from '../../../src/features/events/components/FeaturedEventsSlider'
import type { TicketEvent } from '../../../src/lib/api'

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

describe('FeaturedEventsSlider', () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  it('shows featured event details', () => {
    render(<FeaturedEventsSlider events={[buildEvent()]} />)

    expect(screen.getByText('Rock Night')).toBeInTheDocument()
    expect(screen.getByText('City Arena')).toBeInTheDocument()
    expect(screen.getByText(/Featured Event · concert/i)).toBeInTheDocument()
  })

  it('moves to the next and previous slides', async () => {
    const user = userEvent.setup()

    render(
      <FeaturedEventsSlider
        events={[
          buildEvent(),
          buildEvent({
            id: '2',
            name: 'Tech Summit',
            category: 'conference',
          }),
        ]}
      />,
    )

    await user.click(screen.getByRole('button', { name: 'Next slide' }))
    expect(screen.getByText('Tech Summit')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Previous slide' }))
    expect(screen.getByText('Rock Night')).toBeInTheDocument()
  })

  it('automatically advances every five seconds', () => {
    vi.useFakeTimers()

    render(
      <FeaturedEventsSlider
        events={[
          buildEvent(),
          buildEvent({ id: '2', name: 'Tech Summit' }),
        ]}
      />,
    )

    expect(screen.getByText('Rock Night')).toBeInTheDocument()

    act(() => {
      vi.advanceTimersByTime(5000)
    })

    expect(screen.getByText('Tech Summit')).toBeInTheDocument()
  })

  it('does not render when there are no events', () => {
    const { container } = render(<FeaturedEventsSlider events={[]} />)

    expect(container.firstChild).toBeNull()
  })
})
