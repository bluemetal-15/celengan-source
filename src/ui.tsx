import { createContext, useContext, useEffect, type ReactNode } from 'react'
import { Utensils, Bus, ShoppingBag, Receipt, Gamepad2, HeartPulse, GraduationCap, Package, Wallet, Laptop, Gift, Coins, Home, Plane, Coffee, PawPrint, Shirt, Dumbbell, ArrowLeftRight, X, type LucideIcon } from 'lucide-react'
import type { Data, Txn } from './model'
import type { Sync } from './sync'
import { money, niceDate } from './model'

export const ICONS: Record<string, LucideIcon> = { Utensils, Bus, ShoppingBag, Receipt, Gamepad2, HeartPulse, GraduationCap, Package, Wallet, Laptop, Gift, Coins, Home, Plane, Coffee, PawPrint, Shirt, Dumbbell }

export interface Ctx {
  data: Data; set: (f: (d: Data) => Data) => void
  lid: string; fmt: (n: number) => string
  openAdd: (init?: Partial<Txn>) => void
  ask: (msg: string, yes: () => void) => void
  toast: (m: string) => void
  sync: Sync
}
export const C = createContext<Ctx>(null!)
export const useApp = () => useContext(C)
export const useLedger = () => {
  const { data, lid } = useApp()
  const f = <T extends { ledgerId: string }>(a: T[]) => a.filter(x => x.ledgerId === lid)
  return { ledger: data.ledgers.find(l => l.id === lid)!, accounts: f(data.accounts), categories: f(data.categories), txns: f(data.txns), recurring: f(data.recurring) }
}

export const Icon = ({ name, color, size = 40 }: { name: string; color: string; size?: number }) => {
  const I = ICONS[name] ?? Package
  return <span className="rounded-full grid place-items-center shrink-0 border border-black/5" style={{ background: color, width: size, height: size }}><I size={size * .48} /></span>
}
export const Bar = ({ pct, color }: { pct: number; color: string }) => (
  <div className="h-1.5 rounded-full bg-black/10 overflow-hidden"><div className="h-full rounded-full" style={{ width: `${Math.min(100, Math.max(0, pct))}%`, background: color }} /></div>
)
export const Seg = <T extends string>({ value, onChange, options }: { value: T; onChange: (v: T) => void; options: [T, string][] }) => (
  <div className="inline-flex flex-wrap bg-panel border border-line rounded-2xl p-1 gap-1">
    {options.map(([v, l]) => <button key={v} onClick={() => onChange(v)} className={`px-3 py-1.5 rounded-xl text-sm font-semibold ${value === v ? 'bg-navy text-white' : 'text-gray-500'}`}>{l}</button>)}
  </div>
)
export const Modal = ({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) => {
  useEffect(() => { const h = (e: KeyboardEvent) => e.key === 'Escape' && onClose(); addEventListener('keydown', h); return () => removeEventListener('keydown', h) }, [onClose])
  return (
    <div className="fixed inset-0 z-50 bg-black/40 flex items-end md:items-center justify-center" onMouseDown={e => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-label={title} className="bg-white w-full md:max-w-md max-h-[94dvh] overflow-y-auto rounded-t-3xl md:rounded-3xl p-4">
        <div className="flex justify-between items-center mb-3"><h2 className="font-bold text-lg">{title}</h2><button aria-label="Tutup" onClick={onClose}><X /></button></div>
        {children}
      </div>
    </div>
  )
}
export const Title = ({ t, s, right }: { t: string; s: string; right?: ReactNode }) => (
  <div className="flex flex-wrap items-end justify-between gap-3 mb-4"><div><h1 className="text-2xl font-extrabold">{t}</h1><p className="text-sm text-gray-500">{s}</p></div>{right}</div>
)
export const TxRow = ({ t }: { t: Txn }) => {
  const { data, fmt, openAdd, ask, set } = useApp()
  const c = data.categories.find(x => x.id === t.categoryId)
  const acc = (id?: string) => data.accounts.find(a => a.id === id)?.name ?? '—'
  return (
    <button onClick={() => t.settle ? ask('Batalkan catatan pelunasan ini?', () => set(d => ({ ...d, txns: d.txns.filter(x => x.id !== t.id) }))) : openAdd(t)} className="w-full flex items-center gap-3 py-2.5 text-left hover:bg-panel rounded-xl px-2">
      {t.type === 'transfer' ? <span className="size-10 rounded-full bg-panel border border-line grid place-items-center shrink-0"><ArrowLeftRight size={18} /></span> : <Icon name={c?.icon ?? 'Package'} color={c?.color ?? '#eee'} />}
      <span className="flex-1 min-w-0">
        <span className="block font-semibold text-sm truncate">{t.settle ? 'Pelunasan patungan' : t.type === 'transfer' ? 'Transfer' : c?.name ?? 'Tanpa kategori'}{t.sub ? ` · ${t.sub}` : ''}</span>
        <span className="block text-xs text-gray-500 truncate"><span className="bg-panel border border-line rounded-md px-1.5 mr-1">{acc(t.accountId)}{t.type === 'transfer' ? ` → ${acc(t.toAccountId)}` : ''}</span>{t.note || niceDate(t.date)}</span>
      </span>
      <span className={`font-bold text-sm whitespace-nowrap ${t.type === 'income' ? 'text-green-600' : t.type === 'expense' ? 'text-rose-600' : ''}`}>{t.type === 'income' ? '+' : t.type === 'expense' ? '-' : ''}{fmt(t.amount)}</span>
    </button>
  )
}
export const useFmt = (c: Data['currency']) => (n: number) => money(n, c)
