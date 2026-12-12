import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { BrowserRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import App from '../../src/app/App'
import { AuthProvider } from '../../src/features/auth/context/AuthContext'

function renderApp() {
  window.history.replaceState({}, '', '/')

  render(
    <BrowserRouter>
      <AuthProvider>
        <App />
      </AuthProvider>
    </BrowserRouter>,
  )
}

describe('Authentication pages', () => {
  it('renders the login page by default', async () => {
    renderApp()

    expect(
      await screen.findByRole('heading', { name: /sign in/i }),
    ).toBeInTheDocument()
    expect(screen.getByLabelText(/email/i)).toBeInTheDocument()
    expect(screen.getByLabelText(/password/i)).toBeInTheDocument()
  })

  it('navigates to registration from the login page', async () => {
    const user = userEvent.setup()
    renderApp()

    await user.click(
      await screen.findByRole('link', { name: /create account/i }),
    )

    expect(
      screen.getByRole('heading', { name: /create account/i }),
    ).toBeInTheDocument()
  })
})
