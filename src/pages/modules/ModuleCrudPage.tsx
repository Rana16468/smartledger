import { useEffect, useMemo, useState } from 'react'
import { ArrowUpDown, ChevronLeft, ChevronRight, Plus, Search, Trash2 } from 'lucide-react'
import { MODS, Mod, ModuleKey, Row } from '../../lib/modules'
import { crud, useAppDispatch, useAppSelector, useMoney } from '../../store'
import { Badge, Empty, PageHead, Skeleton } from '../../components/UI'
import Modal from '../../components/Modal'
import { useTranslation } from 'react-i18next'

const PER = 6
function AddForm({ m, onDone, initial }: { m: Mod; onDone: () => void; initial?: Row }) {
  const { t } = useTranslation()
  const d = useAppDispatch()
  const [v, setV] = useState<Record<string, any>>(() => ({
    ...Object.fromEntries(m.fields.map(f => [f.key, initial?.[f.key] ?? (f.type === 'select' ? f.options![0] : f.type === 'date' ? new Date().toISOString().slice(0, 10) : '')])),
    debitAccount: m.fields.find(f => f.key === 'account')?.options?.[0] || '',
    creditAccount: m.fields.find(f => f.key === 'account')?.options?.[5] || '',
    amount: '',
  }))
  const [err, setErr] = useState<Record<string, string>>({})
  const submit = (e: React.FormEvent) => {
    e.preventDefault(); const er: Record<string, string> = {}
    const fields = m.key === 'journal' && !initial ? m.fields.filter(f => !['account', 'debit', 'credit'].includes(f.key)) : m.fields
    fields.forEach(f => { const x = String(v[f.key]).trim(); if (f.type === 'number' ? x === '' || isNaN(Number(x)) : !x) er[f.key] = t('{{label}} is required', { label: t(f.label) }) })
    if (m.key === 'journal' && !initial) {
      if (!Number.isFinite(Number(v.amount)) || Number(v.amount) <= 0) er.amount = t('Enter an amount greater than zero')
      if (v.debitAccount === v.creditAccount) er.creditAccount = t('Choose a different credit account')
    }
    setErr(er); if (Object.keys(er).length) return
    const data = Object.fromEntries(fields.map(f => [f.key, f.type === 'number' ? Number(v[f.key]) : v[f.key]]))
    if (m.key === 'journal' && !initial) {
      const ref = String(v.ref).trim() || `JE-${Date.now()}`
      const amount = Number(v.amount)
      d(crud[m.key].actions.add({ ...data, ref, account: v.debitAccount, debit: amount, credit: 0 }))
      d(crud[m.key].actions.add({ ...data, ref, account: v.creditAccount, debit: 0, credit: amount }))
      console.log('JOURNAL_ENTRY_SUBMITTED', { ...data, ref, debitAccount: v.debitAccount, creditAccount: v.creditAccount, amount })
    } else if (initial) {
      d(crud[m.key].actions.update({ ...initial, ...data }))
      console.log('RECORD_UPDATED', { module: m.key, id: initial.id, data })
    } else {
      d(crud[m.key].actions.add(data))
      console.log(`${m.key.toUpperCase()}_CREATED`, data)
    }
    onDone()
  }
  const fields = m.key === 'journal' && !initial ? m.fields.filter(f => !['account', 'debit', 'credit'].includes(f.key)) : m.fields
  return <form onSubmit={submit} className="space-y-3">
    {fields.map(f => <label key={f.key} className="block text-sm font-medium">{t(f.label)}
      {f.type === 'select' ? <select className="input mt-1" value={v[f.key]} onChange={e => setV({ ...v, [f.key]: e.target.value })}>{f.options!.map(o => <option key={o}>{t(o)}</option>)}</select>
        : <input className="input mt-1" type={f.type || 'text'} value={v[f.key]} onChange={e => setV({ ...v, [f.key]: e.target.value })} />}
      {err[f.key] && <span className="text-xs text-rose-600">{err[f.key]}</span>}</label>)}
    {m.key === 'journal' && !initial && <>
      {(['debitAccount', 'creditAccount'] as const).map((field, index) => <label key={field} className="block text-sm font-medium">{t(index === 0 ? 'Debit account' : 'Credit account')}
        <select className="input mt-1" value={v[field]} onChange={e => setV({ ...v, [field]: e.target.value })}>{m.fields.find(f => f.key === 'account')?.options?.map(option => <option key={option}>{t(option)}</option>)}</select>
        {err[field] && <span className="text-xs text-rose-600">{err[field]}</span>}</label>)}
      <label className="block text-sm font-medium">{t('Amount')}<input className="input mt-1" type="number" min="0.01" step="0.01" value={v.amount} onChange={e => setV({ ...v, amount: e.target.value })} />{err.amount && <span className="text-xs text-rose-600">{err.amount}</span>}</label>
      <p className="text-xs text-slate-500">{t('This entry creates matching debit and credit lines automatically.')}</p>
    </>}
    <button className="btn w-full justify-center">{t('Save')}</button></form>
}

function ModView({ m }: { m: Mod }) {
  const { t } = useTranslation()
  const d = useAppDispatch(); const money = useMoney(); const s = useAppSelector(st => st[m.key]); const act = crud[m.key].actions
  const [loading, setLoading] = useState(true); const [page, setPage] = useState(1); const [sort, setSort] = useState<{ k: string; dir: 1 | -1 } | null>(null); const [open, setOpen] = useState(false); const [editing, setEditing] = useState<Row | undefined>()
  useEffect(() => { const t = setTimeout(() => setLoading(false), 350); return () => clearTimeout(t) }, [])
  useEffect(() => setPage(1), [s.q, s.filter])
  const filterField = m.fields.find(f => f.key === m.filter)
  const rows = useMemo(() => {
    let r = s.items.filter((x: Row) => (s.filter === 'All' || x[m.filter!] === s.filter) && Object.values(x).join(' ').toLowerCase().includes(s.q.toLowerCase()))
    if (sort) r = [...r].sort((a: Row, b: Row) => (a[sort.k] > b[sort.k] ? 1 : -1) * sort.dir)
    return r
  }, [s, sort, m])
  const pages = Math.max(1, Math.ceil(rows.length / PER)); const view = rows.slice((page - 1) * PER, page * PER)
  return <>
    <PageHead title={t(m.title)} sub={t(m.blurb)} action={<button className="btn" onClick={() => setOpen(true)}><Plus size={16} />{t('Add new')}</button>} />
    <div className="card p-0">
      <div className="flex flex-wrap gap-3 border-b border-slate-200 p-4 dark:border-slate-800">
        <div className="relative min-w-[200px] flex-1"><Search size={16} className="absolute left-3 top-2.5 text-slate-400" /><input className="input pl-9" placeholder={t("Search…")} value={s.q} onChange={e => d(act.setQ(e.target.value))} /></div>
        {filterField && <select className="input w-auto" value={s.filter} onChange={e => d(act.setFilter(e.target.value))}><option value="All">{t('All')}</option>{filterField.options?.map(o => <option key={o} value={o}>{t(o)}</option>)}</select>}
      </div>
      {loading ? <Skeleton /> : view.length === 0 ? <Empty text="No records found" hint="Try a different search or add a new record." /> :
        <div className="overflow-x-auto"><table className="w-full text-sm"><thead className="text-left text-xs uppercase text-slate-500"><tr>
          {m.fields.map(f => <th key={f.key} className="px-4 py-3"><button className="inline-flex items-center gap-1" onClick={() => setSort({ k: f.key, dir: sort?.k === f.key && sort.dir === 1 ? -1 : 1 })}>{t(f.label)}<ArrowUpDown size={12} /></button></th>)}<th /></tr></thead>
          <tbody>{view.map((r: Row) => <tr key={r.id} className="border-t border-slate-100 hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800/50">
            {m.fields.map(f => <td key={f.key} className="px-4 py-3">{f.badge && m.filter === f.key ? <Badge v={r[f.key]} /> : f.money ? money(r[f.key]) : r[f.key]}</td>)}
            <td className="px-4 py-3 text-right"><div className="flex justify-end gap-3">
              {m.key !== 'journal' && <button className="text-xs font-medium text-brand-600" onClick={() => { setEditing(r); setOpen(true) }}>{t('Edit')}</button>}
              <button aria-label={t('Delete')} className="text-slate-400 hover:text-rose-600" onClick={() => {
                if (!window.confirm(m.key === 'journal' ? t('Delete this journal entry and all matching lines?') : t('Delete this record?'))) return
                if (m.key === 'journal') d(act.removeEntry(String(r.ref)))
                else d(act.remove(r.id))
                console.log('RECORD_DELETED', { module: m.key, id: r.id, reference: r.ref })
              }}><Trash2 size={16} /></button>
            </div></td></tr>)}</tbody></table></div>}
      <div className="flex items-center justify-between border-t border-slate-200 p-4 text-sm text-slate-500 dark:border-slate-800"><span>{t('{{count}} records', { count: rows.length })}</span>
        <div className="flex items-center gap-2"><button className="btn-ghost" disabled={page === 1} onClick={() => setPage(page - 1)}><ChevronLeft size={16} /></button>{page} / {pages}<button className="btn-ghost" disabled={page === pages} onClick={() => setPage(page + 1)}><ChevronRight size={16} /></button></div></div>
    </div>
    {open && <Modal title={editing ? t('Edit {{title}}', { title: t(m.title) }) : t('Add to {{title}}', { title: t(m.title) })} onClose={() => { setOpen(false); setEditing(undefined) }}><AddForm m={m} initial={editing} onDone={() => { setOpen(false); setEditing(undefined) }} /></Modal>}
  </>
}
export default function ModuleCrudPage({ moduleKey }: { moduleKey: ModuleKey }) {
  const module = MODS.find((item) => item.key === moduleKey)
  return module
    ? <ModView key={module.key} m={module} />
    : <div className="card"><Empty text="Something went wrong" hint="This section does not exist." /></div>
}
