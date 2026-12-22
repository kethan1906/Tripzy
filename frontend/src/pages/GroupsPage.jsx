import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { Plus, Users } from 'lucide-react'
import { groupsAPI } from '../services/api'
import { useAction } from '../hooks/useAction'
import { Button, Empty, PageHeader, Panel, QueryState } from '../components/ui'
import GroupFormModal from '../components/groups/GroupFormModal'
import { plural } from '../utils/format'

export default function GroupsPage() {
  const navigate = useNavigate()
  const [creating, setCreating] = useState(false)
  const [code, setCode] = useState('')
  const groups = useQuery({ queryKey: ['groups'], queryFn: groupsAPI.getAll })
  const join = useAction(groupsAPI.join, { refresh: [['groups']], success: ({ group }) => `Joined ${group.name}`, onSuccess: ({ group }) => navigate(`/groups/${group._id}`) })

  return (
    <>
      <PageHeader title="Groups" intro="Share a plan, vote on it and split what it costs.">
        <Button variant="primary" onClick={() => setCreating(true)}><Plus size={18} aria-hidden /> New group</Button>
      </PageHeader>
      <Panel title="Have an invite code?">
        <form className="flex max-w-md gap-3" onSubmit={(e) => { e.preventDefault(); join.mutate(code.trim()) }}>
          <input className="input uppercase tracking-widest" aria-label="Invite code" placeholder="A1B2C3" required minLength={6} maxLength={6} value={code} onChange={(e) => setCode(e.target.value)} />
          <Button type="submit" busy={join.isPending}>Join</Button>
        </form>
      </Panel>
      <QueryState query={groups}>
        {({ groups: list }) => (list.length === 0 ? (
          <Empty icon={Users} title="No groups yet"><Button variant="primary" onClick={() => setCreating(true)}>Create a group</Button></Empty>
        ) : (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {list.map((g) => {
              const members = g.members.filter((m) => m.status === 'active')
              return (
                <article key={g._id} className="ticket">
                  <div className="flex-1 p-[18px]">
                    <h2 className="panel-title"><Link to={`/groups/${g._id}`} className="no-underline hover:underline">{g.name}</Link></h2>
                    {g.description && <p className="mt-1">{g.description}</p>}
                    {g.trip && <p className="soft mt-1">Trip: {g.trip.title}</p>}
                  </div>
                  <div className="ticket-stub flex items-center justify-between gap-3">
                    <span title={members.map((m) => m.user.name).join(', ')}>{plural(members.length, 'member')}</span>
                    <Link to={`/groups/${g._id}`} className="btn btn-small btn-primary">Open</Link>
                  </div>
                </article>
              )
            })}
          </div>
        ))}
      </QueryState>
      {creating && <GroupFormModal onClose={() => setCreating(false)} onSaved={(g) => navigate(`/groups/${g._id}`)} />}
    </>
  )
}
