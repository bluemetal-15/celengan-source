export type Kind = 'expense' | 'income'
export type TxType = Kind | 'transfer'
export type AccType = 'cash' | 'bank' | 'credit' | 'ewallet' | 'mutual' | 'stock'
export type Every = 'daily' | 'weekly' | 'monthly' | 'yearly' | 'custom'
export interface Member { id: string; name: string; color: string }
export interface Ledger { id: string; name: string; color: string; members: Member[] }
export interface Account { id: string; ledgerId: string; name: string; type: AccType; opening: number; limit?: number }
export interface Category { id: string; ledgerId: string; kind: Kind; name: string; icon: string; color: string; subs: string[]; budget: number }
export interface Txn { id: string; ledgerId: string; type: TxType; amount: number; date: string; accountId: string; toAccountId?: string; categoryId?: string; sub?: string; note: string; memberId: string; split: string[]; settle?: boolean }
export interface Recurring { id: string; ledgerId: string; name: string; amount: number; every: Every; days?: number; next: string; accountId: string; categoryId: string }
export type Currency = 'IDR' | 'USD' | 'EUR' | 'SGD'
export interface Data { v: 1; currency: Currency; active: string; ledgers: Ledger[]; accounts: Account[]; categories: Category[]; txns: Txn[]; recurring: Recurring[] }

export const PASTEL = ['#DCFCE7', '#E0F2FE', '#FEF3C7', '#FFE4E6', '#F3E8FF']
export const STRONG: Record<string, string> = { '#DCFCE7': '#22A35A', '#E0F2FE': '#2B8FD0', '#FEF3C7': '#E09A0B', '#FFE4E6': '#E2546B', '#F3E8FF': '#9460D6' }
export const CHART = ['#3B3E66', '#22A35A', '#E09A0B', '#E2546B', '#2B8FD0', '#9460D6', '#0F9D94', '#B4673A', '#8A8FA8', '#C2418F']

export const uid = () => Math.random().toString(36).slice(2, 10)
export const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
export const day = (s: string) => new Date(s + 'T00:00:00')
export const today = () => iso(new Date())
export const addDays = (s: string, n: number) => { const d = day(s); d.setDate(d.getDate() + n); return iso(d) }
export const addMonths = (s: string, n: number) => {
  const d = day(s), dd = d.getDate()
  d.setDate(1); d.setMonth(d.getMonth() + n)
  d.setDate(Math.min(dd, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()))
  return iso(d)
}
export const nextOf = (r: Recurring) => r.every === 'daily' ? addDays(r.next, 1) : r.every === 'weekly' ? addDays(r.next, 7) : r.every === 'monthly' ? addMonths(r.next, 1) : r.every === 'yearly' ? addMonths(r.next, 12) : addDays(r.next, r.days || 30)
export const perMonth = (r: Recurring) => r.amount * (r.every === 'daily' ? 365 / 12 : r.every === 'weekly' ? 52 / 12 : r.every === 'monthly' ? 1 : r.every === 'yearly' ? 1 / 12 : 365 / 12 / (r.days || 30))

const LOCALE: Record<Currency, string> = { IDR: 'id-ID', USD: 'en-US', EUR: 'de-DE', SGD: 'en-SG' }
export const money = (n: number, c: Currency) => new Intl.NumberFormat(LOCALE[c], { style: 'currency', currency: c, maximumFractionDigits: c === 'IDR' ? 0 : 2, minimumFractionDigits: 0 }).format(n)
export const short = (n: number) => { const a = Math.abs(n); const s = n < 0 ? '-' : ''; return a >= 1e9 ? s + +(a / 1e9).toFixed(1) + 'M' : a >= 1e6 ? s + +(a / 1e6).toFixed(1) + 'jt' : a >= 1e3 ? s + Math.round(a / 1e3) + 'rb' : s + a }
export const niceDate = (s: string, o: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short', year: 'numeric' }) => day(s).toLocaleDateString('id-ID', o)
export const sum = <T,>(a: T[], f: (x: T) => number) => a.reduce((s, x) => s + f(x), 0)

export const balance = (a: Account, txns: Txn[]) => txns.reduce((b, t) => {
  if (t.accountId === a.id) b += t.type === 'income' ? t.amount : -t.amount
  if (t.type === 'transfer' && t.toAccountId === a.id) b += t.amount
  return b
}, a.opening)

/* Evaluator aman untuk + - × ÷ tanpa eval */
export function calc(expr: string): number {
  const tok = expr.replace(/×/g, '*').replace(/÷/g, '/').replace(/[+\-*/.]+$/, '').match(/\d*\.?\d+|[+\-*/]/g)
  if (!tok) return 0
  const terms: number[] = []; let op = '+'
  for (const t of tok) {
    if ('+-*/'.includes(t)) { op = t; continue }
    const n = parseFloat(t)
    if (op === '+') terms.push(n); else if (op === '-') terms.push(-n)
    else if (op === '*') terms.push((terms.pop() ?? 0) * n); else terms.push(n ? (terms.pop() ?? 0) / n : 0)
  }
  return Math.round(sum(terms, x => x) * 100) / 100
}

export function seed(): Data {
  const t = today()
  const ledgers: Ledger[] = [
    { id: 'l1', name: 'Pribadi', color: '#E0F2FE', members: [{ id: 'me', name: 'Saya', color: '#3B3E66' }] },
    { id: 'l2', name: 'Rumah Tangga', color: '#DCFCE7', members: [{ id: 'me', name: 'Saya', color: '#3B3E66' }, { id: 'm2', name: 'Dina', color: '#E2546B' }, { id: 'm3', name: 'Raka', color: '#22A35A' }] },
    { id: 'l3', name: 'Liburan', color: '#FEF3C7', members: [{ id: 'me', name: 'Saya', color: '#3B3E66' }, { id: 'm4', name: 'Sari', color: '#9460D6' }] },
    { id: 'l4', name: 'Usaha Sampingan', color: '#F3E8FF', members: [{ id: 'me', name: 'Saya', color: '#3B3E66' }] },
  ]
  const data: Data = { v: 1, currency: 'IDR', active: 'l1', ledgers, accounts: [], categories: [], txns: [], recurring: [] }
  ledgers.forEach((l, li) => {
    const k = [1, 1.4, 0.8, 0.6][li]
    const A = (name: string, type: AccType, opening: number, limit?: number) => { const a = { id: uid(), ledgerId: l.id, name, type, opening, limit }; data.accounts.push(a); return a.id }
    const cash = A('Dompet', 'cash', 450000 * k), bca = A('BCA', 'bank', 6500000 * k)
    const gopay = A('GoPay', 'ewallet', 1300000 * k)
    if (li < 2) { A('Mandiri', 'bank', 2000000 * k); A('Kartu Kredit BCA', 'credit', -850000 * k, 8000000); A('OVO', 'ewallet', 150000); A('Reksa Dana Pasar Uang', 'mutual', 3000000 * k); A('Saham', 'stock', 2500000 * k) }
    const C = (name: string, icon: string, color: number, budget: number, subs: string[], kind: Kind = 'expense') => { const c = { id: uid(), ledgerId: l.id, kind, name, icon, color: PASTEL[color], subs, budget }; data.categories.push(c); return c.id }
    const food = C('Makanan', 'Utensils', 2, 1500000 * k, ['Sarapan', 'Makan siang', 'Makan malam', 'Kopi & jajan'])
    const move = C('Transportasi', 'Bus', 1, 500000 * k, ['Bensin', 'Ojek online', 'Parkir'])
    const shop = C('Belanja', 'ShoppingBag', 3, 800000 * k, ['Kebutuhan harian', 'Pakaian', 'Perawatan diri'])
    const bill = C('Tagihan', 'Receipt', 4, 900000 * k, ['Listrik', 'Internet', 'Pulsa', 'Kos'])
    const fun = C('Hiburan', 'Gamepad2', 0, 400000 * k, ['Streaming', 'Bioskop', 'Game'])
    C('Kesehatan', 'HeartPulse', 3, 300000 * k, ['Obat', 'Dokter'])
    C('Pendidikan', 'GraduationCap', 1, 400000 * k, ['Buku', 'Kursus', 'Print'])
    C('Lainnya', 'Package', 0, 250000 * k, [])
    const sal = C('Gaji', 'Wallet', 0, 0, [], 'income'), side = C('Freelance', 'Laptop', 1, 0, [], 'income')
    C('Hadiah', 'Gift', 3, 0, [], 'income'); C('Lain-lain', 'Coins', 2, 0, [], 'income')
    const rows: [string, string, number, string, string][] = [
      [food, 'Makan siang', 25000, cash, 'Ayam geprek'], [move, 'Ojek online', 18000, gopay, 'Ke kampus'], [food, 'Kopi & jajan', 22000, gopay, 'Es kopi'],
      [shop, 'Kebutuhan harian', 87000, bca, 'Sabun & sampo'], [fun, 'Bioskop', 50000, bca, 'Nonton'], [food, 'Makan malam', 30000, cash, 'Nasi goreng'],
      [move, 'Bensin', 40000, cash, 'Pertalite'], [bill, 'Pulsa', 75000, bca, 'Paket data'], [food, 'Sarapan', 12000, cash, 'Bubur'],
    ]
    for (let i = 0; i < 100; i++) {
      const r = rows[(i * 7 + li) % rows.length], m = l.members[i % l.members.length]
      data.txns.push({ id: uid(), ledgerId: l.id, type: 'expense', amount: Math.round(r[2] * k / 1000) * 1000, date: addDays(t, -Math.floor(i * 1.6)), accountId: r[3], categoryId: r[0], sub: r[1], note: r[4], memberId: m.id, split: l.members.length > 1 && i % 3 === 0 ? l.members.map(x => x.id) : [] })
    }
    for (let i = 0; i < 6; i++) {
      data.txns.push({ id: uid(), ledgerId: l.id, type: 'income', amount: 4200000 * k, date: addMonths(t.slice(0, 8) + '01', -i), accountId: bca, categoryId: sal, note: 'Gaji bulanan', memberId: 'me', split: [] })
      data.txns.push({ id: uid(), ledgerId: l.id, type: 'income', amount: (300000 + (i % 3) * 150000) * k, date: addDays(t, -(i * 30 + 3)), accountId: bca, categoryId: side, note: 'Proyek kecil', memberId: 'me', split: [] })
    }
    const R = (name: string, amount: number, every: Every, inDays: number, categoryId: string) => data.recurring.push({ id: uid(), ledgerId: l.id, name, amount, every, next: addDays(t, inDays), accountId: bca, categoryId })
    if (li === 0) { R('Netflix', 186000, 'monthly', 3, fun); R('Spotify', 54990, 'monthly', 11, fun); R('Internet Rumah', 275000, 'monthly', 6, bill); R('Domain Website', 180000, 'yearly', 45, bill) }
    if (li === 1) { R('Listrik', 350000, 'monthly', 5, bill); R('Air Galon', 22000, 'weekly', 2, shop); R('Parkir Langganan', 90000, 'monthly', 14, move) }
  })
  return data
}

/* ---------- Parser teks & struk (berbasis aturan, offline) ---------- */
const KEY: [RegExp, string[], string?][] = [
  [/netflix|spotify|youtube|disney|bioskop|nonton|game|steam/i, ['Hiburan']],
  [/makan|lunch|dinner|breakfast|sarapan|kopi|coffee|nasi|ayam|bakso|mie|snack|jajan|resto|cafe|kfc|mcd/i, ['Makanan']],
  [/gojek|grab|ojek|bensin|pertalite|pertamax|parkir|tol|bus|kereta|taxi|transport/i, ['Transportasi']],
  [/listrik|pln|internet|wifi|pulsa|paket data|kos|sewa|pdam|tagihan/i, ['Tagihan']],
  [/obat|apotek|dokter|klinik|vitamin/i, ['Kesehatan']],
  [/buku|kursus|print|fotokopi|ukt|kuliah/i, ['Pendidikan']],
  [/indomaret|alfamart|belanja|baju|sabun|sampo|shopee|tokopedia|supermarket/i, ['Belanja']],
  [/gaji|salary|payroll/i, ['Gaji'], 'income'],
  [/freelance|proyek|project|honor/i, ['Freelance'], 'income'],
  [/hadiah|bonus|angpao/i, ['Hadiah'], 'income'],
]
export function findAmount(s: string): number {
  const found = [...s.matchAll(/(\d+(?:[.,]\d+)*)\s*(rb|ribu|k|jt|juta)?\b/gi)].map(m => {
    const u = (m[2] || '').toLowerCase()
    let raw = m[1]
    if (u) raw = raw.replace(',', '.')
    else raw = /^\d{1,3}([.,]\d{3})+$/.test(raw) ? raw.replace(/[.,]/g, '') : raw.replace(',', '.')
    return { n: parseFloat(raw) * (u === 'jt' || u === 'juta' ? 1e6 : u ? 1e3 : 1), u }
  }).filter(x => !isNaN(x.n))
  if (!found.length) return 0
  return (found.find(x => x.u) ?? found.reduce((a, b) => b.n > a.n ? b : a)).n
}
export function parseEntry(text: string, cats: Category[], accs: Account[]) {
  const low = text.toLowerCase()
  const hit = KEY.find(k => k[0].test(low))
  const byName = cats.find(c => low.includes(c.name.toLowerCase()))
  const type: Kind = byName?.kind ?? (hit?.[2] === 'income' ? 'income' : 'expense')
  const cat = byName ?? cats.find(c => c.name === hit?.[1][0] && c.kind === type) ?? cats.find(c => c.kind === type && /lain/i.test(c.name)) ?? cats.find(c => c.kind === type)
  const acc = [...accs].sort((a, b) => b.name.length - a.name.length).find(a => low.includes(a.name.toLowerCase())) ?? (/tunai|cash/.test(low) ? accs.find(a => a.type === 'cash') : undefined)
  const every: Every | undefined = /monthly|bulanan|tiap bulan|per bulan/.test(low) ? 'monthly' : /weekly|mingguan|tiap minggu/.test(low) ? 'weekly' : /yearly|tahunan|tiap tahun/.test(low) ? 'yearly' : /daily|harian|tiap hari/.test(low) ? 'daily' : undefined
  const date = /kemarin|yesterday/.test(low) ? addDays(today(), -1) : today()
  const words = text.split(/\s+/).filter(w => !/^\d[\d.,]*(rb|ribu|k|jt|juta)?$/i.test(w) && !/^(rp|monthly|weekly|yearly|daily|bulanan|mingguan|tahunan|harian|kemarin|yesterday)$/i.test(w) && w.toLowerCase() !== acc?.name.toLowerCase())
  return { type, amount: findAmount(text), category: cat, account: acc, every, date, note: words.join(' ') }
}
export function parseReceipt(text: string) {
  const lines = text.split('\n').map(l => l.trim()).filter(Boolean)
  const merchant = lines[0] ?? ''
  let date = today()
  const a = text.match(/\b(\d{4})-(\d{2})-(\d{2})\b/), b = text.match(/\b(\d{1,2})[/\-.](\d{1,2})[/\-.](\d{2,4})\b/)
  if (a) date = a[0]; else if (b) date = `${b[3].length === 2 ? '20' + b[3] : b[3]}-${b[2].padStart(2, '0')}-${b[1].padStart(2, '0')}`
  if (isNaN(day(date).getTime())) date = today()
  const items: { name: string; price: number }[] = []; let total = 0
  for (const l of lines.slice(1)) {
    const m = l.match(/^(.*?)[\s:]+(?:rp\.?\s*)?(\d{1,3}(?:[.,]\d{3})+|\d{3,})$/i)
    if (!m) continue
    const price = findAmount(m[2])
    if (/sub\s*total/i.test(m[1])) continue
    if (/total/i.test(m[1])) total = price
    else if (!/tunai|cash|kembali|change|bayar|debit|tanggal|date|telp/i.test(m[1])) items.push({ name: m[1], price })
  }
  return { merchant, date, items, total: total || sum(items, i => i.price) }
}
