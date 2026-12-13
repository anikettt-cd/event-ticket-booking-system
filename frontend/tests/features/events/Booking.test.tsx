import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import EventCard from '../../../src/features/events/components/EventCard'
import * as AuthContext from '../../../src/features/auth/context/AuthContext'
import { bookEvent, type TicketEvent } from '../../../src/lib/api'

vi.mock('../../../src/lib/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../../src/lib/api')>()
  return {
    ...actual,
    bookEvent: vi.fn(),
  }
})

const event: TicketEvent = {
  id: '1',
  event_code: 'ROCK-1',
  name: 'Rock Night',
  venue: 'City Arena',
  category: 'concert',
  starts_at: '2099-01-01T18:00:00Z',
  ticket_price: '499.00',
  capacity: 100,
  available_seats: 5,
}

async function openDialog(tickets: string) {
  const user = userEvent.setup()
  render(
    <AuthContext.AuthProvider>
      <EventCard event={event} />
    </AuthContext.AuthProvider>,
  )

  await user.click(screen.getByRole('button', { name: 'Book' }))
  const input = screen.getByLabelText('Number of tickets')
  await user.clear(input)
  await user.type(input, tickets)

  return user
}

describe('Booking tickets', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
    vi.clearAllMocks()
  })

  it('shows the total price for the chosen tickets', async () => {
    await openDialog('2')

    expect(screen.getByText('Total: ₹998.00')).toBeInTheDocument()
  })

  it('books the tickets and lowers the seats left', async () => {
    vi.mocked(bookEvent).mockResolvedValue(undefined)
    const user = await openDialog('2')

    await user.click(screen.getByRole('button', { name: 'Confirm booking' }))

    expect(bookEvent).toHaveBeenCalledWith('1', 2)
    expect(await screen.findByRole('status')).toHaveTextContent(
      'Booking confirmed',
    )
    expect(screen.getByText('3 seats left')).toBeInTheDocument()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it.each(['0', '6', '1.5'])('rejects %s tickets', async (tickets) => {
    const user = await openDialog(tickets)

    await user.click(screen.getByRole('button', { name: 'Confirm booking' }))

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Enter a whole number from 1 to 5.',
    )
    expect(bookEvent).not.toHaveBeenCalled()
  })

  it('shows the API error and keeps the seat count', async () => {
    vi.mocked(bookEvent).mockRejectedValue(new Error('Not enough seats'))
    const user = await openDialog('2')

    await user.click(screen.getByRole('button', { name: 'Confirm booking' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Not enough seats',
    )
    expect(screen.getByText('5 seats left')).toBeInTheDocument()
  })

})