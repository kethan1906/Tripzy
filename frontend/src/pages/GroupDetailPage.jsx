import { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { CalendarDays, Copy, MessageCircle, Pencil, Vote, Wallet } from 'lucide-react'
import toast from 'react-hot-toast'
import { groupsAPI } from '../services/api'
import { useAction } from '../hooks/useAction'
import useAuthStore from '../store/authStore'
import { Button, ConfirmModal, Empty, PageHeader, Panel, QueryState, Tabs } from '../components/ui'
import ChatTab from '../components/groups/ChatTab'
import PollsTab from '../components/groups/PollsTab'
import MoneyTab from '../components/groups/MoneyTab'
import GroupFormModal from '../components/groups/GroupFormModal'
import DayPlan from '../components/itinerary/DayPlan'
import { formatRange } from '../utils/format'

const TABS = [
  { id: 'chat', label: 'Chat', icon: MessageCircle }, { id: 'plan', label: 'Plan', icon: CalendarDays },
  { id: 'polls', label: 'Polls', icon: Vote }, { id: 'money', label: 'Money', icon: Wallet },
]

export default function GroupDetailPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const userId = useAuthStore((s) => s.user._id)
  const [tab, setTab] = useState('chat')
  const [dialog, setDialog] = useState(null)      // 'edit' or 'leave'
  // Polled because the API has no push channel; every tab shares this one query.
  const query = useQuery({ queryKey: ['group', id], queryFn: () => groupsAPI.getOne(id), refetchInterval: 10_000 })
  const leave = useAction((owner) => (owner ? groupsAPI.remove(id) : groupsAPI.leave(id)), { refresh: [['groups']], onSuccess: () => navigate('/groups') })
  const copyCode = async (code) => {
    try {
      await navigator.clipboard.writeText(code)
      toast.success('Invite code copied')
    } catch {
      toast.error(`Could not copy. The code is ${code}.`)
    }
  }

  return (
    <QueryState query={query}>
      {({ group }) => {
        const members = group.members.filter((m) => m.status === 'active')
        const isOwner = members.find((m) => m.user._id === userId)?.role === 'owner'
        return (
          <>
            <PageHeader title={group.name} intro={group.description}>
              <Button onClick={() => copyCode(group.inviteCode)}><Copy size={16} aria-hidden /> Invite code {group.inviteCode}</Button>
              {isOwner && <Button onClick={() => setDialog('edit')}><Pencil size={16} aria-hidden /> Edit</Button>}
              <Button variant="danger" onClick={() => setDialog('leave')}>{isOwner ? 'Delete group' : 'Leave'}</Button>
            </PageHeader>
            <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_280px]">
              <Panel>
                <div className="mb-5"><Tabs label="Group sections" tabs={TABS} active={tab} onChange={setTab} /></div>
                {tab === 'chat' && <ChatTab group={group} userId={userId} />}
                {tab === 'polls' && <PollsTab group={group} userId={userId} isOwner={isOwner} />}
                {tab === 'money' && <MoneyTab group={group} members={members} userId={userId} />}
                {tab === 'plan' && (group.itinerary
                  ? <div className="grid gap-6 pr-1"><h3 className="text-lg font-bold">{group.itinerary.title}</h3>{group.itinerary.days.map((d) => <DayPlan key={d.day} day={d} />)}</div>
                  : <Empty icon={CalendarDays} title="No shared plan"><p>{isOwner ? 'Edit the group to share one of your itineraries.' : 'The group owner can share an itinerary here.'}</p></Empty>)}
              </Panel>
              <Panel title="Members">
                <ul className="m-0 grid list-none gap-3 p-0">
                  {members.map((m) => <li key={m.user._id} className="flex items-center gap-3"><span className="avatar" aria-hidden>{m.user.name[0]}</span>{m.user.name}{m.role === 'owner' && <span className="tag">Owner</span>}</li>)}
                </ul>
                {group.trip && <p className="rule mt-4 pt-3 text-[15px]"><strong>{group.trip.title}</strong><br />{formatRange(group.trip.startDate, group.trip.endDate)}</p>}
              </Panel>
            </div>
            {dialog === 'edit' && <GroupFormModal group={group} onClose={() => setDialog(null)} />}
            {dialog === 'leave' && (
              <ConfirmModal title={isOwner ? 'Delete this group?' : 'Leave this group?'} confirmLabel={isOwner ? 'Delete group' : 'Leave group'} busy={leave.isPending} onClose={() => setDialog(null)} onConfirm={() => leave.mutate(isOwner)}>
                {isOwner ? 'Chat, polls and shared expenses are deleted for everyone.' : 'You can rejoin with the invite code.'}
              </ConfirmModal>
            )}
          </>
        )
      }}
    </QueryState>
  )
}
