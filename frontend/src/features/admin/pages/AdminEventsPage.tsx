import NavBar from '../../events/components/NavBar'

function AdminEventsPage() {
  return (
    <div className="min-h-screen bg-slate-50">
      <NavBar />

      <main className="mx-auto max-w-6xl px-4 py-10">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold text-slate-900">
              Manage Events
            </h1>
            <p className="mt-2 text-slate-600">
              Create and manage your events.
            </p>
          </div>

          <button
            type="button"
            className="rounded-lg bg-rose-500 px-5 py-3 font-medium text-white hover:bg-rose-600"
          >
            Create Event
          </button>
        </div>
      </main>
    </div>
  )
}

export default AdminEventsPage