import { useState } from 'react'
import { Delete, Sparkles, Trash2 } from 'lucide-react'
import { calc, parseEntry, parseReceipt, today, uid, niceDate, sum, type Txn, type TxType, type Every, nextOf } from './model'
import { Modal, Seg, Icon, useApp, useLedger } from './ui'

export default function AddModal({ init, onClose }: { init: Partial<Txn>; onClose: () => void }) {
  const { set, lid, fmt, toast, ask } = useApp()
  const { accounts, categories, ledger } = useLedger()
  const editing = !!init.id
  const [tab, setTab] = useState<'manual' | 'ai'>('manual')
  const [type, setType] = useState<TxType>(init.type ?? 'expense')
  const [expr, setExpr] = useState(init.amount ? String(init.amount) : '')
  const [cat, setCat] = useState(init.categoryId ?? '')
  const [sub, setSub] = useState(init.sub ?? '')
  const [acc, setAcc] = useState(init.accountId ?? accounts[0]?.id ?? '')
  const [to, setTo] = useState(init.toAccountId ?? accounts.find(a => a.id !== (init.accountId ?? accounts[0]?.id))?.id ?? '')
  const [date, setDate] = useState(init.date ?? today())
  const [note, setNote] = useState(init.note ?? '')
  const [member, setMember] = useState(init.memberId ?? 'me')
  const [split, setSplit] = useState<string[]>(init.split ?? [])
  const [every, setEvery] = useState<Every | ''>('')
  const [text, setText] = useState('')
  const [receipt, setReceipt] = useState('')
  const [scan, setScan] = useState<ReturnType<typeof parseReceipt> | null>(null)
  const [img, setImg] = useState('')

  const cats = categories.filter(c => c.kind === type)
  const current = cats.find(c => c.id === cat) ?? cats[0]
  const amount = calc(expr)

  const press = (k: string) => setExpr(e => {
    if (k === '⌫') return e.slice(0, -1)
    if ('+-×÷'.includes(k)) return !e ? '' : /[+\-×÷.]$/.test(e) ? e.slice(0, -1) + k : e + k
    if (k === '.') return /\d*\.\d*$/.test(e) ? e : e + (/\d$/.test(e) ? '.' : '0.')
    return e.length > 40 ? e : e === '0' ? k : e + k
  })

  const save = () => {
    if (!(amount > 0)) return toast('Isi nominal lebih dari 0')
    if (!acc) return toast('Buat akun dulu di menu Akun')
    if (type === 'transfer' && (!to || to === acc)) return toast('Pilih dua akun yang berbeda')
    if (type !== 'transfer' && !current) return toast('Belum ada kategori')
    if (!date) return toast('Isi tanggal')
    const t: Txn = { id: init.id ?? uid(), ledgerId: lid, type, amount, date, accountId: acc, note: note.trim(), memberId: member, split: type === 'expense' ? split : [], ...(type === 'transfer' ? { toAccountId: to } : { categoryId: current!.id, sub: current!.subs.includes(sub) ? sub : undefined }) }
    set(d => ({
      ...d, txns: editing ? d.txns.map(x => x.id === t.id ? t : x) : [t, ...d.txns],
      recurring: every && type === 'expense' && !editing ? [...d.recurring, { id: uid(), ledgerId: lid, name: note.trim() || current!.name, amount, every, next: nextOf({ every, next: date } as never), accountId: acc, categoryId: current!.id }] : d.recurring,
    }))
    toast(every && type === 'expense' && !editing ? 'Tersimpan, plus jadwal berulang' : 'Transaksi tersimpan'); onClose()
  }

  const applyText = () => {
    const r = parseEntry(text, categories, accounts)
    if (!r.amount) return toast('Nominal tidak terbaca')
    setType(r.type); setExpr(String(r.amount)); setCat(r.category?.id ?? ''); setSub(''); if (r.account) setAcc(r.account.id); setDate(r.date); setNote(r.note); setEvery(r.every ?? ''); setTab('manual'); toast('Terisi otomatis, cek dulu lalu Simpan')
  }
  const useScan = () => {
    if (!scan) return
    const r = parseEntry(`${scan.merchant} ${scan.items.map(i => i.name).join(' ')}`, categories, accounts)
    const c = r.category?.kind === 'expense' ? r.category : categories.find(c => c.kind === 'expense')
    setType('expense'); setExpr(String(scan.total)); setCat(c?.id ?? ''); setDate(scan.date); setNote(`${scan.merchant}: ${scan.items.map(i => i.name).join(', ')}`); setTab('manual')
  }
  const onFile = (f?: File) => {
    if (!f) return
    if (f.type.startsWith('image/')) { setImg(URL.createObjectURL(f)); return }
    f.text().then(s => { setReceipt(s); setScan(parseReceipt(s)) })
  }

  return (
    <Modal title={editing ? 'Ubah transaksi' : 'Catat cepat'} onClose={onClose}>
      {!editing && <div className="mb-3"><Seg value={tab} onChange={setTab} options={[['manual', 'Manual'], ['ai', 'AI Quick Entry']]} /></div>}
      {tab === 'ai' ? (
        <div className="space-y-4">
          <div>
            <label className="text-sm font-bold flex gap-1 items-center mb-1"><Sparkles size={15} />Ketik seperti ngobrol</label>
            <form className="flex gap-2" onSubmit={e => { e.preventDefault(); applyText() }}>
              <input className="inp" value={text} onChange={e => setText(e.target.value)} placeholder="Lunch 45000 BCA" />
              <button className="btn">Isi</button>
            </form>
            <div className="flex flex-wrap gap-2 mt-2">{['Lunch 45000 BCA', 'Netflix 186000 monthly', 'Bensin 40rb tunai kemarin'].map(x => <button key={x} className="text-xs bg-panel border border-line rounded-full px-2 py-1" onClick={() => setText(x)}>{x}</button>)}</div>
          </div>
          <div className="border-t border-line pt-3">
            <p className="text-sm font-bold">Pembaca struk (simulasi)</p>
            <p className="text-xs text-gray-500 mb-2">Tempel teks struk atau unggah file .txt. Foto hanya ditampilkan sebagai acuan, teksnya belum bisa dibaca otomatis.</p>
            <input type="file" accept=".txt,text/plain,image/*" className="text-xs mb-2 max-w-full" onChange={e => onFile(e.target.files?.[0])} />
            {img && <img src={img} alt="Foto struk" className="max-h-48 rounded-xl mb-2" />}
            <textarea className="inp h-32 font-mono" value={receipt} onChange={e => setReceipt(e.target.value)} placeholder={'INDOMARET SUMBERSARI\n16/12/2026\nAir mineral 4.000\nRoti 12.500\nTOTAL 16.500'} />
            <div className="flex gap-2 mt-2">
              <button className="btn2" onClick={() => setReceipt(`INDOMARET SUMBERSARI\n${today().split('-').reverse().join('/')}\nAir mineral 4.000\nRoti coklat 12.500\nSabun mandi 9.800\nTOTAL 26.300\nTUNAI 30.000\nKEMBALI 3.700`)}>Contoh</button>
              <button className="btn" onClick={() => { const r = parseReceipt(receipt); r.total ? setScan(r) : toast('Item atau total tidak terbaca') }}>Baca struk</button>
            </div>
            {scan && <div className="mt-3 rounded-2xl bg-panel border border-line p-3 text-sm">
              <b>{scan.merchant}</b><div className="text-xs text-gray-500">{niceDate(scan.date)}</div>
              {scan.items.map((i, n) => <div key={n} className="flex justify-between"><span>{i.name}</span><span>{fmt(i.price)}</span></div>)}
              <div className="flex justify-between font-bold border-t border-line mt-1 pt-1"><span>Total</span><span>{fmt(scan.total)}</span></div>
              {scan.items.length > 0 && sum(scan.items, i => i.price) !== scan.total && <p className="text-xs text-amber-700">Jumlah item berbeda dari total, cek lagi.</p>}
              <button className="btn w-full mt-2" onClick={useScan}>Pakai data ini</button>
            </div>}
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          <Seg value={type} onChange={t => { setType(t); setCat(''); setSub('') }} options={[['expense', 'Expense'], ['income', 'Income'], ['transfer', 'Transfer']]} />
          {type !== 'transfer' && <div className="grid grid-cols-4 gap-2">
            {cats.map(c => <button key={c.id} onClick={() => { setCat(c.id); setSub('') }} className={`flex flex-col items-center gap-1 p-1.5 rounded-2xl border-2 ${current?.id === c.id ? 'border-navy bg-panel' : 'border-transparent'}`}><Icon name={c.icon} color={c.color} /><span className="text-[11px] leading-tight text-center">{c.name}</span></button>)}
          </div>}
          {type !== 'transfer' && !!current?.subs.length && <div className="flex flex-wrap gap-1.5">{current.subs.map(s => <button key={s} onClick={() => setSub(sub === s ? '' : s)} className={`text-xs rounded-full px-2.5 py-1 border ${sub === s ? 'bg-navy text-white border-navy' : 'border-line'}`}>{s}</button>)}</div>}
          <div className="rounded-2xl bg-panel border border-line px-4 py-2 text-right">
            <input aria-label="Nominal" inputMode="none" className="w-full bg-transparent text-right text-sm text-gray-500 outline-none" placeholder="0" value={expr} onChange={e => setExpr(e.target.value.replace(/\*/g, '×').replace(/\//g, '÷').replace(/[^\d.+\-×÷]/g, ''))} onKeyDown={e => e.key === 'Enter' && save()} />
            <div className="text-3xl font-extrabold break-all">{fmt(amount)}</div>
          </div>
          <div className="grid grid-cols-4 gap-1.5">
            {['7', '8', '9', '÷', '4', '5', '6', '×', '1', '2', '3', '-', '.', '0', '⌫', '+'].map(k => <button key={k} onClick={() => press(k)} aria-label={k === '⌫' ? 'Hapus' : k} className={`h-11 rounded-xl text-lg font-bold grid place-items-center active:scale-95 ${'÷×-+'.includes(k) ? 'bg-amber-100' : 'bg-panel border border-line'}`}>{k === '⌫' ? <Delete size={20} /> : k}</button>)}
          </div>
          <div className="grid grid-cols-2 gap-2">
            <label className="text-xs text-gray-500">{type === 'transfer' ? 'Dari akun' : 'Akun'}<select className="inp" value={acc} onChange={e => setAcc(e.target.value)}>{accounts.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}</select></label>
            {type === 'transfer' && <label className="text-xs text-gray-500">Ke akun<select className="inp" value={to} onChange={e => setTo(e.target.value)}>{accounts.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}</select></label>}
            <label className="text-xs text-gray-500">Tanggal<input type="date" className="inp" value={date} onChange={e => setDate(e.target.value)} /></label>
            {type === 'expense' && !editing && <label className="text-xs text-gray-500">Berulang<select className="inp" value={every} onChange={e => setEvery(e.target.value as Every)}><option value="">Tidak</option><option value="daily">Harian</option><option value="weekly">Mingguan</option><option value="monthly">Bulanan</option><option value="yearly">Tahunan</option></select></label>}
            {ledger.members.length > 1 && <label className="text-xs text-gray-500">Dibayar oleh<select className="inp" value={member} onChange={e => setMember(e.target.value)}>{ledger.members.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}</select></label>}
          </div>
          {type === 'expense' && ledger.members.length > 1 && <div className="text-xs text-gray-500">Patungan dengan:{ledger.members.map(m => <label key={m.id} className="inline-flex gap-1 ml-3 py-1"><input type="checkbox" checked={split.includes(m.id)} onChange={() => setSplit(s => s.includes(m.id) ? s.filter(x => x !== m.id) : [...s, m.id])} />{m.name}</label>)}</div>}
          <input className="inp" placeholder="Catatan" value={note} onChange={e => setNote(e.target.value)} />
          <div className="flex gap-2">
            {editing && <button className="btn2 text-rose-600" aria-label="Hapus transaksi" onClick={() => ask('Hapus transaksi ini?', () => { set(d => ({ ...d, txns: d.txns.filter(x => x.id !== init.id) })); onClose() })}><Trash2 size={18} /></button>}
            <button className="btn flex-1 !py-3" onClick={save}>Save</button>
          </div>
        </div>
      )}
    </Modal>
  )
}
