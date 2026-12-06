import { useState } from 'react'
import { useAppSelector, useMoney } from '../store'
import { PageHead, Empty } from '../components/UI'
import { CheckCircle2, AlertTriangle } from 'lucide-react'
export default function Ledger() {
  const money = useMoney(); const j = useAppSelector(s => s.journal.items); const coa = useAppSelector(s => s.coa.items)
  const [tab, setTab] = useState<'ledger' | 'tb'>('tb'); const [acct, setAcct] = useState('Cash')
  const tb = Object.values(j.reduce((a: Record<string, { name: string; dr: number; cr: number }>, r) => { const x = a[r.account] || (a[r.account] = { name: r.account, dr: 0, cr: 0 }); x.dr += r.debit; x.cr += r.credit; return a }, {}))
  const dr = tb.reduce((a, x) => a + x.dr, 0), cr = tb.reduce((a, x) => a + x.cr, 0); let run = 0
  return <>
    <PageHead title="Ledger & Trial Balance" sub="Generated automatically from your journal entries." />
    <div className="mb-4 flex gap-2">{(['tb', 'ledger'] as const).map(t => <button key={t} onClick={() => setTab(t)} className={tab === t ? 'btn' : 'btn-ghost'}>{t === 'tb' ? 'Trial Balance' : 'General Ledger'}</button>)}</div>
    <div className="card overflow-x-auto">{tab === 'tb' ? <>
      <table className="w-full text-sm"><thead className="text-left text-xs uppercase text-slate-500"><tr><th className="py-2">Account</th><th>Debit</th><th>Credit</th></tr></thead><tbody>{tb.map(x => <tr key={x.name} className="border-t border-slate-100 dark:border-slate-800"><td className="py-2.5">{x.name}</td><td>{money(x.dr)}</td><td>{money(x.cr)}</td></tr>)}
        <tr className="border-t-2 font-bold"><td className="py-2.5">Total</td><td>{money(dr)}</td><td>{money(cr)}</td></tr></tbody></table>
      <p className={`mt-3 flex items-center gap-2 text-sm font-medium ${dr === cr ? 'text-emerald-600' : 'text-rose-600'}`}>{dr === cr ? <><CheckCircle2 size={16} />Books are balanced.</> : <><AlertTriangle size={16} />Debits and credits do not match.</>}</p></> : <>
      <select className="input mb-3 w-auto" value={acct} onChange={e => setAcct(e.target.value)}>{coa.map(a => <option key={a.id}>{a.name}</option>)}</select>
      {j.filter(r => r.account === acct).length === 0 ? <Empty text="No entries for this account" /> : <table className="w-full text-sm"><thead className="text-left text-xs uppercase text-slate-500"><tr><th className="py-2">Date</th><th>Memo</th><th>Debit</th><th>Credit</th><th>Balance</th></tr></thead><tbody>
        {j.filter(r => r.account === acct).map(r => { run += r.debit - r.credit; return <tr key={r.id} className="border-t border-slate-100 dark:border-slate-800"><td className="py-2.5">{r.date}</td><td>{r.memo}</td><td>{money(r.debit)}</td><td>{money(r.credit)}</td><td className="font-medium">{money(run)}</td></tr> })}</tbody></table>}</>}</div></>
}
