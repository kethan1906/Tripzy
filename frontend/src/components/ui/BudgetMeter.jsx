import { money } from '../../utils/format'

export default function BudgetMeter({ analysis }) {
  const { totalBudget, totalSpent, remaining, percentUsed, isOverBudget } = analysis
  const colour = percentUsed >= 100 ? 'var(--high)' : percentUsed >= 90 ? '#e09a1f' : 'var(--low)'
  return (
    <div className="grid gap-2">
      <div className="flex flex-wrap justify-between gap-2"><span>{money(totalSpent)} of {money(totalBudget)}</span><strong>{percentUsed}% used</strong></div>
      <div className="meter" role="meter" aria-label="Budget used" aria-valuenow={Math.min(percentUsed, 100)} aria-valuemin={0} aria-valuemax={100}>
        <div style={{ width: `${Math.min(percentUsed, 100)}%`, background: colour }} />
      </div>
      <p className={isOverBudget ? 'font-bold text-[var(--high)]' : 'soft'}>{isOverBudget ? `${money(-remaining)} over budget` : `${money(remaining)} left`}</p>
    </div>
  )
}
