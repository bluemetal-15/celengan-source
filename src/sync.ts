import { useCallback, useEffect, useRef, useState, type Dispatch, type SetStateAction } from 'react'
import { createClient } from '@supabase/supabase-js'
import type { Data } from './model'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const key = import.meta.env.VITE_SUPABASE_KEY as string | undefined
const sb = url && key ? createClient(url.trim(), key.trim(), { auth: { persistSession: false, autoRefreshToken: false } }) : null
const META = 'celengan:kode'
interface Meta { code: string; ver: number; dirty: boolean }
const EMPTY: Meta = { code: '', ver: 0, dirty: false }
const loadMeta = (): Meta => { try { const m = JSON.parse(localStorage.getItem(META) ?? 'null'); if (m) return m } catch { /* abaikan */ } return EMPTY }
/* buku yang sedang dibuka berbeda tiap perangkat, jadi tidak dihitung sebagai perubahan */
const changed = (a: Data, b: Data) => JSON.stringify({ ...a, active: '' }) !== JSON.stringify({ ...b, active: '' })
const clean = (s: string) => s.toUpperCase().replace(/[^A-Z0-9]/g, '')
export const pretty = (s: string) => s.match(/.{1,5}/g)?.join('-') ?? ''
const newCode = () => Array.from(crypto.getRandomValues(new Uint8Array(20)), n => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[n % 32]).join('')

async function pull(code: string) {
  const { data, error } = await sb!.rpc('celengan_get', { p_code: code })
  if (error) throw error
  return (data as { data: Data; version: number }[])[0]
}
async function push(code: string, data: Data, expected: number) {
  const res = await sb!.rpc('celengan_save', { p_code: code, p_data: data, p_expected: expected })
  if (res.error) throw res.error
  return res.data as number | null
}

export function useSync(data: Data, setData: Dispatch<SetStateAction<Data>>) {
  const meta = useRef<Meta>(loadMeta())
  const [code, setCode] = useState(meta.current.code)
  const [status, setStatus] = useState('')
  const [conflict, setConflict] = useState<{ data: Data; version: number } | null>(null)
  const latest = useRef(data)
  const rev = useRef(0)
  const busy = useRef(false)
  const paused = useRef(false)
  const timer = useRef<number>(undefined)

  const saveMeta = (m: Partial<Meta>) => { meta.current = { ...meta.current, ...m }; try { localStorage.setItem(META, JSON.stringify(meta.current)) } catch { /* abaikan */ } }
  const apply = useCallback((d: Data) => {
    const next = d.ledgers.some(l => l.id === latest.current.active) ? { ...d, active: latest.current.active } : d
    latest.current = next; setData(next)
  }, [setData])

  const sync = useCallback(async () => {
    const c = meta.current.code
    if (!sb || !c || busy.current || paused.current) return
    busy.current = true
    try {
      const at = rev.current
      const row = await pull(c)
      if (meta.current.code !== c) return
      const m = meta.current
      if (!row) throw new Error('hilang')
      if (row.version !== m.ver) {
        if ((m.dirty || rev.current !== at) && changed(row.data, latest.current)) { paused.current = true; setConflict({ data: row.data, version: row.version }) }
        else { apply(row.data); saveMeta({ ver: row.version, dirty: false }) }
      } else if (m.dirty) {
        const sent = rev.current
        const v = await push(c, latest.current, m.ver)
        if (v && meta.current.code === c) saveMeta({ ver: v, dirty: rev.current !== sent })
      }
      setStatus(meta.current.dirty ? 'Menunggu dikirim' : `Tersinkron ${new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}`)
    } catch {
      setStatus('Gagal sinkron, akan dicoba lagi')
    } finally { busy.current = false }
  }, [apply])

  useEffect(() => {
    if (!code) return
    sync()
    const wake = () => { if (document.visibilityState === 'visible') sync() }
    const every = window.setInterval(wake, 15000)
    addEventListener('focus', wake); addEventListener('online', wake); document.addEventListener('visibilitychange', wake)
    return () => { clearInterval(every); removeEventListener('focus', wake); removeEventListener('online', wake); document.removeEventListener('visibilitychange', wake) }
  }, [code, sync])

  /* dipakai untuk semua perubahan dari pengguna */
  const update = useCallback((f: (d: Data) => Data) => {
    const prev = latest.current, next = f(prev)
    latest.current = next; setData(next)
    if (sb && meta.current.code && changed(prev, next)) { rev.current++; saveMeta({ dirty: true }); clearTimeout(timer.current); timer.current = window.setTimeout(sync, 1000) }
  }, [setData, sync])

  const resolve = (use: 'cloud' | 'local') => {
    if (!conflict) return
    if (use === 'cloud') { apply(conflict.data); saveMeta({ ver: conflict.version, dirty: false }) }
    else saveMeta({ ver: conflict.version, dirty: true })
    setConflict(null); paused.current = false; sync()
  }
  const create = async () => {
    const c = newCode(), at = rev.current
    const v = await push(c, latest.current, 0)
    if (!v) throw new Error('gagal')
    saveMeta({ code: c, ver: v, dirty: rev.current !== at }); setCode(c)
  }
  /* false = kode tidak ditemukan */
  const join = async (input: string) => {
    const c = clean(input)
    const row = c.length === 20 ? await pull(c) : undefined
    if (!row) return false
    apply(row.data); saveMeta({ code: c, ver: row.version, dirty: false }); setCode(c)
    return true
  }
  const disconnect = () => { clearTimeout(timer.current); saveMeta(EMPTY); paused.current = false; setConflict(null); setCode(''); setStatus('') }
  return { enabled: !!sb, code, status, conflict, update, resolve, create, join, disconnect, sync }
}
export type Sync = ReturnType<typeof useSync>
