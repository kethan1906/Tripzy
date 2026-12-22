import { useEffect, useRef, useState } from 'react'
import { format } from 'date-fns'
import clsx from 'clsx'
import { groupsAPI } from '../../services/api'
import { useAction } from '../../hooks/useAction'
import { Button } from '../ui'

export default function ChatTab({ group, userId }) {
  const [message, setMessage] = useState('')
  const thread = useRef(null)
  const send = useAction((text) => groupsAPI.sendMessage(group._id, text), { refresh: [['group', group._id]], onSuccess: () => setMessage('') })
  const messages = group.chatMessages
  useEffect(() => { thread.current?.scrollTo(0, thread.current.scrollHeight) }, [messages.length])
  return (
    <div className="grid gap-4">
      <div ref={thread} className="flex max-h-[420px] flex-col gap-3 overflow-y-auto pr-2" role="log" aria-label="Messages">
        {messages.length === 0 && <p className="soft italic">No messages yet. Say hello.</p>}
        {messages.map((m) => {
          const mine = m.user?._id === userId
          return (
            <div key={m._id} className={clsx('say', mine ? 'mine' : 'theirs')}>
              <div className="hint">{mine ? 'You' : m.user?.name || 'Former user'}, {format(new Date(m.timestamp), 'd MMM HH:mm')}</div>
              {m.message}
            </div>
          )
        })}
      </div>
      <form className="flex gap-3" onSubmit={(e) => { e.preventDefault(); if (message.trim()) send.mutate(message.trim()) }}>
        <input className="input" aria-label="Message" placeholder="Write a message" maxLength={1000} value={message} onChange={(e) => setMessage(e.target.value)} />
        <Button type="submit" variant="primary" busy={send.isPending}>Send</Button>
      </form>
    </div>
  )
}
