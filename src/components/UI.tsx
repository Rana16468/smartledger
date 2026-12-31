import { ReactNode } from 'react'
import { Inbox, TrendingDown, TrendingUp } from 'lucide-react'
import { useTranslation } from 'react-i18next'
export const PageHead = ({ title, sub, action }: { title: string; sub?: string; action?: ReactNode }) => (
  <PageHeadContent title={title} sub={sub} action={action} />)
const PageHeadContent = ({ title, sub, action }: { title: string; sub?: string; action?: ReactNode }) => {
  const { t } = useTranslation()
  return <div className="mb-5 flex flex-wrap items-end justify-between gap-3 sm:mb-6"><div><h1 className="text-xl font-bold sm:text-2xl">{t(title)}</h1>{sub && <p className="text-sm text-slate-500 dark:text-slate-400">{t(sub)}</p>}</div>{action}</div>
}
export const Stat = ({ label, value, up, icon }: { label: string; value: string; up?: boolean; icon: ReactNode }) => {
  const { t } = useTranslation()
  return (
  <div className="card"><div className="flex items-center justify-between text-sm text-slate-500">{t(label)}<span className="rounded-lg bg-brand-50 p-2 text-brand-500 dark:bg-slate-800">{icon}</span></div>
    <div className="mt-2 text-2xl font-bold">{value}</div>{up !== undefined && <div className={`mt-1 flex items-center gap-1 text-xs ${up ? 'text-emerald-600' : 'text-rose-600'}`}>{up ? <TrendingUp size={14} /> : <TrendingDown size={14} />}{t("vs last month")}</div>}</div>
  )
}
export const Empty = ({ text = 'Nothing here yet', hint }: { text?: string; hint?: string }) => {
  const { t } = useTranslation()
  return <div className="flex flex-col items-center gap-2 py-14 text-center text-slate-500 dark:text-slate-400"><Inbox size={36} /><div className="font-semibold">{t(text)}</div>{hint && <div className="text-sm">{t(hint)}</div>}</div>
}
const tone: Record<string, string> = { Paid: 'emerald', Reconciled: 'emerald', Income: 'emerald', In: 'emerald', Pending: 'amber', Unpaid: 'amber', Savings: 'sky', Adjustment: 'amber', Overdue: 'rose', Expense: 'rose', Out: 'rose' }
export const Badge = ({ v }: { v: string }) => { const t = tone[v] || 'slate'; const c: Record<string, string> = { emerald: 'bg-emerald-100 text-emerald-700', amber: 'bg-amber-100 text-amber-700', rose: 'bg-rose-100 text-rose-700', sky: 'bg-sky-100 text-sky-700', slate: 'bg-slate-100 text-slate-600' }; return <span className={`badge ${c[t]}`}>{v}</span> }
export const Skeleton = () => <div className="space-y-3 p-5">{[...Array(6)].map((_, i) => <div key={i} className="h-8 animate-pulse rounded-lg bg-slate-100 dark:bg-slate-800" />)}</div>
