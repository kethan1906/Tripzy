import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Plus } from 'lucide-react'
import { groupsAPI } from '../../services/api'
import { useAction } from '../../hooks/useAction'
import { formatDay, money } from '../../utils/format'
import { Button, Empty, Field, Modal, QueryState } from '../ui'

function SplitModal({ groupId, members, onClose }) {
  const [title, setTitle] = useState('')
  const [amount, setAmount] = useState('')
  const [people, setPeople] = useState(members.map((m) => m.user._id))
  const add = useAction((data) => groupsAPI.addExpense(groupId, data), { refresh: [['group', groupId]], success: 'Expense split', onSuccess: onClose })
  const toggle = (id) => setPeople(people.includes(id) ? people.filter((p) => p !== id) : [...people, id])
  return (
    <Modal title="Split an expense" onClose={onClose}>
      <form className="grid gap-4" onSubmit={(e) => { e.preventDefault(); add.mutate({ title, amount: Number(amount), splitBetween: people }) }}>
        <Field label="What did you pay for?"><input className="input" required maxLength={120} value={title} onChange={(e) => setTitle(e.target.value)} /></Field>
        <Field label="Amount (USD)"><input type="number" min="0.01" step="0.01" className="input" required value={amount} onChange={(e) => setAmount(e.target.value)} /></Field>
        <fieldset className="m-0 grid justify-items-start gap-2 border-0 p-0"><legend className="label mb-1">Split between</legend>
          {members.map((m) => <label key={m.user._id} className="check !font-normal"><input type="checkbox" checked={people.includes(m.user._id)} onChange={() => toggle(m.user._id)} /> {m.user.name}</label>)}
        </fieldset>
        {Number(amount) > 0 && people.length > 0 && <p className="caption">About {money(Math.round((Number(amount) / people.length) * 100) / 100)} each.</p>}
        <Button type="submit" variant="primary" className="justify-self-end" disabled={people.length === 0} busy={add.isPending}>Split it</Button>
      </form>
    </Modal>
  )
}

export default function MoneyTab({ group, members, userId }) {
  const [adding, setAdding] = useState(false)
  const balances = useQuery({ queryKey: ['group', group._id, 'balances'], queryFn: () => groupsAPI.getBalances(group._id) })
  const settle = useAction((id) => groupsAPI.settle(group._id, id), { refresh: [['group', group._id]], success: 'Settled' })
  return (
    <div className="grid gap-6">
      <Button className="justify-self-start" onClick={() => setAdding(true)}><Plus size={17} aria-hidden /> Split an expense</Button>
      <section className="grid gap-3">
        <h3 className="list-title">Who owes whom</h3>
        <QueryState query={balances}>
          {({ debts }) => (debts.length === 0 ? <p className="soft italic">Everyone is square.</p> : (
            <ul className="m-0 grid list-none gap-2 p-0">
              {debts.map((d) => {
                const other = d.from === userId ? d.to : d.to === userId ? d.from : null
                return (
                  <li key={d.from + d.to} className="caption flex flex-wrap items-center justify-between gap-3 !text-base">
                    <span><strong>{d.from === userId ? 'You' : d.fromName}</strong> {d.from === userId ? 'owe' : 'owes'} <strong>{d.to === userId ? 'you' : d.toName}</strong> {money(d.amount)}</span>
                    {other && <Button small busy={settle.isPending} onClick={() => settle.mutate(other)}>Mark as paid</Button>}
                  </li>
                )
              })}
            </ul>
          ))}
        </QueryState>
      </section>
      <section className="grid gap-3">
        <h3 className="list-title">Shared expenses{balances.data && `, ${money(balances.data.data.totalGroupSpend)} in total`}</h3>
        {group.groupExpenses.length === 0 ? <Empty title="Nothing split yet" /> : (
          <ul className="m-0 grid list-none gap-3 p-0">
            {[...group.groupExpenses].reverse().map((e) => (
              <li key={e._id} className="rule flex justify-between gap-3 pt-3 first:border-0 first:pt-0">
                <div><strong>{e.title}</strong><div className="hint">Paid by {e.paidBy?.name}, {formatDay(e.createdAt)}. Split between {e.splits.map((s) => s.user?.name).join(', ')}</div></div>
                <strong className="tabular-nums">{money(e.amount)}</strong>
              </li>
            ))}
          </ul>
        )}
      </section>
      {adding && <SplitModal groupId={group._id} members={members} onClose={() => setAdding(false)} />}
    </div>
  )
}
