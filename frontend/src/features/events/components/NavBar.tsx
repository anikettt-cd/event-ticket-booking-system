import { Ticket } from 'lucide-react'
import { useAuth } from '../../auth/context/AuthContext'

function NavBar() {
  const { logout } = useAuth()

  return (
    <header className="bg-[#1F2233] text-white">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4">
        <div className="flex items-center gap-2">
          <Ticket className="text-rose-400" aria-hidden="true" />
          <span className="text-lg font-bold">BookYourPass</span>
        </div>
        <button
          type="button"
          onClick={logout}
          className="rounded-lg border border-white/30 px-4 py-2 text-sm font-medium transition hover:bg-white/10"
        >
          Log out
        </button>
      </div>
    </header>
  )
}

export default NavBar
