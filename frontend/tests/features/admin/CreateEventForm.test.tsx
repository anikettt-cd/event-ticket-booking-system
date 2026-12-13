
import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { vi } from 'vitest'
import AdminEventsPage from '../../../src/features/admin/pages/AdminEventsPage'
import { createEvent } from '../../../src/lib/api'

vi.mock('../../../src/lib/api', () => ({
  createEvent: vi.fn(),
  listEvents: vi.fn().mockResolvedValue([]),
  updateEvent: vi.fn(),
  deleteEvent: vi.fn(),
  addEventSeats: vi.fn(),
}))

vi.mock('../../../src/features/auth/context/AuthContext', () => ({
  useAuth: () => ({
    user: { id: 'admin-1', email: 'admin@test.com', role: 'admin' },
    logout: vi.fn(),
  }),
}))

describe('CreateEventForm', () => {
  it('opens the event creation form when Add Event is clicked', () => {
    render(
      <MemoryRouter>
        <AdminEventsPage />
      </MemoryRouter>,
    )

    fireEvent.click(screen.getByRole('button', { name: /^add event$/i }))

    expect(screen.queryByLabelText(/event code/i)).not.toBeInTheDocument()
    expect(screen.getByLabelText(/event name/i)).toBeInTheDocument()
    expect(screen.getByLabelText(/venue/i)).toBeInTheDocument()
    expect(screen.getByLabelText(/category/i)).toBeInTheDocument()
    expect(screen.getByLabelText(/start date and time/i)).toBeInTheDocument()
    expect(screen.getByLabelText(/ticket price/i)).toBeInTheDocument()
    expect(screen.getByLabelText(/capacity/i)).toBeInTheDocument()
    expect(screen.getByLabelText(/cover image url/i)).toBeInTheDocument()
  })

  it('creates an event with the submitted form details', async () => {
    vi.mocked(createEvent).mockResolvedValue({
      id: 'event-123',
      event_code: 'EVT001',
      name: 'Tech Conference',
      venue: 'Mumbai Arena',
      category: 'Technology',
      starts_at: '2027-02-15T10:00:00Z',
      ticket_price: '799.00',
      capacity: 300,
      available_seats: 300,
      image_url: 'https://example.com/tech.jpg',
    })

    render(
      <MemoryRouter>
        <AdminEventsPage />
      </MemoryRouter>,
    )

    fireEvent.click(screen.getByRole('button', { name: /^add event$/i }))

    fireEvent.change(screen.getByLabelText(/event name/i), {
      target: { value: 'Tech Conference' },
    })
    fireEvent.change(screen.getByLabelText(/venue/i), {
      target: { value: 'Mumbai Arena' },
    })
    fireEvent.change(screen.getByLabelText(/category/i), {
      target: { value: 'Technology' },
    })
    fireEvent.change(screen.getByLabelText(/start date and time/i), {
      target: { value: '2027-02-15T10:00' },
    })
    fireEvent.change(screen.getByLabelText(/ticket price/i), {
      target: { value: '799' },
    })
    fireEvent.change(screen.getByLabelText(/capacity/i), {
      target: { value: '300' },
    })
    fireEvent.change(screen.getByLabelText(/cover image url/i), {
      target: { value: 'https://example.com/tech.jpg' },
    })

    const form = screen.getByLabelText(/event name/i).closest('form')
    expect(form).not.toBeNull()

    fireEvent.submit(form!)

    expect(await screen.findByRole('status')).toHaveTextContent(
      'Event created successfully.',
    )

    expect(createEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        name: 'Tech Conference',
        venue: 'Mumbai Arena',
        category: 'Technology',
        ticket_price: '799',
        capacity: 300,
        image_url: 'https://example.com/tech.jpg',
      }),
    )
  })

  it('displays an error when event creation fails', async () => {
    vi.mocked(createEvent).mockRejectedValue(
      new Error('Event code already exists'),
    )

    render(
      <MemoryRouter>
        <AdminEventsPage />
      </MemoryRouter>,
    )

    fireEvent.click(screen.getByRole('button', { name: /^add event$/i }))

    fireEvent.change(screen.getByLabelText(/event name/i), {
      target: { value: 'Tech Conference' },
    })
    fireEvent.change(screen.getByLabelText(/venue/i), {
      target: { value: 'Mumbai Arena' },
    })
    fireEvent.change(screen.getByLabelText(/category/i), {
      target: { value: 'Technology' },
    })
    fireEvent.change(screen.getByLabelText(/start date and time/i), {
      target: { value: '2027-02-15T10:00' },
    })
    fireEvent.change(screen.getByLabelText(/ticket price/i), {
      target: { value: '799' },
    })
    fireEvent.change(screen.getByLabelText(/capacity/i), {
      target: { value: '300' },
    })

    const form = screen.getByLabelText(/event name/i).closest('form')
    expect(form).not.toBeNull()

    fireEvent.submit(form!)

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Event code already exists',
    )
  })
})
