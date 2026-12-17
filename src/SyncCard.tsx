import { useState } from 'react'
import { Cloud } from 'lucide-react'
import { pretty } from './sync'
import { useApp } from './ui'

export default function SyncCard() {
  const { sync, toast, ask } = useApp()
  const [input, setInput] = useState('')
  const [wait, setWait] = useState(false)
  const [err, setErr] = useState('')
  const [show, setShow] = useState(false)
  const run = async (f: () => Promise<string>) => {
    setWait(true); setErr('')
    try { setErr(await f()) } catch { setErr('Tidak bisa terhubung ke server') } finally { setWait(false) }
  }
  const join = () => input.trim() && ask('Data di perangkat ini akan diganti dengan data dari kode tersebut. Lanjutkan?', () => run(async () => (await sync.join(input)) ? '' : 'Kode tidak ditemukan'))
  return <div className="card lg:col-span-2">
    <h2 className="font-bold mb-2 flex gap-1 items-center"><Cloud size={18} />Sinkron antar perangkat</h2>
    {!sync.enabled ? <p className="text-sm text-gray-500">Sinkron belum diatur. Isi VITE_SUPABASE_URL dan VITE_SUPABASE_KEY.</p>
      : sync.code ? <div className="text-sm space-y-2">
        <p className="text-gray-500">{sync.status || 'Menyinkronkan…'}</p>
        <p>Kode sinkron: <b className="font-mono break-all">{show ? pretty(sync.code) : '•••••-•••••-•••••-•••••'}</b></p>
        <p className="text-xs text-gray-500">Simpan baik-baik. Siapa pun yang punya kode ini bisa melihat dan mengubah datamu.</p>
        <div className="flex flex-wrap gap-2">
          <button className="btn2" onClick={() => setShow(!show)}>{show ? 'Sembunyikan' : 'Lihat kode'}</button>
          <button className="btn2" onClick={() => navigator.clipboard.writeText(pretty(sync.code)).then(() => toast('Kode tersalin'), () => setShow(true))}>Salin</button>
          <button className="btn" onClick={() => sync.sync()}>Sinkron sekarang</button>
          <button className="btn2 text-rose-600" onClick={() => ask('Putuskan sinkron di perangkat ini? Pastikan kodenya sudah disimpan. Data tetap ada di sini.', sync.disconnect)}>Putuskan</button>
        </div>
      </div>
        : <div className="space-y-3 max-w-md text-sm">
          <p className="text-gray-500">Perangkat pertama: buat kode. Perangkat lain: masukkan kode itu.</p>
          <button className="btn" disabled={wait} onClick={() => run(async () => { await sync.create(); return '' })}>Buat kode sinkron</button>
          <form className="flex gap-2" onSubmit={e => { e.preventDefault(); join() }}>
            <input aria-label="Kode sinkron" className="inp font-mono" autoCapitalize="characters" autoComplete="off" placeholder="Masukkan kode" value={input} onChange={e => setInput(e.target.value)} />
            <button className="btn2" disabled={wait}>Hubungkan</button>
          </form>
          {err && <p role="alert" className="text-rose-600">{err}</p>}
        </div>}
  </div>
}
