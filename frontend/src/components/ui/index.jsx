/** Shared building blocks of the comic-panel design system. */
import { useEffect, useId, useRef } from 'react'
import { Loader2, X } from 'lucide-react'
import clsx from 'clsx'
import { errorMessage } from '../../utils/format'

export function Button({ children, busy = false, variant, small, className, disabled, type = 'button', ...props }) {
  return (
    <button
      type={type} disabled={disabled || busy} aria-busy={busy || undefined}
      className={clsx('btn', variant && `btn-${variant}`, small && 'btn-small', className)} {...props}
    >
      {busy && <Loader2 size={16} className="animate-spin" aria-hidden />}
      {children}
    </button>
  )
}

export function PageHeader({ title, intro, children }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
      <div className="min-w-0">
        <h1 className="page-title">{title}</h1>
        {intro && <p className="soft mt-1 max-w-[62ch]">{intro}</p>}
      </div>
      {children && <div className="flex flex-wrap items-center gap-3">{children}</div>}
    </div>
  )
}

export function Panel({ title, actions, children, className }) {
  return (
    <section className={clsx('panel', className)}>
      {title && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h2 className="panel-title">{title}</h2>
          {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
        </div>
      )}
      {children}
    </section>
  )
}

export function Kpi({ label, value, note }) {
  return (
    <div className="kpi">
      <div className="kpi-label">{label}</div>
      <div className="kpi-value">{value}</div>
      {note && <div className="kpi-note">{note}</div>}
    </div>
  )
}

export function Field({ label, hint, className, children }) {
  return (
    <label className={clsx('field', className)}>
      <span className="label">{label}</span>
      {children}
      {hint && <span className="hint">{hint}</span>}
    </label>
  )
}

export function Loading({ label = 'Loading...' }) {
  return (
    <div className="flex items-center justify-center gap-3 py-14 font-bold" role="status">
      <span className="spinner" aria-hidden /> {label}
    </div>
  )
}

export function Empty({ icon: Icon, title, children }) {
  return (
    <div className="empty">
      {Icon && <Icon size={34} aria-hidden />}
      <p className="text-lg font-bold text-ink">{title}</p>
      {children}
    </div>
  )
}

export function ErrorNotice({ error, onRetry }) {
  return (
    <div className="notice error" role="alert">
      <span>{errorMessage(error)}</span>
      {onRetry && <Button small onClick={onRetry}>Try again</Button>}
    </div>
  )
}

/** Loading, error and content states of one query. */
export function QueryState({ query, label, children }) {
  if (query.isPending) return <Loading label={label} />
  if (query.isError) return <ErrorNotice error={query.error} onRetry={query.refetch} />
  return children(query.data.data)
}

/** Modal dialog built on <dialog>, which traps focus and closes on Escape. */
export function Modal({ title, onClose, children, wide }) {
  const ref = useRef(null)
  const titleId = useId()
  useEffect(() => {
    const dialog = ref.current
    if (!dialog.open) dialog.showModal()
    return () => dialog.close()
  }, [])
  return (
    <dialog
      ref={ref} aria-labelledby={titleId} onCancel={(e) => { e.preventDefault(); onClose() }}
      onMouseDown={(e) => { if (e.target === ref.current) onClose() }}
      className={clsx('m-auto w-[calc(100%-32px)] rounded-[10px] bg-transparent p-0 pb-1.5 pr-1.5 text-ink backdrop:bg-[#16213e]/70', wide ? 'max-w-2xl' : 'max-w-lg')}
    >
      <div className="panel pop-in">
        <div className="mb-4 flex items-start justify-between gap-4">
          <h2 id={titleId} className="panel-title">{title}</h2>
          <button type="button" className="icon-btn shrink-0" onClick={onClose} aria-label="Close"><X size={18} /></button>
        </div>
        {children}
      </div>
    </dialog>
  )
}

export function ConfirmModal({ title, children, confirmLabel, busy, onConfirm, onClose }) {
  return (
    <Modal title={title} onClose={onClose}>
      <p>{children}</p>
      <div className="mt-5 flex justify-end gap-3">
        <Button onClick={onClose}>Keep it</Button>
        <Button variant="danger" busy={busy} onClick={onConfirm}>{confirmLabel}</Button>
      </div>
    </Modal>
  )
}

const CROWD_LABEL = { low: 'Low crowd', medium: 'Medium crowd', high: 'High crowd' }
export function CrowdBadge({ level }) {
  return level ? <span className={clsx('badge', level)}>{CROWD_LABEL[level]}</span> : null
}

const STATUS_TONE = { planning: 'info', confirmed: 'low', ongoing: 'medium', cancelled: 'high' }
export function StatusBadge({ status }) {
  return <span className={clsx('badge capitalize', STATUS_TONE[status])}>{status}</span>
}

/** Horizontal bars, largest value first. `items` is [{ label, value, text }]. */
export function BarList({ items }) {
  const max = Math.max(...items.map((i) => i.value))
  return (
    <ul className="m-0 grid list-none gap-3 p-0">
      {items.map(({ label, value, text }) => (
        <li key={label} className="grid grid-cols-[1fr_auto] gap-x-3 gap-y-1 text-[15px]">
          <span className="capitalize">{label}</span><strong className="tabular-nums">{text}</strong>
          <div className="bar-track col-span-2"><div className="bar-fill" style={{ width: `${(value / max) * 100}%` }} /></div>
        </li>
      ))}
    </ul>
  )
}

export function Tabs({ tabs, active, onChange, label }) {
  return (
    <div role="tablist" aria-label={label} className="flex flex-wrap gap-2">
      {tabs.map(({ id, label: text, icon: Icon }) => (
        <button key={id} type="button" role="tab" aria-selected={active === id} className="toggle" onClick={() => onChange(id)}>
          {Icon && <Icon size={16} aria-hidden />}{text}
        </button>
      ))}
    </div>
  )
}

/** Choose several values from a list of words. */
export function ToggleGroup({ options, value, onChange, label }) {
  const toggle = (o) => onChange(value.includes(o) ? value.filter((v) => v !== o) : [...value, o])
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-2">
      {options.map((o) => (
        <button key={o} type="button" className="toggle capitalize" aria-pressed={value.includes(o)} onClick={() => toggle(o)}>{o}</button>
      ))}
    </div>
  )
}

export function SavedCopyNotice({ response }) {
  if (!response?.savedAt) return null
  return <p className="notice">Showing a copy saved on {new Date(response.savedAt).toLocaleString()}. Changes need a connection.</p>
}
