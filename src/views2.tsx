import { useState } from 'react'
import { Plus, ArrowLeftRight, NotebookPen, Trash2, Check, Upload, Download, RotateCcw, Copy } from 'lucide-react'
import { balance, sum, uid, today, niceDate, day, perMonth, nextOf, seed, PASTEL, CHART, findAmount, type AccType, type Account, type Recurring, type Every, type Data, type Currency, type Txn } from './model'
import { useApp, useLedger, Bar, Title, Modal, Icon, TxRow } from './ui'
import { Donut } from './views1'
import SyncCard from './SyncCard'

const GROUPS: [AccType, string, string, string][] = [['cash', 'Cash', 'Coins', PASTEL[0]], ['bank', 'Debit / Bank', 'Wallet', PASTEL[1]], ['credit', 'Credit Cards', 'Receipt', PASTEL[3]], ['ewallet', 'E-Wallets', 'Package', PASTEL[4]], ['mutual', 'Reksa Dana', 'Coins', PASTEL[2]], ['stock', 'Saham', 'Laptop', PASTEL[1]]]

export function Accounts() {
  const { data, set, fmt, lid, openAdd, ask, toast } = useApp()
  const { accounts, txns, recurring } = useLedger()
  const [edit, setEdit] = useState<Partial<Account> & { bal?: number } | null>(null)
  const rows = accounts.map(a => ({ ...a, bal: balance(a, data.txns) }))
  const assets = sum(rows.filter(a => a.bal > 0), a => a.bal), debt = -sum(rows.filter(a => a.bal < 0), a => a.bal)
  const save = () => {
    if (!edit?.name?.trim()) return toast('Nama akun wajib diisi')
    const type = edit.type ?? 'bank', want = type === 'credit' ? -Math.abs(edit.bal ?? 0) : edit.bal ?? 0
    const old = accounts.find(a => a.id === edit.id)
    const a: Account = { id: edit.id ?? uid(), ledgerId: lid, name: edit.name.trim(), type, limit: type === 'credit' ? edit.limit ?? 0 : undefined, opening: old ? old.opening + want - balance(old, data.txns) : want }
    set(d => ({ ...d, accounts: old ? d.accounts.map(x => x.id === a.id ? a : x) : [...d.accounts, a] })); setEdit(null)
  }
  const used = (id: string) => txns.some(t => t.accountId === id || t.toAccountId === id) || recurring.some(r => r.accountId === id)
  return <>
    <Title t="Know Your Money Well" s="Akun dan kekayaan bersih" right={<div className="flex gap-2"><button className="btn2" onClick={() => openAdd({ type: 'transfer' })}><ArrowLeftRight size={16} />Transfer</button><button className="btn" onClick={() => setEdit({ type: 'bank' })}><Plus size={16} />Akun</button></div>} />
    <div className="rounded-3xl bg-navy2 text-white p-6 mb-4">
      <div className="text-sm opacity-70">Total Net Worth</div><div className="text-3xl md:text-4xl font-extrabold break-words">{fmt(assets - debt)}</div>
      <div className="grid grid-cols-2 gap-3 mt-4"><div className="bg-white/10 rounded-2xl p-3"><div className="text-xs opacity-70">Assets</div><b className="text-green-300">{fmt(assets)}</b></div><div className="bg-white/10 rounded-2xl p-3"><div className="text-xs opacity-70">Liabilities</div><b className="text-rose-300">{fmt(debt)}</b></div></div>
    </div>
    <div className="grid lg:grid-cols-2 gap-3 items-start">
      {GROUPS.map(([type, label, icon, color]) => { const g = rows.filter(a => a.type === type); return g.length > 0 && <div key={type} className="card">
        <div className="flex justify-between font-bold mb-1"><span>{label}</span><span>{fmt(sum(g, a => a.bal))}</span></div>
        {g.map(a => <button key={a.id} className="w-full text-left py-2 flex items-center gap-3" onClick={() => setEdit({ ...a, bal: type === 'credit' ? -a.bal : a.bal })}>
          <Icon name={icon} color={color} />
          <span className="flex-1 min-w-0"><span className="flex justify-between gap-2 text-sm"><span className="font-semibold truncate">{a.name}</span><b className={a.bal < 0 ? 'text-rose-600' : ''}>{fmt(a.bal)}</b></span>
            {type === 'credit' && !!a.limit && <span className="block mt-1"><Bar pct={-a.bal / a.limit * 100} color="#E2546B" /><span className="text-[11px] text-gray-500">{Math.max(0, -a.bal / a.limit * 100).toFixed(0)}% terpakai · limit {fmt(a.limit)}</span></span>}</span>
        </button>)}
      </div> })}
    </div>
    {edit && <Modal title={edit.id ? 'Ubah akun' : 'Akun baru'} onClose={() => setEdit(null)}>
      <div className="space-y-3 text-sm">
        <input className="inp" placeholder="Nama akun" value={edit.name ?? ''} onChange={e => setEdit({ ...edit, name: e.target.value })} />
        <select aria-label="Jenis akun" className="inp" value={edit.type} onChange={e => setEdit({ ...edit, type: e.target.value as AccType })}>{GROUPS.map(g => <option key={g[0]} value={g[0]}>{g[1]}</option>)}</select>
        <label className="block">{edit.type === 'credit' ? 'Tagihan saat ini' : 'Saldo saat ini'}<input type="number" className="inp" value={edit.bal ?? ''} onChange={e => setEdit({ ...edit, bal: +e.target.value })} /></label>
        {edit.type === 'credit' && <label className="block">Limit kartu<input type="number" className="inp" value={edit.limit ?? ''} onChange={e => setEdit({ ...edit, limit: +e.target.value })} /></label>}
        <div className="flex gap-2">{edit.id && <button aria-label="Hapus akun" className="btn2 text-rose-600" onClick={() => used(edit.id!) ? toast('Akun masih dipakai transaksi atau langganan') : ask('Hapus akun ini?', () => { set(d => ({ ...d, accounts: d.accounts.filter(a => a.id !== edit.id) })); setEdit(null) })}><Trash2 size={16} /></button>}<button className="btn flex-1" onClick={save}>Simpan</button></div>
      </div>
    </Modal>}
  </>
}

export function Ledgers() {
  const { data, set, fmt, lid, ask, toast } = useApp()
  const { ledger, txns, categories, accounts } = useLedger()
  const [name, setName] = useState('')
  const [member, setMember] = useState('')
  const [filter, setFilter] = useState('')
  const [month, setMonth] = useState(today().slice(0, 7))
  const exp = txns.filter(t => t.type === 'expense' && t.date.startsWith(month))
  const total = sum(exp, t => t.amount)
  const net: Record<string, number> = Object.fromEntries(ledger.members.map(m => [m.id, 0]))
  txns.filter(t => (t.type === 'expense' || t.settle) && t.split.length).forEach(t => { const who = t.split.filter(i => i in net); if (!who.length || !(t.memberId in net)) return; net[t.memberId] += t.amount; who.forEach(i => net[i] -= t.amount / who.length) })
  const debts: { from: string; to: string; v: number }[] = []
  const pos = Object.entries(net).filter(x => x[1] > 1).map(x => [...x] as [string, number]), neg = Object.entries(net).filter(x => x[1] < -1).map(x => [x[0], -x[1]] as [string, number])
  for (let i = 0, j = 0; i < neg.length && j < pos.length;) { const v = Math.min(neg[i][1], pos[j][1]); debts.push({ from: neg[i][0], to: pos[j][0], v }); neg[i][1] -= v; pos[j][1] -= v; if (neg[i][1] < 1) i++; if (pos[j][1] < 1) j++ }
  const nm = (id: string) => ledger.members.find(m => m.id === id)?.name ?? '?'
  const addLedger = () => {
    if (!name.trim()) return toast('Isi nama buku')
    const id = uid()
    set(d => ({ ...d, active: id, ledgers: [...d.ledgers, { id, name: name.trim(), color: PASTEL[d.ledgers.length % 5], members: [{ id: 'me', name: 'Saya', color: '#3B3E66' }] }], accounts: [...d.accounts, { id: uid(), ledgerId: id, name: 'Dompet', type: 'cash', opening: 0 }], categories: [...d.categories, ...categories.map(c => ({ ...c, id: uid(), ledgerId: id }))] })); setName('')
  }
  const delLedger = () => data.ledgers.length < 2 ? toast('Minimal harus ada satu buku') : ask(`Hapus buku "${ledger.name}" beserta seluruh isinya?`, () => set(d => { const keep = <T extends { ledgerId: string }>(a: T[]) => a.filter(x => x.ledgerId !== lid); const ledgers = d.ledgers.filter(l => l.id !== lid); return { ...d, ledgers, active: ledgers[0].id, accounts: keep(d.accounts), categories: keep(d.categories), txns: keep(d.txns), recurring: keep(d.recurring) } }))
  const addMember = () => { if (!member.trim()) return; set(d => ({ ...d, ledgers: d.ledgers.map(l => l.id === lid ? { ...l, members: [...l.members, { id: uid(), name: member.trim(), color: CHART[(l.members.length + 2) % CHART.length] }] } : l) })); setMember('') }
  // pelunasan = transfer ke akun yang sama, jadi saldo dan budget tidak berubah
  const settle = (x: { from: string; to: string; v: number }) => ask(`Tandai ${nm(x.from)} sudah membayar ${fmt(x.v)} ke ${nm(x.to)}?`, () => set(d => ({ ...d, txns: [{ id: uid(), ledgerId: lid, type: 'transfer', settle: true, amount: x.v, date: today(), accountId: accounts[0]?.id ?? '', toAccountId: accounts[0]?.id ?? '', note: `Pelunasan ${nm(x.from)} ke ${nm(x.to)}`, memberId: x.from, split: [x.to] } as Txn, ...d.txns] })))
  return <>
    <Title t="Ledgers for Different Purpose" s="Tiap buku punya akun, budget, dan transaksi sendiri" />
    <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-3">
      {data.ledgers.map(l => <button key={l.id} onClick={() => set(d => ({ ...d, active: l.id }))} className={`rounded-r-3xl rounded-l-lg border-l-8 border-navy/30 p-4 text-left h-28 flex flex-col justify-between ${l.id === lid ? 'ring-2 ring-navy' : ''}`} style={{ background: l.color }}><NotebookPen size={20} /><span><b className="block truncate">{l.name}</b><span className="text-xs">{l.members.length} anggota</span></span></button>)}
    </div>
    <div className="flex gap-2 mb-6"><input className="inp max-w-xs" placeholder="Nama buku baru" value={name} onChange={e => setName(e.target.value)} onKeyDown={e => e.key === 'Enter' && addLedger()} /><button className="btn" onClick={addLedger}><Plus size={16} />Buat</button><button aria-label="Hapus buku aktif" className="btn2 text-rose-600" onClick={delLedger}><Trash2 size={16} /></button></div>
    <Title t="Track w/ Friends" s={`Anggota buku ${ledger.name} (dicatat di perangkat ini, belum sinkron antar-HP)`} right={<input aria-label="Bulan" type="month" className="inp !w-auto" value={month} onChange={e => setMonth(e.target.value || today().slice(0, 7))} />} />
    <div className="grid lg:grid-cols-2 gap-4 items-start">
      <div className="card">
        <h2 className="font-bold mb-2">Kontribusi pengeluaran</h2>
        {ledger.members.map(m => { const v = sum(exp.filter(t => t.memberId === m.id), t => t.amount); return <div key={m.id} className="flex gap-3 items-center mb-3"><span className="size-9 rounded-full text-white grid place-items-center font-bold shrink-0" style={{ background: m.color }}>{m.name[0]}</span><div className="flex-1"><div className="flex justify-between text-sm"><span>{m.name}</span><b>{fmt(v)}</b></div><Bar pct={total ? v / total * 100 : 0} color={m.color} /></div></div> })}
        <div className="flex gap-2"><input className="inp" placeholder="Tambah anggota" value={member} onChange={e => setMember(e.target.value)} onKeyDown={e => e.key === 'Enter' && addMember()} /><button className="btn" onClick={addMember}>Tambah</button></div>
      </div>
      <div className="card">
        <h2 className="font-bold mb-2">Utang patungan (semua periode)</h2>
        {debts.map((x, i) => <div key={i} className="flex items-center justify-between gap-2 py-2 text-sm"><span><b>{nm(x.from)}</b> → <b>{nm(x.to)}</b>: {fmt(x.v)}</span><button className="btn2 !py-1" onClick={() => settle(x)}>Lunas</button></div>)}
        {!debts.length && <p className="text-sm text-gray-500">{ledger.members.length < 2 ? 'Tambah anggota untuk mulai patungan.' : 'Semua sudah impas.'}</p>}
      </div>
      <div className="card lg:col-span-2"><div className="flex justify-between gap-2 mb-2"><h2 className="font-bold">Komposisi per anggota</h2><select aria-label="Filter anggota" className="inp !w-auto" value={filter} onChange={e => setFilter(e.target.value)}><option value="">Semua</option>{ledger.members.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}</select></div>
        <Donut txns={exp.filter(t => !filter || t.memberId === filter)} cats={categories.filter(c => c.kind === 'expense')} />
        {exp.filter(t => !filter || t.memberId === filter).slice(0, 5).map(t => <TxRow key={t.id} t={t} />)}</div>
    </div>
  </>
}

const EV: Record<Every, string> = { daily: 'Harian', weekly: 'Mingguan', monthly: 'Bulanan', yearly: 'Tahunan', custom: 'Custom' }
export function Subs() {
  const { set, fmt, lid, toast, ask } = useApp()
  const { recurring, categories, accounts } = useLedger()
  const [edit, setEdit] = useState<Partial<Recurring> | null>(null)
  const cats = categories.filter(c => c.kind === 'expense')
  const monthly = sum(recurring, perMonth)
  const list = [...recurring].sort((a, b) => a.next.localeCompare(b.next))
  const log = (r: Recurring) => { set(d => ({ ...d, txns: [{ id: uid(), ledgerId: lid, type: 'expense', amount: r.amount, date: today(), accountId: r.accountId, categoryId: r.categoryId, note: r.name, memberId: 'me', split: [] }, ...d.txns], recurring: d.recurring.map(x => x.id === r.id ? { ...x, next: nextOf(x) } : x) })); toast(`${r.name} dicatat`) }
  const save = () => {
    if (!edit?.name?.trim() || !(edit.amount! > 0) || !edit.next) return toast('Lengkapi nama, nominal, dan tanggal')
    const r = { every: 'monthly', accountId: accounts[0]?.id, categoryId: cats[0]?.id, ...edit, id: edit.id ?? uid(), ledgerId: lid, name: edit.name.trim() } as Recurring
    if (!r.accountId || !r.categoryId) return toast('Butuh minimal satu akun dan kategori')
    set(d => ({ ...d, recurring: edit.id ? d.recurring.map(x => x.id === r.id ? r : x) : [...d.recurring, r] })); setEdit(null)
  }
  return <>
    <Title t="Recurring & Subscriptions" s="Tagihan rutin dan jatuh tempo berikutnya" right={<button className="btn" onClick={() => setEdit({ every: 'monthly', next: today(), accountId: accounts[0]?.id, categoryId: cats[0]?.id })}><Plus size={16} />Tambah</button>} />
    <div className="grid grid-cols-2 gap-3 mb-4"><div className="rounded-3xl p-4 bg-[#F3E8FF]"><div className="text-xs">Per bulan</div><b className="text-xl break-words">{fmt(Math.round(monthly))}</b></div><div className="rounded-3xl p-4 bg-[#E0F2FE]"><div className="text-xs">Per tahun</div><b className="text-xl break-words">{fmt(Math.round(monthly * 12))}</b></div></div>
    <div className="space-y-2">
      {list.map(r => { const c = categories.find(x => x.id === r.categoryId); const n = Math.round((day(r.next).getTime() - day(today()).getTime()) / 864e5); return <div key={r.id} className="card !p-3 flex items-center gap-3">
        <Icon name={c?.icon ?? 'Receipt'} color={c?.color ?? '#eee'} />
        <button className="flex-1 text-left min-w-0" onClick={() => setEdit(r)}><b className="block text-sm truncate">{r.name}</b><span className="text-xs text-gray-500">{EV[r.every]}{r.every === 'custom' ? ` ${r.days} hari` : ''} · {niceDate(r.next)}</span><br /><span className={`text-[11px] rounded-full px-2 ${n <= 7 ? 'bg-amber-100 text-amber-800' : 'bg-panel'}`}>{n < 0 ? `Terlambat ${-n} hari` : n === 0 ? 'Hari ini' : `${n} hari lagi`}</span></button>
        <div className="text-right"><b className="text-sm block">{fmt(r.amount)}</b><button className="btn2 !py-1 !px-2 !text-xs" onClick={() => log(r)}><Check size={14} />Catat</button></div>
      </div> })}
      {!list.length && <p className="text-sm text-gray-500 text-center py-8">Belum ada langganan. Tambahkan yang pertama.</p>}
    </div>
    {edit && <Modal title={edit.id ? 'Ubah langganan' : 'Langganan baru'} onClose={() => setEdit(null)}>
      <div className="space-y-3 text-sm">
        <input className="inp" placeholder="Nama" value={edit.name ?? ''} onChange={e => setEdit({ ...edit, name: e.target.value })} />
        <input className="inp" type="number" min={0} placeholder="Nominal" value={edit.amount ?? ''} onChange={e => setEdit({ ...edit, amount: +e.target.value })} />
        <select aria-label="Frekuensi" className="inp" value={edit.every} onChange={e => setEdit({ ...edit, every: e.target.value as Every })}>{Object.entries(EV).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
        {edit.every === 'custom' && <label className="block">Setiap berapa hari<input type="number" min={1} className="inp" value={edit.days ?? 30} onChange={e => setEdit({ ...edit, days: Math.max(1, +e.target.value) })} /></label>}
        <label className="block">Jatuh tempo berikutnya<input type="date" className="inp" value={edit.next ?? ''} onChange={e => setEdit({ ...edit, next: e.target.value })} /></label>
        <select aria-label="Akun" className="inp" value={edit.accountId} onChange={e => setEdit({ ...edit, accountId: e.target.value })}>{accounts.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}</select>
        <select aria-label="Kategori" className="inp" value={edit.categoryId} onChange={e => setEdit({ ...edit, categoryId: e.target.value })}>{cats.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}</select>
        <div className="flex gap-2">{edit.id && <button aria-label="Hapus langganan" className="btn2 text-rose-600" onClick={() => ask('Hapus langganan ini?', () => { set(d => ({ ...d, recurring: d.recurring.filter(x => x.id !== edit.id) })); setEdit(null) })}><Trash2 size={16} /></button>}<button className="btn flex-1" onClick={save}>Simpan</button></div>
      </div>
    </Modal>}
  </>
}

/* ---------- CSV ---------- */
function parseCSV(s: string): string[][] {
  s = s.replace(/^﻿/, '')
  const head = s.split('\n')[0], sep = head.split(';').length > head.split(',').length ? ';' : ','
  const rows: string[][] = []; let row: string[] = [], cur = '', q = false
  for (let i = 0; i < s.length; i++) {
    const c = s[i]
    if (q) { if (c === '"') { if (s[i + 1] === '"') { cur += '"'; i++ } else q = false } else cur += c }
    else if (c === '"') q = true
    else if (c === sep) { row.push(cur); cur = '' }
    else if (c === '\n') { row.push(cur); rows.push(row); row = []; cur = '' }
    else if (c !== '\r') cur += c
  }
  if (cur || row.length) { row.push(cur); rows.push(row) }
  return rows.filter(r => r.some(x => x.trim()))
}
const FIELDS: [string, string, RegExp][] = [['date', 'Tanggal', /date|tanggal|tgl/i], ['type', 'Tipe', /type|tipe|jenis/i], ['amount', 'Nominal', /amount|nominal|jumlah/i], ['category', 'Kategori', /categor|kategori/i], ['sub', 'Sub-kategori', /sub/i], ['account', 'Akun', /^(account|akun|dari)/i], ['to', 'Akun tujuan', /to_account|tujuan/i], ['note', 'Catatan', /note|catatan|ket/i]]
function toDate(s: string) {
  let m = s.trim().match(/^(\d{4})-(\d{1,2})-(\d{1,2})/), y: number, mo: number, d: number
  if (m) [y, mo, d] = [+m[1], +m[2], +m[3]]
  else { m = s.trim().match(/^(\d{1,2})[/\-.](\d{1,2})[/\-.](\d{4})/); if (!m) return null;[d, mo, y] = [+m[1], +m[2], +m[3]] }
  const x = new Date(y, mo - 1, d)
  return x.getMonth() === mo - 1 && x.getDate() === d ? `${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}` : null
}

export function Settings() {
  const { data, set, lid, ask, toast, fmt } = useApp()
  const { txns, accounts, categories, ledger } = useLedger()
  const [csv, setCsv] = useState<string[][] | null>(null)
  const [map, setMap] = useState<Record<string, number>>({})
  const [out, setOut] = useState('')
  const q = (v: unknown) => { let s = String(v ?? ''); if (/^[=+\-@]/.test(s)) s = "'" + s; return /[",;\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s }
  const build = () => [['date', 'type', 'amount', 'category', 'sub', 'account', 'to_account', 'note'], ...txns.map(t => [t.date, t.type, t.amount, categories.find(c => c.id === t.categoryId)?.name, t.sub, accounts.find(a => a.id === t.accountId)?.name, accounts.find(a => a.id === t.toAccountId)?.name, t.note])].map(r => r.map(q).join(',')).join('\n')
  const exportCsv = async () => {
    const body = build(), filename = `celengan-${ledger.name.toLowerCase().replace(/\W+/g, '-')}-${today()}.csv`
    const host = (window as unknown as { claude?: { use: (n: string) => Promise<{ save: (r: object) => Promise<unknown> } | null> } }).claude
    try {
      if (host?.use) {
        const dl = await host.use('downloads')
        if (!dl) { setOut(body); return toast('Unduhan tidak tersedia, salin teks di bawah') }
        await dl.save({ filename, data: '﻿' + body })
      } else {
        const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['﻿' + body], { type: 'text/csv' })); a.download = filename; document.body.appendChild(a); a.click(); a.remove()
      }
    } catch { setOut(body); toast('Unduhan dibatalkan, teks CSV ada di bawah') }
  }
  const load = (f?: File) => f?.text().then(s => {
    const rows = parseCSV(s)
    if (rows.length < 2) return toast('CSV kosong atau tidak valid')
    setCsv(rows); setMap(Object.fromEntries(FIELDS.map(([k, , re]) => [k, rows[0].findIndex(h => k === 'category' ? re.test(h) && !/sub/i.test(h) : re.test(h.trim()))])))
  })
  const convert = () => {
    if (!csv) return { d: null as Data | null, ok: 0, skip: 0 }
    const d: Data = { ...data, accounts: [...data.accounts], categories: [...data.categories], txns: [...data.txns] }
    let ok = 0, skip = 0
    const get = (r: string[], k: string) => (map[k] >= 0 ? r[map[k]] ?? '' : '').trim().replace(/^'(?=[=+\-@])/, '')
    const acct = (n: string) => { n = n || 'Impor'; let a = d.accounts.find(a => a.ledgerId === lid && a.name.toLowerCase() === n.toLowerCase()); if (!a) { a = { id: uid(), ledgerId: lid, name: n, type: 'bank', opening: 0 }; d.accounts.push(a) } return a.id }
    for (const r of csv.slice(1)) {
      const date = toDate(get(r, 'date')), raw = get(r, 'amount'), amount = findAmount(raw.replace(/^-/, ''))
      if (!date || !(amount > 0)) { skip++; continue }
      const tt = get(r, 'type').toLowerCase()
      const type = /transfer/.test(tt) ? 'transfer' : /income|masuk/.test(tt) ? 'income' : 'expense'
      const t: Txn = { id: uid(), ledgerId: lid, type, amount, date, accountId: acct(get(r, 'account')), note: get(r, 'note'), memberId: 'me', split: [] }
      if (type === 'transfer') { t.toAccountId = acct(get(r, 'to') || 'Impor tujuan'); if (t.toAccountId === t.accountId) { skip++; continue } }
      else {
        const n = get(r, 'category') || (type === 'income' ? 'Lain-lain' : 'Lainnya')
        let c = d.categories.find(c => c.ledgerId === lid && c.kind === type && c.name.toLowerCase() === n.toLowerCase())
        if (!c) { c = { id: uid(), ledgerId: lid, kind: type, name: n, icon: 'Package', color: PASTEL[d.categories.length % 5], budget: 0, subs: [] }; d.categories.push(c) }
        t.categoryId = c.id; t.sub = get(r, 'sub') || undefined
      }
      d.txns.unshift(t); ok++
    }
    return { d, ok, skip }
  }
  const preview = convert()
  return <>
    <Title t="Data & Pengaturan" s="Sinkron, mata uang, dan cadangan data" />
    <div className="grid lg:grid-cols-2 gap-4 items-start">
      <SyncCard />
      <div className="card"><h2 className="font-bold mb-2">Mata uang</h2><select aria-label="Mata uang" className="inp" value={data.currency} onChange={e => set(d => ({ ...d, currency: e.target.value as Currency }))}><option value="IDR">IDR (Rp)</option><option value="USD">USD ($)</option><option value="EUR">EUR (€)</option><option value="SGD">SGD (S$)</option></select><p className="text-xs text-gray-500 mt-2">Hanya mengubah format tampilan, tidak mengonversi kurs. Contoh: {fmt(1234567)}</p></div>
      <div className="card"><h2 className="font-bold mb-2">Ekspor & reset</h2><div className="flex flex-wrap gap-2"><button className="btn" onClick={exportCsv}><Download size={16} />Export to CSV</button><button className="btn2" onClick={() => setOut(build())}><Copy size={16} />Tampilkan teks</button><button className="btn2 text-rose-600" onClick={() => ask('Reset semua data ke data contoh? Data yang kamu catat akan hilang.', () => { set(() => seed()); toast('Data contoh dimuat ulang') })}><RotateCcw size={16} />Reset data contoh</button><button className="btn2 text-rose-600" onClick={() => ask('Kosongkan semua transaksi dan langganan, saldo akun jadi nol? Cocok untuk mulai mencatat data asli.', () => set(d => ({ ...d, txns: [], recurring: [], accounts: d.accounts.map(a => ({ ...a, opening: 0 })) })))}><Trash2 size={16} />Mulai dari kosong</button></div>
        {out && <><button className="btn2 mt-3" onClick={() => navigator.clipboard.writeText(out).then(() => toast('Tersalin'), () => toast('Blok teks lalu salin manual'))}>Salin</button><textarea aria-label="Teks CSV" readOnly className="inp h-32 mt-2 font-mono text-xs" value={out} onFocus={e => e.target.select()} /></>}
      </div>
      <div className="card lg:col-span-2 min-w-0"><h2 className="font-bold mb-2 flex gap-1"><Upload size={18} />Import CSV ke buku "{ledger.name}"</h2><input type="file" accept=".csv,text/csv" className="text-sm max-w-full" onChange={e => { load(e.target.files?.[0]); e.target.value = '' }} />
        {csv && <>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-2 mt-3">{FIELDS.map(([k, l]) => <label key={k} className="text-xs">{l}<select className="inp" value={map[k]} onChange={e => setMap({ ...map, [k]: +e.target.value })}><option value={-1}>— lewati —</option>{csv[0].map((h, i) => <option key={i} value={i}>{h}</option>)}</select></label>)}</div>
          <div className="overflow-x-auto mt-3"><table className="text-xs w-full"><thead><tr>{csv[0].map((h, i) => <th key={i} className="text-left p-1 border-b border-line">{h}</th>)}</tr></thead><tbody>{csv.slice(1, 6).map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j} className="p-1 border-b border-line whitespace-nowrap">{c}</td>)}</tr>)}</tbody></table></div>
          <p className="text-sm my-2">{preview.ok} baris siap diimpor, {preview.skip} dilewati (tanggal atau nominal tidak valid).</p>
          <div className="flex gap-2"><button className="btn" disabled={!preview.ok} onClick={() => { const r = convert(); set(() => r.d!); setCsv(null); toast(`${r.ok} transaksi diimpor`) }}>Impor</button><button className="btn2" onClick={() => setCsv(null)}>Batal</button></div>
        </>}
      </div>
    </div>
  </>
}
