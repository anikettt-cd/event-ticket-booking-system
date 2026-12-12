import { useState, type FormEvent } from 'react'
import { bookEvent, type TicketEvent } from '../../../lib/api'
import { priceFormat } from '../../../lib/format'

interface BookingDialogProps {
  event: TicketEvent
  seatsLeft: number
  onClose: () => void
  onBooked: (tickets: number) => void
}

function BookingDialog(props: BookingDialogProps) {
  const { event, seatsLeft, onClose, onBooked } = props
  const [value, setValue] = useState('1')
  const [error, setError] = useState('')
  const [isSaving, setIsSaving] = useState(false)
  const tickets = Number(value)
  const isValid =
    Number.isInteger(tickets) && tickets >= 1 && tickets <= seatsLeft

  async function handleSubmit(submit: FormEvent<HTMLFormElement>) {
    submit.preventDefault()
    if (!isValid) {
      setError(`Enter a whole number from 1 to ${seatsLeft}.`)
      return
    }

    setError('')
    setIsSaving(true)
    try {
      await bookEvent(event.id, tickets)
      onBooked(tickets)
    } catch (reason) {
      setError(
        reason instanceof Error ? reason.message : 'Unable to book tickets.',
      )
      setIsSaving(false)
    }
  }

  return (
    <div
      className="fixed inset-0 z-10 flex items-center justify-center bg-black/50 p-4"
      onKeyDown={(e) => e.key === 'Escape' && !isSaving && onClose()}
    >
      <form
        role="dialog"
        aria-modal="true"
        aria-label={`Book ${event.name}`}
        noValidate
        onSubmit={handleSubmit}
        className="w-full max-w-sm rounded-xl bg-white p-6 shadow-xl"
      >
        <h3 className="text-xl font-bold text-slate-900">{event.name}</h3>

        <label className="mt-4 block text-sm font-medium text-slate-700">
          Number of tickets
          <input
            type="number"
            min={1}
            max={seatsLeft}
            autoFocus
            value={value}
            onChange={(e) => setValue(e.target.value)}
            className="mt-1 w-full rounded-lg bg-gray-100 px-3 py-2"
          />
        </label>

        {isValid && (
          <p className="mt-3 font-semibold text-slate-900">
            {`Total: ${priceFormat.format(tickets * Number(event.ticket_price))}`}
          </p>
        )}
        {error && (
          <p role="alert" className="mt-3 text-sm text-red-600">
            {error}
          </p>
        )}

        <div className="mt-5 flex justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            disabled={isSaving}
            className="rounded-lg border border-slate-300 px-4 py-2 text-slate-700"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={isSaving}
            className="rounded-lg bg-rose-600 px-4 py-2 font-semibold text-white hover:bg-rose-700 disabled:opacity-60"
          >
            {isSaving ? 'Booking...' : 'Confirm booking'}
          </button>
        </div>
      </form>
    </div>
  )
}

export default BookingDialog
