import { StrictMode, useCallback, useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { LayoutGrid, CalendarDays, ChartPie, Wallet, Users, Repeat, Settings as Cog, Plus, PiggyBank, Ellipsis } from 'lucide-react'
import { seed, money, type Data, type Txn } from './model'
import { C, Modal, useApp } from './ui'
import AddModal from './AddModal'
import { Budget, Calendar, Stats } from './views1'
import { Accounts, Ledgers, Subs, Settings } from './views2'
import { useSync } from './sync'
import './index.css'

const KEY = 'celengan:v1'
const NAV = [['budget', 'Budget', LayoutGrid], ['calendar', 'Kalender', CalendarDays], ['stats', 'Statistik', ChartPie], ['accounts', 'Akun', Wallet], ['ledgers', 'Buku', Users], ['subs', 'Langganan', Repeat], ['data', 'Data', Cog]] as const
type View = typeof NAV[number][0]
const VIEWS = { budget: Budget, calendar: Calendar, stats: Stats, accounts: Accounts, ledgers: Ledgers, subs: Subs, data: Settings }

const load = (): Data => {
  try { const d = JSON.parse(localStorage.getItem(KEY) ?? 'null'); if (d?.v === 1 && d.ledgers?.length) return d } catch { /* data rusak / storage diblokir */ }
  return seed()
}
const fromHash = (): View => NAV.find(n => n[0] === location.hash.slice(1))?.[0] ?? 'budget'

function LedgerStrip() {
  const { data, set, lid } = useApp()
  return <div className="flex gap-2 overflow-x-auto pb-2 mb-4">{data.ledgers.map(l => <button key={l.id} onClick={() => set(d => ({ ...d, active: l.id }))} className={`shrink-0 rounded-r-2xl rounded-l-md border-l-4 border-navy/30 px-4 py-2 text-sm font-bold ${lid === l.id ? 'ring-2 ring-navy ring-inset' : 'opacity-70'}`} style={{ background: l.color }}>{l.name}</button>)}</div>
}

function App() {
  const [data, setData] = useState<Data>(load)
  const [view, setView] = useState<View>(fromHash)
  const [add, setAdd] = useState<Partial<Txn> | null>(null)
  const [confirm, setConfirm] = useState<{ msg: string; yes: () => void } | null>(null)
  const [msg, setMsg] = useState('')
  const [more, setMore] = useState(false)
  const [stored, setStored] = useState(true)
  useEffect(() => { try { localStorage.setItem(KEY, JSON.stringify(data)); setStored(true) } catch { setStored(false) } }, [data])
  useEffect(() => { const h = () => setView(fromHash()); addEventListener('hashchange', h); return () => removeEventListener('hashchange', h) }, [])
  useEffect(() => { if (!msg) return; const t = setTimeout(() => setMsg(''), 2600); return () => clearTimeout(t) }, [msg])
  const go = (v: View) => { setView(v); setMore(false); try { history.replaceState(null, '', '#' + v) } catch { /* sandbox */ } window.scrollTo(0, 0) }
  const sync = useSync(data, setData)
  const closeAdd = useCallback(() => setAdd(null), [])
  const View = VIEWS[view]
  const ctx = { data, set: sync.update, sync, lid: data.active, fmt: (n: number) => money(n, data.currency), openAdd: (i: Partial<Txn> = {}) => setAdd(i), ask: (m: string, yes: () => void) => setConfirm({ msg: m, yes }), toast: setMsg }
  const item = ([id, label, I]: typeof NAV[number], cls = '') => <button key={id} onClick={() => go(id)} aria-current={view === id ? 'page' : undefined} className={`flex flex-col items-center gap-1 py-2 rounded-2xl text-[11px] font-semibold ${view === id ? 'bg-navy text-white' : 'text-gray-500'} ${cls}`}><I size={20} />{label}</button>
  return (
    <C.Provider value={ctx}>
      <aside className="hidden md:flex fixed inset-y-0 left-0 w-22 bg-panel border-r border-line flex-col p-2 gap-1 overflow-y-auto">
        <div className="grid place-items-center py-2 text-navy"><PiggyBank size={28} /><b className="text-xs">Celengan</b></div>
        {NAV.map(n => item(n))}
        <button className="btn mt-auto !bg-amber-400 !text-navy !rounded-full size-14 self-center shrink-0" aria-label="Catat transaksi" onClick={() => setAdd({})}><Plus /></button>
      </aside>
      <main className="md:ml-22 p-4 md:p-6 pb-28 md:pb-8 max-w-6xl">
        {!stored && <p className="text-xs bg-amber-100 rounded-xl p-2 mb-3">Browser memblokir penyimpanan. Data hilang saat halaman ditutup, jadi ekspor CSV dulu.</p>}
        {view !== 'ledgers' && <LedgerStrip />}
        <View key={data.active} />
      </main>
      <nav className="md:hidden fixed bottom-0 inset-x-0 bg-white border-t border-line grid grid-cols-5 items-center px-2 py-1 z-40">
        {item(NAV[0])}{item(NAV[1])}
        <button aria-label="Catat transaksi" onClick={() => setAdd({})} className="justify-self-center -mt-7 size-16 rounded-full bg-amber-400 shadow-lg grid place-items-center border-4 border-white"><Plus size={30} /></button>
        {item(NAV[3])}
        <button onClick={() => setMore(true)} className="flex flex-col items-center gap-1 py-2 text-[11px] font-semibold text-gray-500"><Ellipsis size={20} />Lainnya</button>
      </nav>
      {more && <Modal title="Menu lainnya" onClose={() => setMore(false)}><div className="grid grid-cols-2 gap-2">{NAV.filter(n => ['stats', 'ledgers', 'subs', 'data'].includes(n[0])).map(n => item(n, 'bg-panel'))}</div></Modal>}
      {add && <AddModal init={add} onClose={closeAdd} />}
      {confirm && <Modal title="Konfirmasi" onClose={() => setConfirm(null)}><p className="text-sm mb-4">{confirm.msg}</p><div className="flex gap-2"><button className="btn2 flex-1" onClick={() => setConfirm(null)}>Batal</button><button className="btn flex-1" onClick={() => { confirm.yes(); setConfirm(null) }}>Ya, lanjut</button></div></Modal>}
      {sync.conflict && <Modal title="Data berbeda" onClose={() => {}}><p className="text-sm mb-4">Data di perangkat ini berbeda dengan data online. Pilih satu yang dipakai. Yang lainnya akan diganti.</p><div className="flex gap-2"><button className="btn2 flex-1" onClick={() => sync.resolve('local')}>Data perangkat ini</button><button className="btn flex-1" onClick={() => sync.resolve('cloud')}>Data online</button></div></Modal>}
      {msg && <div role="status" className="fixed z-[60] bottom-24 md:bottom-6 left-1/2 -translate-x-1/2 bg-navy text-white text-sm rounded-full px-4 py-2 shadow-lg text-center w-max max-w-[90vw]">{msg}</div>}
    </C.Provider>
  )
}
createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>)
