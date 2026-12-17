import { useState } from 'react'
import { ChevronLeft, ChevronRight, Plus, Trash2 } from 'lucide-react'
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip, BarChart, Bar as RBar, XAxis, YAxis, CartesianGrid, LineChart, Line, Legend } from 'recharts'
import { today, day, iso, addDays, addMonths, sum, uid, niceDate, short, PASTEL, STRONG, CHART, type Category, type Txn, type Kind } from './model'
import { useApp, useLedger, Icon, Bar, Seg, Title, TxRow, Modal, ICONS } from './ui'

type Period = 'week' | 'month' | 'year' | 'custom'
const mondayOf = (s: string) => addDays(s, -((day(s).getDay() + 6) % 7))

export function Budget() {
  const { set, fmt, lid, openAdd, ask, toast } = useApp()
  const { categories, txns } = useLedger()
  const [period, setPeriod] = useState<Period>('month')
  const [from, setFrom] = useState(today().slice(0, 8) + '01')
  const [to, setTo] = useState(today())
  const [open, setOpen] = useState<string | null>(null)
  const [edit, setEdit] = useState<Partial<Category> | null>(null)
  const t = today()
  const [start, end] = period === 'week' ? [mondayOf(t), addDays(mondayOf(t), 6)] : period === 'month' ? [t.slice(0, 8) + '01', addDays(addMonths(t.slice(0, 8) + '01', 1), -1)] : period === 'year' ? [t.slice(0, 4) + '-01-01', t.slice(0, 4) + '-12-31'] : [from, to]
  const span = Math.max(0, Math.round((day(end).getTime() - day(start).getTime()) / 864e5) + 1) || 0
  const factor = period === 'week' ? 12 / 52 : period === 'month' ? 1 : period === 'year' ? 12 : span * 12 / 365
  const inRange = txns.filter(x => x.type === 'expense' && x.date >= start && x.date <= end)
  const cats = categories.filter(c => c.kind === 'expense')
  const limit = (c: Category) => Math.round(c.budget * factor)
  const spentOf = (c: Category) => sum(inRange.filter(x => x.categoryId === c.id), x => x.amount)
  const total = sum(cats, limit), spent = sum(inRange, x => x.amount)
  const sel = cats.find(c => c.id === open)
  const saveCat = () => {
    if (!edit?.name?.trim()) return toast('Nama kategori wajib diisi')
    const c: Category = { id: edit.id ?? uid(), ledgerId: lid, kind: 'expense', name: edit.name.trim(), icon: edit.icon ?? 'Package', color: edit.color ?? PASTEL[0], budget: Math.max(0, edit.budget ?? 0), subs: (edit.subs ?? []).map(s => s.trim()).filter(Boolean) }
    set(d => ({ ...d, categories: edit.id ? d.categories.map(x => x.id === c.id ? c : x) : [...d.categories, c] })); setEdit(null)
  }
  return <>
    <Title t="Budget & Spending Track" s={`${niceDate(start)} – ${niceDate(end)}`} right={<Seg value={period} onChange={setPeriod} options={[['week', 'Mingguan'], ['month', 'Bulanan'], ['year', 'Tahunan'], ['custom', 'Custom']]} />} />
    {period === 'custom' && <div className="flex gap-2 mb-4 max-w-md"><input aria-label="Dari" type="date" className="inp" value={from} onChange={e => setFrom(e.target.value)} /><input aria-label="Sampai" type="date" className="inp" value={to} min={from} onChange={e => setTo(e.target.value)} /></div>}
    <div className="card !bg-panel mb-4">
      <div className="flex flex-wrap justify-between gap-2 text-sm"><span>Terpakai <b className="text-xl">{fmt(spent)}</b> dari {fmt(total)}</span><b className={total - spent < 0 ? 'text-rose-600' : 'text-green-700'}>{total - spent < 0 ? 'Lewat ' : 'Sisa '}{fmt(Math.abs(total - spent))}</b></div>
      <div className="mt-2"><Bar pct={total ? spent / total * 100 : 0} color="#3B3E66" /></div>
    </div>
    <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
      {cats.map(c => { const s = spentOf(c), l = limit(c), rem = l - s; return (
        <button key={c.id} onClick={() => setOpen(c.id)} className="rounded-3xl p-4 text-left hover:-translate-y-0.5 transition min-w-0" style={{ background: c.color }}>
          <Icon name={c.icon} color="#ffffffcc" size={44} />
          <div className="font-bold mt-2 truncate">{c.name}</div>
          <div className={`text-lg font-extrabold break-words ${rem < 0 ? 'text-rose-600' : ''}`}>{fmt(Math.abs(rem))}</div>
          <div className="text-xs text-gray-600 mb-2">{rem < 0 ? 'lewat batas' : 'tersisa'} · limit {fmt(l)}</div>
          <Bar pct={l ? s / l * 100 : s ? 100 : 0} color={rem < 0 ? '#E11D48' : STRONG[c.color] ?? '#3B3E66'} />
        </button>) })}
      <button onClick={() => setEdit({ subs: [] })} className="rounded-3xl border-2 border-dashed border-line min-h-40 grid place-items-center text-gray-500 font-semibold"><span className="flex gap-1"><Plus />Kategori</span></button>
    </div>
    {sel && <Modal title={sel.name} onClose={() => setOpen(null)}>
      <p className="text-sm mb-3">Terpakai <b>{fmt(spentOf(sel))}</b> dari {fmt(limit(sel))}</p>
      {[...sel.subs, ''].map(s => { const v = sum(inRange.filter(x => x.categoryId === sel.id && (s ? x.sub === s : !x.sub || !sel.subs.includes(x.sub))), x => x.amount); return (s || v > 0) && <div key={s} className="mb-2"><div className="flex justify-between text-sm"><span>{s || 'Tanpa sub-kategori'}</span><b>{fmt(v)}</b></div><Bar pct={spentOf(sel) ? v / spentOf(sel) * 100 : 0} color={STRONG[sel.color] ?? '#3B3E66'} /></div> })}
      <h3 className="font-bold mt-4 text-sm">Transaksi terbaru</h3>
      {inRange.filter(x => x.categoryId === sel.id).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 6).map(x => <TxRow key={x.id} t={x} />)}
      {!spentOf(sel) && <p className="text-sm text-gray-500 py-2">Belum ada transaksi di periode ini.</p>}
      <div className="flex gap-2 mt-3">
        <button className="btn flex-1" onClick={() => { setOpen(null); openAdd({ categoryId: sel.id, type: 'expense' }) }}>Catat di sini</button>
        <button className="btn2" onClick={() => { setOpen(null); setEdit(sel) }}>Ubah</button>
      </div>
    </Modal>}
    {edit && <Modal title={edit.id ? 'Ubah kategori' : 'Kategori baru'} onClose={() => setEdit(null)}>
      <div className="space-y-3 text-sm">
        <input className="inp" placeholder="Nama" value={edit.name ?? ''} onChange={e => setEdit({ ...edit, name: e.target.value })} />
        <label className="block">Budget per bulan<input type="number" min={0} className="inp" value={edit.budget ?? ''} onChange={e => setEdit({ ...edit, budget: +e.target.value })} /></label>
        <label className="block">Sub-kategori (pisahkan dengan koma)<input className="inp" value={(edit.subs ?? []).join(',')} onChange={e => setEdit({ ...edit, subs: e.target.value.split(',') })} /></label>
        <div className="flex gap-2">{PASTEL.map(p => <button key={p} aria-label={`Warna ${p}`} onClick={() => setEdit({ ...edit, color: p })} className={`size-8 rounded-full border-2 ${(edit.color ?? PASTEL[0]) === p ? 'border-navy' : 'border-line'}`} style={{ background: p }} />)}</div>
        <div className="flex flex-wrap gap-1">{Object.keys(ICONS).map(n => <button key={n} aria-label={n} onClick={() => setEdit({ ...edit, icon: n })} className={`rounded-full border-2 ${(edit.icon ?? 'Package') === n ? 'border-navy' : 'border-transparent'}`}><Icon name={n} color="#F8F9FA" size={34} /></button>)}</div>
        <div className="flex gap-2">
          {edit.id && <button className="btn2 text-rose-600" aria-label="Hapus kategori" onClick={() => ask('Hapus kategori ini? Transaksinya tetap ada, tanpa kategori.', () => { set(d => ({ ...d, categories: d.categories.filter(x => x.id !== edit.id), recurring: d.recurring.filter(r => r.categoryId !== edit.id) })); setEdit(null) })}><Trash2 size={16} /></button>}
          <button className="btn flex-1" onClick={saveCat}>Simpan</button>
        </div>
      </div>
    </Modal>}
  </>
}

export function Calendar() {
  const { fmt, openAdd } = useApp()
  const { txns } = useLedger()
  const [sel, setSel] = useState(today())
  const [mode, setMode] = useState<'week' | 'month'>('month')
  const first = sel.slice(0, 8) + '01'
  const gridStart = mondayOf(mode === 'week' ? sel : first)
  const lastDay = addDays(addMonths(first, 1), -1)
  const cells = mode === 'week' ? 7 : Math.ceil(((day(first).getDay() + 6) % 7 + day(lastDay).getDate()) / 7) * 7
  const totals = (d: string) => { const a = txns.filter(x => x.date === d); return { inc: sum(a.filter(x => x.type === 'income'), x => x.amount), exp: sum(a.filter(x => x.type === 'expense'), x => x.amount), a } }
  const s = totals(sel)
  const move = (n: number) => setSel(mode === 'week' ? addDays(sel, 7 * n) : addMonths(sel, n))
  return <>
    <Title t="Daily Balance, Transactions" s="Pilih tanggal untuk melihat rinciannya" right={<Seg value={mode} onChange={setMode} options={[['week', 'Minggu'], ['month', 'Bulan']]} />} />
    <div className="card !p-2 sm:!p-4">
      <div className="flex items-center justify-between mb-2">
        <button aria-label="Sebelumnya" className="btn2 !px-2" onClick={() => move(-1)}><ChevronLeft size={18} /></button>
        <button className="font-bold" onClick={() => setSel(today())}>{niceDate(sel, { month: 'long', year: 'numeric' })}</button>
        <button aria-label="Berikutnya" className="btn2 !px-2" onClick={() => move(1)}><ChevronRight size={18} /></button>
      </div>
      <div className="grid grid-cols-7 text-center text-xs text-gray-400 mb-1">{['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'].map(d => <span key={d}>{d}</span>)}</div>
      <div className="grid grid-cols-7 gap-1">
        {Array.from({ length: cells }, (_, i) => { const d = addDays(gridStart, i), v = totals(d), on = d === sel; return (
          <button key={d} onClick={() => setSel(d)} className={`rounded-xl min-h-14 p-0.5 flex flex-col items-center min-w-0 border ${on ? 'bg-navy text-white border-navy' : d === today() ? 'border-navy' : 'border-transparent hover:bg-panel'} ${mode === 'month' && d.slice(0, 7) !== sel.slice(0, 7) ? 'opacity-35' : ''}`}>
            <span className="text-sm font-bold">{day(d).getDate()}</span>
            {v.inc > 0 && <span className={`text-[10px] leading-3 ${on ? 'text-green-300' : 'text-green-600'}`}>+{short(v.inc)}</span>}
            {v.exp > 0 && <span className={`text-[10px] leading-3 ${on ? 'text-amber-300' : 'text-rose-600'}`}>-{short(v.exp)}</span>}
          </button>) })}
      </div>
    </div>
    <div className="mt-4 card">
      <b>{niceDate(sel, { weekday: 'long', day: 'numeric', month: 'long' })}</b>
      <div className="grid grid-cols-3 gap-2 my-3 text-center">
        {([['Income', s.inc, '#DCFCE7'], ['Expense', s.exp, '#FFE4E6'], ['Daily Balance', s.inc - s.exp, '#E0F2FE']] as const).map(([l, v, c]) => <div key={l} className="rounded-2xl p-2 min-w-0" style={{ background: c }}><div className="text-[11px] text-gray-600">{l}</div><div className="font-extrabold text-xs sm:text-base break-words">{fmt(v)}</div></div>)}
      </div>
      {(['income', 'expense', 'transfer'] as const).map(k => { const a = s.a.filter(x => x.type === k); return a.length > 0 && <div key={k}><div className="text-xs font-bold text-gray-400 uppercase mt-2">{k}</div>{a.map(x => <TxRow key={x.id} t={x} />)}</div> })}
      {!s.a.length && <p className="text-sm text-gray-500 text-center py-4">Belum ada transaksi.</p>}
      <button className="btn2 w-full mt-2" onClick={() => openAdd({ date: sel })}><Plus size={16} />Catat di tanggal ini</button>
    </div>
  </>
}

export function Donut({ txns, cats }: { txns: Txn[]; cats: Category[] }) {
  const { fmt } = useApp()
  const rows = cats.map(c => ({ name: c.name, value: sum(txns.filter(t => t.categoryId === c.id), t => t.amount) })).filter(r => r.value > 0).sort((a, b) => b.value - a.value)
  const other = sum(txns.filter(t => !cats.some(c => c.id === t.categoryId)), t => t.amount)
  if (other) rows.push({ name: 'Tanpa kategori', value: other })
  const total = sum(rows, r => r.value)
  if (!total) return <p className="text-sm text-gray-500 py-8 text-center">Belum ada data.</p>
  return <div className="flex flex-col sm:flex-row items-center gap-4">
    <div className="relative size-52 shrink-0">
      <ResponsiveContainer><PieChart><Pie isAnimationActive={false} data={rows} dataKey="value" innerRadius={66} outerRadius={94} cornerRadius={8} paddingAngle={rows.length > 1 ? 3 : 0} stroke="none">{rows.map((r, i) => <Cell key={r.name} fill={CHART[i % CHART.length]} />)}</Pie><Tooltip formatter={v => fmt(Number(v))} wrapperStyle={{ zIndex: 5 }} /></PieChart></ResponsiveContainer>
      <div className="absolute inset-0 grid place-content-center text-center pointer-events-none"><span className="text-[11px] text-gray-500">Total</span><b className="text-sm">{fmt(total)}</b></div>
    </div>
    <ul className="flex-1 w-full text-sm space-y-1.5">{rows.map((r, i) => <li key={r.name} className="flex items-center gap-2"><span className="size-3 rounded-full shrink-0" style={{ background: CHART[i % CHART.length] }} /><span className="flex-1 truncate">{r.name}</span><span className="text-gray-500">{(r.value / total * 100).toFixed(1)}%</span><b>{fmt(r.value)}</b></li>)}</ul>
  </div>
}

export function Stats() {
  const { fmt } = useApp()
  const { txns, categories } = useLedger()
  const [kind, setKind] = useState<Kind>('expense')
  const [gran, setGran] = useState<'week' | 'month'>('month')
  const [cat, setCat] = useState('')
  const [month, setMonth] = useState(today().slice(0, 7))
  const cats = categories.filter(c => c.kind === kind)
  const pool = txns.filter(t => t.type === kind && (!cat || t.categoryId === cat))
  const bars = Array.from({ length: gran === 'month' ? 6 : 8 }, (_, i, ) => {
    const back = (gran === 'month' ? 5 : 7) - i
    const s = gran === 'month' ? addMonths(today().slice(0, 8) + '01', -back) : addDays(mondayOf(today()), -7 * back)
    const e = gran === 'month' ? addMonths(s, 1) : addDays(s, 7)
    return { name: niceDate(s, gran === 'month' ? { month: 'short' } : { day: 'numeric', month: 'short' }), total: sum(pool.filter(t => t.date >= s && t.date < e), t => t.amount) }
  })
  const first = (month || today().slice(0, 7)) + '-01', prev = addMonths(first, -1)
  let a = 0, b = 0
  const lines = Array.from({ length: 31 }, (_, i) => {
    const dd = String(i + 1).padStart(2, '0'), d = first.slice(0, 8) + dd
    a += sum(pool.filter(t => t.date === d), t => t.amount)
    b += sum(pool.filter(t => t.date === prev.slice(0, 8) + dd), t => t.amount)
    return { name: i + 1, ini: d <= today() && i < day(addDays(addMonths(first, 1), -1)).getDate() ? a : null, lalu: b }
  })
  return <>
    <Title t="Trending & Composition" s="Komposisi dan tren keuanganmu" right={<Seg value={kind} onChange={v => { setKind(v); setCat('') }} options={[['expense', 'Expense'], ['income', 'Income']]} />} />
    <div className="flex gap-2 mb-4 max-w-md"><input aria-label="Bulan" type="month" className="inp" value={month} onChange={e => setMonth(e.target.value)} /><select aria-label="Filter kategori" className="inp" value={cat} onChange={e => setCat(e.target.value)}><option value="">Semua kategori</option>{cats.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></div>
    <div className="grid xl:grid-cols-2 gap-4">
      <div className="card xl:col-span-2"><h2 className="font-bold mb-2">Komposisi {kind === 'expense' ? 'pengeluaran' : 'pemasukan'}</h2><Donut txns={pool.filter(t => t.date.startsWith(first.slice(0, 7)))} cats={cats} /></div>
      <div className="card min-w-0"><div className="flex justify-between items-center mb-2 gap-2"><h2 className="font-bold">Tren</h2><Seg value={gran} onChange={setGran} options={[['week', 'Mingguan'], ['month', 'Bulanan']]} /></div>
        <div className="h-64"><ResponsiveContainer><BarChart data={bars}><CartesianGrid vertical={false} stroke="#E5E7EB" /><XAxis dataKey="name" fontSize={11} tickLine={false} axisLine={false} /><YAxis tickFormatter={short} fontSize={11} width={42} tickLine={false} axisLine={false} /><Tooltip formatter={v => fmt(Number(v))} /><RBar dataKey="total" name="Total" fill="#3B3E66" radius={[8, 8, 0, 0]} /></BarChart></ResponsiveContainer></div></div>
      <div className="card min-w-0"><h2 className="font-bold mb-2">Akumulasi vs bulan sebelumnya</h2>
        <div className="h-64"><ResponsiveContainer><LineChart data={lines}><CartesianGrid vertical={false} stroke="#E5E7EB" /><XAxis dataKey="name" fontSize={11} /><YAxis tickFormatter={short} fontSize={11} width={42} tickLine={false} axisLine={false} /><Tooltip formatter={v => fmt(Number(v))} labelFormatter={l => `Tanggal ${l}`} /><Legend /><Line dataKey="ini" name="Bulan dipilih" stroke="#E2546B" strokeWidth={3} dot={false} /><Line dataKey="lalu" name="Sebelumnya" stroke="#8A8FA8" strokeDasharray="5 4" dot={false} /></LineChart></ResponsiveContainer></div></div>
    </div>
  </>
}
