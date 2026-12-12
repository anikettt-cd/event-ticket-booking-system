import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react'
import {
  getCurrentUser,
  loginUser,
  type AuthCredentials,
  type User,
} from '../../../lib/api'

const TOKEN_KEY = 'access_token'

interface AuthContextValue {
  user: User | null
  isLoading: boolean
  login: (credentials: AuthCredentials) => Promise<void>
  logout: () => void
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined)

interface AuthProviderProps {
  children: ReactNode
}

export function AuthProvider({ children }: AuthProviderProps) {
  const [user, setUser] = useState<User | null>(null)
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    let isActive = true

    async function restoreSession() {
      const accessToken = sessionStorage.getItem(TOKEN_KEY)

      if (!accessToken) {
        setIsLoading(false)
        return
      }

      try {
        const currentUser = await getCurrentUser(accessToken)

        if (isActive) {
          setUser(currentUser)
        }
      } catch {
        if (isActive) {
           sessionStorage.removeItem(TOKEN_KEY)
           setUser(null)
      }
      } finally {
        if (isActive) {
          setIsLoading(false)
        }
      }
    }

    void restoreSession()

    return () => {
      isActive = false
    }
  }, [])

  async function login(credentials: AuthCredentials) {
    const tokenResponse = await loginUser(credentials)

    sessionStorage.setItem(TOKEN_KEY, tokenResponse.access_token)

    try {
      const currentUser = await getCurrentUser(tokenResponse.access_token)
      setUser(currentUser)
    } catch (error) {
      sessionStorage.removeItem(TOKEN_KEY)
      setUser(null)
      throw error
    }
  }

  function logout() {
    sessionStorage.removeItem(TOKEN_KEY)
    setUser(null)
  }

  return (
    <AuthContext.Provider value={{ user, isLoading, login, logout }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const context = useContext(AuthContext)

  if (!context) {
    throw new Error('useAuth must be used inside an AuthProvider')
  }

  return context
}
