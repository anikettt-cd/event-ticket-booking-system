import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import RegisterPage from '../../../src/features/auth/pages/RegisterPage'
import { registerUser } from '../../../src/lib/api'

vi.mock('../../../src/lib/api', () => ({ registerUser: vi.fn() }))

function renderPage() {
  render(
    <MemoryRouter initialEntries={['/register']}>
      <Routes>
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/login" element={<p>Login page</p>} />
      </Routes>
    </MemoryRouter>,
  )
}

async function submitForm() {
  const user = userEvent.setup()
  await user.type(screen.getByLabelText(/email/i), 'Fan@Example.com')
  await user.type(screen.getByLabelText(/password/i), 'password123')
  await user.click(screen.getByRole('button', { name: /create account/i }))
}

describe('RegisterPage', () => {
  beforeEach(() => vi.resetAllMocks())

  it('registers with a lowercase email and goes to login', async () => {
    vi.mocked(registerUser).mockResolvedValue({
      id: '1',
      email: 'fan@example.com',
      role: 'customer',
    })
    renderPage()

    await submitForm()

    expect(registerUser).toHaveBeenCalledWith({
      email: 'fan@example.com',
      password: 'password123',
    })
    expect(await screen.findByText('Login page')).toBeInTheDocument()
  })

  it('shows the API error when registration fails', async () => {
    vi.mocked(registerUser).mockRejectedValue(
      new Error('Email is already registered'),
    )
    renderPage()

    await submitForm()

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Email is already registered',
    )
  })
})
