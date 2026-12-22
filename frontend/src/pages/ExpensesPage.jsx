import { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { Pencil, Plus, Trash2, Wallet } from 'lucide-react'
import { expensesAPI, tripsAPI } from '../services/api'
import { useAction } from '../hooks/useAction'
import { BarList, Button, Empty, Field, Modal, PageHeader, Panel, QueryState } from '../components/ui'
import BudgetMeter from '../components/ui/BudgetMeter'
import { formatDay, localDate, money } from '../utils/format'

const CATEGORIES = ['transport', 'accommodation', 'food', 'activities', 'shopping', 'health', 'communication', 'misc']
const PAYMENTS = ['card', 'cash', 'online', 'other']

function ExpenseModal({ expense, tripId, trips, onClose }) {
  const [form, setForm] = useState({
    title: expense?.title || '', amount: expense?.amount ?? '', category: expense?.category || 'food',
    date: expense?.date.slice(0, 10) || localDate(), paymentMethod: expense?.paymentMethod || 'card', trip: tripId || '',
  })
  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value })
  const save = useAction((data) => (expense ? expensesAPI.update(expense._id, data) : expensesAPI.create(data)), {
    refresh: [['expenses'], ['alerts']], success: expense ? 'Expense updated' : 'Expense added', onSuccess: onClose,
  })
  return (
    <Modal title={expense ? 'Edit expense' : 'Add expense'} onClose={onClose}>
      <form className="grid gap-4 sm:grid-cols-2" onSubmit={(e) => { e.preventDefault(); save.mutate({ ...form, amount: Number(form.amount), trip: form.trip || undefined }) }}>
        <Field label="What for" className="sm:col-span-2"><input className="input" required maxLength={120} value={form.title} onChange={set('title')} placeholder="Lunch near the fort" /></Field>
        <Field label="Amount (USD)"><input type="number" min="0.01" step="0.01" className="input" required value={form.amount} onChange={set('amount')} /></Field>
        <Field label="Date"><input type="date" className="input" required value={form.date} onChange={set('date')} /></Field>
        <Field label="Category"><select className="input capitalize" value={form.category} onChange={set('category')}>{CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select></Field>
        <Field label="Paid by"><select className="input capitalize" value={form.paymentMethod} onChange={set('paymentMethod')}>{PAYMENTS.map((p) => <option key={p}>{p}</option>)}</select></Field>
        {!expense && (
          <Field label="Trip" className="sm:col-span-2"><select className="input" value={form.trip} onChange={set('trip')}><option value="">No trip</option>{trips.map((t) => <option key={t._id} value={t._id}>{t.title}</option>)}</select></Field>
        )}
        <div className="flex justify-end gap-3 sm:col-span-2"><Button onClick={onClose}>Cancel</Button><Button type="submit" variant="primary" busy={save.isPending}>Save</Button></div>
      </form>
    </Modal>
  )
}

function TripBudget({ tripId }) {
  const analysis = useQuery({ queryKey: ['expenses', tripId, 'analysis'], queryFn: () => expensesAPI.getAnalysis(tripId) })
  return (
    <QueryState query={analysis}>
      {({ analysis: a }) => {
        const days = Object.entries(a.dailySpending).sort()
        return (
          <>
            <Panel title="Budget">
              <BudgetMeter analysis={a} />
              {days.length > 0 && <p className="soft mt-2">On days with spending you average {money(a.averagePerSpendingDay)}.</p>}
            </Panel>
            {days.length > 0 && <Panel title="By day"><BarList items={days.map(([d, v]) => ({ label: formatDay(d, { weekday: 'short', day: 'numeric', month: 'short' }), value: v, text: money(v) }))} /></Panel>}
          </>
        )
      }}
    </QueryState>
  )
}

export default function ExpensesPage() {
  const { tripId } = useParams()
  const navigate = useNavigate()
  const [editing, setEditing] = useState(null)      // an expense, or 'new'
  const trips = useQuery({ queryKey: ['trips'], queryFn: tripsAPI.getAll })
  const expenses = useQuery({ queryKey: ['expenses', tripId || 'all'], queryFn: () => expensesAPI.getAll(tripId) })
  const remove = useAction((id) => expensesAPI.remove(id), { refresh: [['expenses']], success: 'Expense deleted' })
  const allTrips = trips.data?.data.trips || []

  return (
    <>
      <PageHeader title="Expenses" intro="Bookings are added automatically. Add everything else here.">
        <select className="input !w-auto" aria-label="Trip" value={tripId || ''} onChange={(e) => navigate(e.target.value ? `/expenses/${e.target.value}` : '/expenses')}>
          <option value="">All expenses</option>{allTrips.map((t) => <option key={t._id} value={t._id}>{t.title}</option>)}
        </select>
        <Button variant="primary" onClick={() => setEditing('new')}><Plus size={18} aria-hidden /> Add expense</Button>
      </PageHeader>
      <QueryState query={expenses}>
        {({ expenses: list, summary, totalSpent }) => (
          <div className="grid items-start gap-6 lg:grid-cols-[5fr_7fr]">
            <div className="grid gap-6">
              {tripId && <TripBudget tripId={tripId} />}
              {summary.length > 0 && <Panel title="By category"><BarList items={summary.map((c) => ({ label: c._id, value: c.total, text: money(Math.round(c.total * 100) / 100) }))} /></Panel>}
            </div>
            <Panel title={`Total ${money(totalSpent)}`}>
              {list.length === 0 ? (
                <Empty icon={Wallet} title="Nothing recorded"><Button variant="primary" onClick={() => setEditing('new')}>Add the first expense</Button></Empty>
              ) : (
                <ul className="m-0 grid list-none gap-3 p-0">
                  {list.map((e) => (
                    <li key={e._id} className="rule flex items-center gap-3 pt-3 first:border-0 first:pt-0">
                      <div className="min-w-0 flex-1"><div className="break-words font-bold">{e.title}</div><div className="hint capitalize">{e.category}, {formatDay(e.date)}, {e.paymentMethod}</div></div>
                      <strong className="tabular-nums">{money(e.amount)}</strong>
                      {e.booking ? <span className="tag">Booking</span> : (
                        <>
                          <button type="button" className="icon-btn" aria-label={`Edit ${e.title}`} onClick={() => setEditing(e)}><Pencil size={15} /></button>
                          <button type="button" className="icon-btn" aria-label={`Delete ${e.title}`} disabled={remove.isPending} onClick={() => remove.mutate(e._id)}><Trash2 size={15} /></button>
                        </>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </Panel>
          </div>
        )}
      </QueryState>
      {editing && <ExpenseModal expense={editing === 'new' ? null : editing} tripId={tripId} trips={allTrips} onClose={() => setEditing(null)} />}
    </>
  )
}
