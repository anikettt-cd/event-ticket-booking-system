import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { AuthProvider } from '../../../src/features/auth/context/AuthContext'
import LoginPage from '../../../src/features/auth/pages/LoginPage'
import { getCurrentUser, loginUser } from '../../../src/lib/api'

vi.mock('../../../src/lib/api', () => ({
  loginUser: vi.fn(),
  getCurrentUser: vi.fn(),
}))

function renderPage() {
  render(
    <MemoryRouter initialEntries={['/login']}>
      <AuthProvider>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/" element={<p>Home page</p>} />
        </Routes>
      </AuthProvider>
    </MemoryRouter>,
  )
}

async function submitForm() {
  const user = userEvent.setup()
  await user.type(screen.getByLabelText(/email/i), 'Fan@Example.com')
  await user.type(screen.getByLabelText(/password/i), 'password123')
  await user.click(screen.getByRole('button', { name: /sign in/i }))
}

describe('LoginPage', () => {
  beforeEach(() => vi.resetAllMocks())

  it('logs in with a lowercase email and redirects', async () => {
    vi.mocked(loginUser).mockResolvedValue({
      access_token: 'token',
      token_type: 'bearer',
      expires_in: 3600,
    })
    vi.mocked(getCurrentUser).mockResolvedValue({
      id: '1',
      email: 'fan@example.com',
      role: 'customer',
    })
    renderPage()

    await submitForm()

    expect(loginUser).toHaveBeenCalledWith({
      email: 'fan@example.com',
      password: 'password123',
    })
    expect(await screen.findByText('Home page')).toBeInTheDocument()
  })

  it('shows the API error when login fails', async () => {
    vi.mocked(loginUser).mockRejectedValue(
      new Error('Incorrect email or password'),
    )
    renderPage()

    await submitForm()

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Incorrect email or password',
    )
  })
})
