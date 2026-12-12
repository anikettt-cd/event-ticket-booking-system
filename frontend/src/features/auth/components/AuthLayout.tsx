import { Drama, Music, Presentation, Ticket, Trophy } from 'lucide-react'
import type { ReactNode } from 'react'
import concertImage from '../../../assets/concert.jpg'

interface AuthLayoutProps {
  title: string
  subtitle: string
  children: ReactNode
}

const EVENT_ICONS = [Music, Presentation, Trophy, Drama]

/** Shared frame for the login and registration pages. */
function AuthLayout({ title, subtitle, children }: AuthLayoutProps) {
  return (
    <main
      className="flex min-h-screen items-center justify-center bg-cover bg-center px-4 py-10"
      style={{
        backgroundImage: `linear-gradient(rgba(76, 5, 25, 0.72), rgba(31, 34, 51, 0.82)), url(${concertImage})`,
      }}
    >
      <div className="grid w-full max-w-4xl overflow-hidden rounded-2xl bg-white shadow-2xl md:grid-cols-2">
        <aside className="hidden flex-col justify-between bg-[#1F2233] p-10 text-white md:flex">
          <p className="text-sm text-slate-300">
            Concerts, conferences, sports and theatre
          </p>
          <p className="my-16 text-4xl font-bold leading-tight">
            Your next night out starts here
          </p>
          <div className="flex gap-6 text-rose-300" aria-hidden="true">
            {EVENT_ICONS.map((Icon, index) => (
              <Icon key={index} size={28} strokeWidth={1.5} />
            ))}
          </div>
        </aside>

        <section className="p-8 sm:p-10">
          <div className="mb-8 flex items-center gap-2 text-[#1F2233]">
            <Ticket className="text-rose-600" aria-hidden="true" />
            <span className="text-xl font-bold">BookYourPass</span>
          </div>
          <h1 className="text-3xl font-bold text-slate-900">{title}</h1>
          <p className="mt-2 mb-6 text-sm text-slate-600">{subtitle}</p>
          {children}
        </section>
      </div>
    </main>
  )
}

export default AuthLayout
