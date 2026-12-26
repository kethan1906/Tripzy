import { useState } from 'react'
import { Check, Plus } from 'lucide-react'
import { groupsAPI } from '../../services/api'
import { useAction } from '../../hooks/useAction'
import { plural } from '../../utils/format'
import { Button, Empty, Field, Modal } from '../ui'

function PollModal({ groupId, onClose }) {
  const [question, setQuestion] = useState('')
  const [options, setOptions] = useState(['', ''])
  const [allowMultiple, setAllowMultiple] = useState(false)
  const create = useAction((data) => groupsAPI.createPoll(groupId, data), { refresh: [['group', groupId]], onSuccess: onClose })
  const filled = options.map((o) => o.trim()).filter(Boolean)
  return (
    <Modal title="New poll" onClose={onClose}>
      <form className="grid gap-4" onSubmit={(e) => { e.preventDefault(); create.mutate({ question, options: filled, allowMultiple }) }}>
        <Field label="Question"><input className="input" required maxLength={200} value={question} onChange={(e) => setQuestion(e.target.value)} /></Field>
        {options.map((o, i) => <Field key={i} label={`Option ${i + 1}`}><input className="input" maxLength={100} value={o} onChange={(e) => setOptions(options.map((x, j) => (j === i ? e.target.value : x)))} /></Field>)}
        {options.length < 10 && <Button small className="justify-self-start" onClick={() => setOptions([...options, ''])}><Plus size={15} aria-hidden /> Add option</Button>}
        <label className="check"><input type="checkbox" checked={allowMultiple} onChange={(e) => setAllowMultiple(e.target.checked)} /> Allow more than one choice</label>
        <Button type="submit" variant="primary" className="justify-self-end" disabled={filled.length < 2} busy={create.isPending}>Create poll</Button>
      </form>
    </Modal>
  )
}

export default function PollsTab({ group, userId, isOwner }) {
  const [creating, setCreating] = useState(false)
  const refresh = { refresh: [['group', group._id]] }
  const vote = useAction(({ poll, option }) => groupsAPI.vote(group._id, poll, option), refresh)
  const close = useAction((poll) => groupsAPI.closePoll(group._id, poll), refresh)
  return (
    <div className="grid gap-5">
      <Button className="justify-self-start" onClick={() => setCreating(true)}><Plus size={17} aria-hidden /> New poll</Button>
      {group.polls.length === 0 && <Empty title="No polls yet"><p>Ask the group something.</p></Empty>}
      {[...group.polls].reverse().map((poll) => {
        const total = poll.options.reduce((sum, o) => sum + o.votes.length, 0)
        return (
          <section key={poll._id} className="rule grid gap-3 pt-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-lg font-bold">{poll.question}</h3>
              {!poll.isOpen ? <span className="badge">Closed</span> : (isOwner || poll.createdBy === userId) && <Button small busy={close.isPending} onClick={() => close.mutate(poll._id)}>Close poll</Button>}
            </div>
            {poll.options.map((o) => {
              const mine = o.votes.includes(userId)
              const share = total ? Math.round((o.votes.length / total) * 100) : 0
              return (
                <button key={o._id} type="button" aria-pressed={mine} disabled={!poll.isOpen || vote.isPending} onClick={() => vote.mutate({ poll: poll._id, option: o._id })}
                  className="relative overflow-hidden rounded-lg border border-[var(--field-line)] bg-white px-3.5 py-2.5 text-left enabled:hover:bg-[var(--caption)]">
                  <span className="absolute inset-y-0 left-0 bg-[var(--info-tint)]" style={{ width: `${share}%` }} aria-hidden />
                  <span className="relative flex justify-between gap-3"><span className="flex items-center gap-2 font-bold">{mine && <Check size={16} aria-label="Your vote" />}{o.label}</span><span className="tabular-nums">{o.votes.length}</span></span>
                </button>
              )
            })}
            <p className="hint">{plural(total, 'vote')}{poll.allowMultiple ? ', several choices allowed' : ''}{poll.isOpen ? '. Choose your option again to take the vote back.' : ''}</p>
          </section>
        )
      })}
      {creating && <PollModal groupId={group._id} onClose={() => setCreating(false)} />}
    </div>
  )
}
