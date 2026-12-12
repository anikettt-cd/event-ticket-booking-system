
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { BrowserRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import App from '../../src/app/App'

describe('Authentication pages', () => {
  it('renders the login page by default', () => {
    window.history.replaceState({}, '', '/')

    render(
      <BrowserRouter>
        <App />
      </BrowserRouter>,
    )

    expect(
      screen.getByRole('heading', { name: /sign in/i }),
    ).toBeInTheDocument()

    expect(screen.getByLabelText(/email/i)).toBeInTheDocument()
    expect(screen.getByLabelText(/password/i)).toBeInTheDocument()
  })

  it('navigates to registration from the login page', async () => {
    window.history.replaceState({}, '', '/')

    const user = userEvent.setup()

    render(
      <BrowserRouter>
        <App />
      </BrowserRouter>,
    )

    await user.click(
      screen.getByRole('link', { name: /create account/i }),
    )

    expect(
      screen.getByRole('heading', { name: /create account/i }),
    ).toBeInTheDocument()

    expect(screen.getByLabelText(/email/i)).toBeInTheDocument()
    expect(screen.getByLabelText(/password/i)).toBeInTheDocument()
  })
})
