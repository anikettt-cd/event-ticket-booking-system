import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { vi } from 'vitest'
import MyBookingsPage from '../../../src/features/bookings/pages/MyBookingsPage'
import { cancelBooking, getMyBookings } from '../../../src/lib/api'

vi.mock('../../../src/lib/api', () => ({
  getMyBookings: vi.fn(),
  cancelBooking: vi.fn(),
}))

vi.mock('../../../src/features/auth/context/AuthContext', () => ({
  useAuth: () => ({ logout: vi.fn() }),
}))

describe('MyBookingsPage', () => {
  it('displays the authenticated user bookings', async () => {
    vi.mocked(getMyBookings).mockResolvedValue([
      {
        id: 'booking-123',
        event_id: 'event-123',
        tickets: 2,
        ticket_price_at_booking: '499.00',
        total_price: '998.00',
        status: 'confirmed',
        created_at: '2026-12-13T10:00:00Z',
        cancelled_at: null,
      },
    ])

    render(
      <MemoryRouter>
        <MyBookingsPage />
      </MemoryRouter>,
    )

    expect(screen.getByRole('heading', { name: 'My Bookings' })).toBeInTheDocument()

    await waitFor(() => {
      expect(screen.getByText('2 tickets')).toBeInTheDocument()
      expect(screen.getByText('Total: ₹998.00')).toBeInTheDocument()
      expect(screen.getByText('confirmed')).toBeInTheDocument()
    })
  })
})

it('cancels a confirmed booking', async () => {
vi.spyOn(window, 'confirm').mockReturnValue(true)
  vi.mocked(getMyBookings).mockResolvedValue([
    {
      id: 'booking-123',
      event_id: 'event-123',
      tickets: 2,
      ticket_price_at_booking: '499.00',
      total_price: '998.00',
      status: 'confirmed',
      created_at: '2026-12-13T10:00:00Z',
      cancelled_at: null,
    },
  ])

  vi.mocked(cancelBooking).mockResolvedValue({
    id: 'booking-123',
    event_id: 'event-123',
    tickets: 2,
    ticket_price_at_booking: '499.00',
    total_price: '998.00',
    status: 'cancelled',
    created_at: '2026-12-13T10:00:00Z',
    cancelled_at: '2026-12-13T10:30:00Z',
  })

  render(
    <MemoryRouter>
      <MyBookingsPage />
    </MemoryRouter>,
  )

  fireEvent.click(await screen.findByRole('button', { name: 'Cancel booking' }))

  await waitFor(() => {
    expect(cancelBooking).toHaveBeenCalledWith('booking-123')
    expect(screen.getByText('cancelled')).toBeInTheDocument()
  })

  expect(screen.queryByRole('button', { name: 'Cancel booking' })).not.toBeInTheDocument()
})