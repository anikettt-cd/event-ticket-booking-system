import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { vi } from 'vitest'
import AdminEventsPage from '../../../src/features/admin/pages/AdminEventsPage'

vi.mock('../../../src/features/auth/context/AuthContext', () => ({
  useAuth: () => ({
    user: { id: 'admin-1', email: 'admin@test.com', role: 'admin' },
    logout: vi.fn(),
  }),
}))

describe('AdminEventsPage', () => {
  it('displays the admin event management page', () => {
    render(
      <MemoryRouter>
        <AdminEventsPage />
      </MemoryRouter>,
    )

    expect(
      screen.getByRole('heading', { name: /manage events/i }),
    ).toBeInTheDocument()
  })
})