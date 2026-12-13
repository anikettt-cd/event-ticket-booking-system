
const API_BASE_URL = import.meta.env.VITE_API_BASE_URL

export interface User {
  id: string
  email: string
  role: string
}

export interface LoginResponse {
  access_token: string
  token_type: string
  expires_in: number
}

export interface AuthCredentials {
  email: string
  password: string
}

export interface TicketEvent {
  id: string
  event_code: string
  name: string
  venue: string
  category: string
  starts_at: string
  ticket_price: string
  capacity: number
  available_seats: number
  image_url?: string | null
}

export type EventCreatePayload = Omit<
  TicketEvent,
  'id' | 'event_code' | 'available_seats' | 'created_at'
> & {
  capacity: number
}

export type EventUpdatePayload = Pick<
  TicketEvent,
  | 'event_code'
  | 'name'
  | 'venue'
  | 'category'
  | 'starts_at'
  | 'ticket_price'
  | 'image_url'
>

export interface Booking {
  id: string
  event_id: string
  tickets: number
  ticket_price_at_booking: string
  total_price: string
  status: string
  created_at: string
  cancelled_at: string | null
}

async function apiRequest<T>(
  endpoint: string,
  options: RequestInit = {},
  accessToken?: string,
): Promise<T> {
  const headers = new Headers(options.headers)

  headers.set('Content-Type', 'application/json')

  if (accessToken) {
    headers.set('Authorization', `Bearer ${accessToken}`)
  }

  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    ...options,
    headers,
  })
  if (response.status === 204) {
  return undefined as T
  }

  const data = await response.json()

  if (!response.ok) {
    const message =
      typeof data.detail === 'string'
        ? data.detail
        : 'Something went wrong. Please try again.'

    throw new Error(message)
  }

  return data as T
}

export function registerUser(credentials: AuthCredentials): Promise<User> {
  return apiRequest<User>('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify(credentials),
  })
}

export function loginUser(
  credentials: AuthCredentials,
): Promise<LoginResponse> {
  return apiRequest<LoginResponse>('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify(credentials),
  })
}

export function getCurrentUser(accessToken: string): Promise<User> {
  return apiRequest<User>('/api/auth/me', {}, accessToken)
}

export function listEvents(): Promise<TicketEvent[]> {
  const accessToken = sessionStorage.getItem('access_token') ?? undefined

  return apiRequest<TicketEvent[]>('/api/events', {}, accessToken)
}

export function createEvent(
  event: EventCreatePayload,
): Promise<TicketEvent> {
  const accessToken = sessionStorage.getItem('access_token') ?? undefined

  return apiRequest<TicketEvent>(
    '/api/events',
    {
      method: 'POST',
      body: JSON.stringify(event),
    },
    accessToken,
  )
}

export function updateEvent(
  eventId: string,
  event: EventUpdatePayload,
): Promise<TicketEvent> {
  const accessToken = sessionStorage.getItem('access_token') ?? undefined

  return apiRequest<TicketEvent>(
    `/api/events/${eventId}`,
    {
      method: 'PUT',
      body: JSON.stringify(event),
    },
    accessToken,
  )
}

export function deleteEvent(eventId: string): Promise<void> {
  const accessToken = sessionStorage.getItem('access_token') ?? undefined

  return apiRequest<void>(
    `/api/events/${eventId}`,
    { method: 'DELETE' },
    accessToken,
  )
}

export function addEventSeats(
  eventId: string,
  seats: number,
): Promise<TicketEvent> {
  const accessToken = sessionStorage.getItem('access_token') ?? undefined

  return apiRequest<TicketEvent>(
    `/api/events/${eventId}/add-seats`,
    {
      method: 'POST',
      body: JSON.stringify({ seats }),
    },
    accessToken,
  )
}


export type EventFilters = Partial<
  Record<
    | 'name'
    | 'venue'
    | 'category'
    | 'start_after'
    | 'start_before'
    | 'min_price'
    | 'max_price',
    string
  >
>

export function searchEvents(filters: EventFilters): Promise<TicketEvent[]> {
  const accessToken = sessionStorage.getItem('access_token') ?? undefined
  const query = new URLSearchParams(filters).toString()

  return apiRequest<TicketEvent[]>(
    `/api/events/search?${query}`,
    {},
    accessToken,
  )
}

export function bookEvent(eventId: string, tickets: number): Promise<void> {
  const accessToken = sessionStorage.getItem('access_token') ?? undefined

  return apiRequest<void>(
    `/api/events/${eventId}/book`,
    { method: 'POST', body: JSON.stringify({ tickets }) },
    accessToken,
  )
}

export function getMyBookings(): Promise<Booking[]> {
  const accessToken = sessionStorage.getItem('access_token') ?? undefined

  return apiRequest<Booking[]>('/api/bookings/me', {}, accessToken)
}

export function cancelBooking(bookingId: string): Promise<Booking> {
  const accessToken = sessionStorage.getItem('access_token') ?? undefined

  return apiRequest<Booking>(
    `/api/bookings/${bookingId}/cancel`,
    { method: 'POST' },
    accessToken,
  )
}
