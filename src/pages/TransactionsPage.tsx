import React, { useMemo, useState } from 'react'
import {
  ArrowDownRight,
  ArrowUpRight,
  BarChart2,
  ChevronDown,
  Download,
  Plus,
  Search,
  Trash2,
} from 'lucide-react'
import {
  Area,
  AreaChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
} from 'recharts'
import { useCashly } from '../context/CashlyContext'
import {
  formatDateHeading,
  formatRupiah,
  getPeriodProgress,
  getTodayISO,
  isDateInPeriod,
  offsetDaysISO,
} from '../lib/format'
import { ManualTxModal } from '../components/ManualTxModal'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { TransactionDetailModal } from '../components/TransactionDetailModal'
import { CategoryBadgeIcon } from '../components/BrandMark'
import { MotionOrbButton, MotionSegmentedTabs } from '../components/MotionPrimitives'
import { Transaction } from '../types'

const TIME_TABS: Array<{ key: '7hari' | 'bulan' | 'semua' | 'hari'; label: string }> = [
  { key: 'hari', label: 'Hari Ini' },
  { key: '7hari', label: 'Minggu' },
  { key: 'bulan', label: 'Bulan' },
  { key: 'semua', label: 'Semua' },
]

export const TransactionsPage: React.FC = () => {
  const {
    profile,
    transactions,
    wallets,
    categories,
    deleteTransaction,
    exportTransactionsCSV,
  } = useCashly()

  const [query, setQuery] = useState('')
  const [timeFilter, setTimeFilter] = useState<'semua' | 'bulan' | '7hari' | 'hari'>('bulan')
  const [walletFilter, setWalletFilter] = useState('semua')
  const [catFilter, setCatFilter] = useState('semua')
  const [typeFilter, setTypeFilter] = useState<'semua' | 'keluar' | 'masuk' | 'transfer'>('semua')
  const [manualOpen, setManualOpen] = useState(false)
  const [detailTx, setDetailTx] = useState<Transaction | null>(null)
  const [pendingDelete, setPendingDelete] = useState<Transaction | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState('')

  const hasActiveFilter =
    query.trim() !== '' ||
    timeFilter !== 'semua' ||
    walletFilter !== 'semua' ||
    catFilter !== 'semua' ||
    typeFilter !== 'semua'

  const period = getPeriodProgress(profile.awal_periode)

  const filtered = useMemo(() => {
    const today = getTodayISO()
    const weekAgo = offsetDaysISO(-7)

    return transactions.filter((tx) => {
      if (timeFilter === 'hari' && tx.tanggal !== today) return false
      if (timeFilter === '7hari' && tx.tanggal < weekAgo) return false
      if (timeFilter === 'bulan' && !isDateInPeriod(tx.tanggal, period.startISO, period.endISO))
        return false
      if (
        walletFilter !== 'semua' &&
        tx.wallet_id !== walletFilter &&
        tx.wallet_tujuan_id !== walletFilter
      )
        return false
      if (catFilter !== 'semua' && tx.category_id !== catFilter) return false
      if (typeFilter !== 'semua' && tx.tipe !== typeFilter) return false
      if (query.trim()) {
        const q = query.toLowerCase()
        const cat = categories.find((c) => c.id === tx.category_id)?.nama.toLowerCase() || ''
        const wal = wallets.find((w) => w.id === tx.wallet_id)?.nama.toLowerCase() || ''
        if (
          !tx.judul.toLowerCase().includes(q) &&
          !tx.catatan.toLowerCase().includes(q) &&
          !cat.includes(q) &&
          !wal.includes(q)
        ) {
          return false
        }
      }
      return true
    })
  }, [
    transactions,
    timeFilter,
    walletFilter,
    catFilter,
    typeFilter,
    query,
    categories,
    wallets,
    period.startISO,
    period.endISO,
  ])

  const summary = useMemo(() => {
    const totalIn = filtered
      .filter((t) => t.tipe === 'masuk')
      .reduce((s, t) => s + t.nominal, 0)
    const totalOut = filtered
      .filter((t) => t.tipe === 'keluar')
      .reduce((s, t) => s + t.nominal, 0)
    const net = totalIn - totalOut

    const byDate = new Map<string, { label: string; masuk: number; keluar: number }>()
    for (const tx of [...filtered].reverse()) {
      if (tx.tipe === 'transfer') continue
      const label = `${tx.tanggal.slice(8, 10)}/${tx.tanggal.slice(5, 7)}`
      const cur = byDate.get(tx.tanggal) || { label, masuk: 0, keluar: 0 }
      if (tx.tipe === 'masuk') cur.masuk += tx.nominal
      else cur.keluar += tx.nominal
      byDate.set(tx.tanggal, cur)
    }
    const chartData = Array.from(byDate.values())
    return { totalIn, totalOut, net, chartData }
  }, [filtered])

  const grouped = useMemo(() => {
    const map = new Map<string, Transaction[]>()
    for (const tx of filtered) {
      const list = map.get(tx.tanggal) || []
      list.push(tx)
      map.set(tx.tanggal, list)
    }
    return Array.from(map.entries()).sort((a, b) => b[0].localeCompare(a[0]))
  }, [filtered])

  const resetFilters = () => {
    setQuery('')
    setTimeFilter('semua')
    setWalletFilter('semua')
    setCatFilter('semua')
    setTypeFilter('semua')
  }

  const walletFilterLabel =
    walletFilter === 'semua'
      ? 'Semua Dompet'
      : wallets.find((w) => w.id === walletFilter)?.nama || 'Dompet'

  const catFilterLabel =
    catFilter === 'semua'
      ? 'Semua Kategori'
      : categories.find((c) => c.id === catFilter)?.nama || 'Kategori'

  const typeFilterLabel =
    typeFilter === 'keluar'
      ? 'Pengeluaran'
      : typeFilter === 'masuk'
        ? 'Pemasukan'
        : typeFilter === 'transfer'
          ? 'Transfer'
          : 'Semua Tipe'

  const chipClass = (active: boolean) =>
    `relative inline-flex items-center shrink-0 h-[34px] rounded-full border transition-colors ${
      active
        ? 'bg-primary-100 border-primary-200 text-primary-700'
        : 'bg-white border-[#EDF2F5] text-cashly-ink hover:bg-primary-50'
    }`

  return (
    <div className="space-y-5 pb-6">
      {/* Header over Deep Emerald Cloud-Cleft top band (Exact FigCraft 08) */}
      <div className="flex items-center justify-between gap-2">
        <div>
          <h1 className="font-heading text-[22px] font-bold text-white drop-shadow-[0_1px_6px_rgba(0,0,0,0.2)]">
            Arus Kas
          </h1>
          <p className="text-xs text-white/80 mt-0.5">Riwayat pemasukan dan pengeluaranmu</p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={exportTransactionsCSV}
            className="w-9 h-9 rounded-full bg-white/90 hover:bg-white border border-white flex items-center justify-center text-[#045243] shadow-[0_4px_12px_rgba(2,59,49,0.16)] transition-colors"
            aria-label="Ekspor transaksi ke CSV"
          >
            <Download className="w-4 h-4" aria-hidden="true" />
          </button>
          <MotionOrbButton onClick={() => setManualOpen(true)} ariaLabel="Tambah transaksi manual">
            <Plus className="w-5 h-5 stroke-[2.5]" aria-hidden="true" />
          </MotionOrbButton>
        </div>
      </div>

      {/* Motion layoutId Period Segmented Pills matching FigCraft 08 */}
      <MotionSegmentedTabs
        options={TIME_TABS.map((t) => ({ value: t.key, label: t.label }))}
        value={timeFilter}
        onChange={setTimeFilter}
      />

      {/* Summary Card: Total Pemasukan & Pengeluaran */}
      <section className="cashly-card p-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <div className="text-xs font-medium text-cashly-muted">Total Pemasukan</div>
            <div className="font-num text-xl font-bold text-cashly-ink mt-0.5">
              {formatRupiah(summary.totalIn)}
            </div>
          </div>
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#DCFCE7] text-cashly-income text-xs font-semibold">
            <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
            Masuk
          </span>
        </div>

        <div className="h-px bg-[#EDF2F5]" />

        <div className="flex items-center justify-between gap-2">
          <div>
            <div className="text-xs font-medium text-cashly-muted">Total Pengeluaran</div>
            <div className="font-num text-xl font-bold text-cashly-ink mt-0.5">
              {formatRupiah(summary.totalOut)}
            </div>
          </div>
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#FEE2E2] text-cashly-expense text-xs font-semibold">
            <ArrowDownRight className="w-3.5 h-3.5" aria-hidden="true" />
            Keluar
          </span>
        </div>
      </section>

      {/* Silky Bezier Area Chart Card */}
      {summary.chartData.length > 1 && (
        <section className="cashly-card p-5">
          <div className="h-44 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={summary.chartData} margin={{ top: 8, right: 6, left: 6, bottom: 0 }}>
                <defs>
                  <linearGradient id="cashlyAreaIn" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#10B981" stopOpacity={0.32} />
                    <stop offset="100%" stopColor="#10B981" stopOpacity={0.0} />
                  </linearGradient>
                  <linearGradient id="cashlyAreaOut" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#94C5B8" stopOpacity={0.22} />
                    <stop offset="100%" stopColor="#94C5B8" stopOpacity={0.0} />
                  </linearGradient>
                </defs>
                <XAxis
                  dataKey="label"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fontSize: 11, fill: '#64748B' }}
                />
                <Tooltip
                  formatter={(value: number) => formatRupiah(value)}
                  contentStyle={{
                    borderRadius: 14,
                    borderColor: '#E6EEF0',
                    boxShadow: '0 8px 24px rgba(15,23,42,0.08)',
                    fontSize: 12,
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="keluar"
                  name="Pengeluaran"
                  stroke="#94C5B8"
                  strokeWidth={2}
                  fill="url(#cashlyAreaOut)"
                />
                <Area
                  type="monotone"
                  dataKey="masuk"
                  name="Pemasukan"
                  stroke="#0D9468"
                  strokeWidth={2.6}
                  fill="url(#cashlyAreaIn)"
                  dot={{ r: 3, fill: '#0D9468', stroke: '#FFFFFF', strokeWidth: 1.5 }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
          <div className="flex items-center justify-center gap-5 mt-3 text-xs font-medium text-cashly-ink">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#0D9468]" aria-hidden="true" />
              Pemasukan
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#94C5B8]" aria-hidden="true" />
              Pengeluaran
            </span>
          </div>
        </section>
      )}

      {/* Selisih Bersih Card */}
      <section className="cashly-card p-5 flex items-center justify-between gap-3">
        <div>
          <div className="text-xs font-medium text-cashly-muted">Selisih Bersih</div>
          <div
            className={`font-num text-xl font-bold mt-0.5 ${
              summary.net >= 0 ? 'text-primary-700' : 'text-cashly-expense'
            }`}
          >
            {formatRupiah(summary.net, false, true)}
          </div>
        </div>
        <span className="w-11 h-11 rounded-full bg-primary-100 text-primary-700 flex items-center justify-center shrink-0">
          <BarChart2 className="w-5 h-5" aria-hidden="true" />
        </span>
      </section>

      {/* Search */}
      <div className="relative">
        <label htmlFor="tx-search" className="sr-only">
          Cari catatan transaksi
        </label>
        <Search
          className="w-4 h-4 text-cashly-muted absolute left-4 top-1/2 -translate-y-1/2"
          aria-hidden="true"
        />
        <input
          id="tx-search"
          type="text"
          placeholder="Cari catatan transaksi..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="w-full h-[46px] pl-11 pr-4 rounded-2xl bg-white border border-[#EDF2F5] shadow-card text-sm text-cashly-ink placeholder:text-[#94A3B8] focus:border-primary-700 focus:outline-none"
        />
      </div>

      {/* Compact Filter Chips */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
        <div className={chipClass(walletFilter !== 'semua')}>
          <span className="pl-3 pr-7 text-xs font-semibold whitespace-nowrap max-w-[136px] truncate pointer-events-none select-none">
            {walletFilterLabel}
          </span>
          <ChevronDown
            className="w-3.5 h-3.5 absolute right-2.5 pointer-events-none text-cashly-muted"
            aria-hidden="true"
          />
          <select
            aria-label="Filter dompet"
            value={walletFilter}
            onChange={(e) => setWalletFilter(e.target.value)}
            className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
          >
            <option value="semua">Semua Dompet</option>
            {wallets.map((w) => (
              <option key={w.id} value={w.id}>
                {w.nama}
              </option>
            ))}
          </select>
        </div>

        <div className={chipClass(catFilter !== 'semua')}>
          <span className="pl-3 pr-7 text-xs font-semibold whitespace-nowrap max-w-[140px] truncate pointer-events-none select-none">
            {catFilterLabel}
          </span>
          <ChevronDown
            className="w-3.5 h-3.5 absolute right-2.5 pointer-events-none text-cashly-muted"
            aria-hidden="true"
          />
          <select
            aria-label="Filter kategori"
            value={catFilter}
            onChange={(e) => setCatFilter(e.target.value)}
            className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
          >
            <option value="semua">Semua Kategori</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.nama}
              </option>
            ))}
          </select>
        </div>

        <div className={chipClass(typeFilter !== 'semua')}>
          <span className="pl-3 pr-7 text-xs font-semibold whitespace-nowrap pointer-events-none select-none">
            {typeFilterLabel}
          </span>
          <ChevronDown
            className="w-3.5 h-3.5 absolute right-2.5 pointer-events-none text-cashly-muted"
            aria-hidden="true"
          />
          <select
            aria-label="Filter tipe transaksi"
            value={typeFilter}
            onChange={(e) =>
              setTypeFilter(e.target.value as 'semua' | 'keluar' | 'masuk' | 'transfer')
            }
            className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
          >
            <option value="semua">Semua Tipe</option>
            <option value="keluar">Pengeluaran</option>
            <option value="masuk">Pemasukan</option>
            <option value="transfer">Transfer</option>
          </select>
        </div>
      </div>

      {/* Grouped Ledger */}
      {grouped.length === 0 ? (
        <div className="cashly-card p-7 text-center space-y-2.5">
          <p className="font-heading text-sm font-semibold text-cashly-ink">
            {hasActiveFilter
              ? 'Tidak ada transaksi yang cocok dengan filter'
              : 'Belum ada transaksi tercatat'}
          </p>
          <p className="text-xs text-cashly-muted">
            {hasActiveFilter
              ? 'Atur ulang filter pencarian untuk melihat catatan lainnya.'
              : 'Tambahkan transaksi pertamamu secara manual atau melalui Rupera AI.'}
          </p>
          <div className="pt-1">
            {hasActiveFilter ? (
              <button
                type="button"
                onClick={resetFilters}
                className="min-h-[42px] px-4 rounded-xl bg-primary-100 text-primary-700 text-xs font-semibold"
              >
                Reset Semua Filter
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setManualOpen(true)}
                className="min-h-[42px] px-4 rounded-xl emerald-cta text-white text-xs font-semibold"
              >
                Catat Transaksi Pertama
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {grouped.map(([date, list]) => {
            const subtotal = list.reduce(
              (s, tx) =>
                s + (tx.tipe === 'masuk' ? tx.nominal : tx.tipe === 'keluar' ? -tx.nominal : 0),
              0
            )
            return (
              <section key={date} className="space-y-2">
                <div className="flex items-center justify-between px-1">
                  <h2 className="text-xs font-semibold text-cashly-muted">
                    {formatDateHeading(date)}
                  </h2>
                  <span className="font-num text-xs font-semibold text-cashly-muted">
                    {formatRupiah(subtotal, false, true)}
                  </span>
                </div>

                <div className="cashly-card px-4 py-1 divide-y divide-[#EDF2F5]">
                  {list.map((tx) => {
                    const cat = categories.find((c) => c.id === tx.category_id)
                    const wal = wallets.find((w) => w.id === tx.wallet_id)
                    const walTo = tx.wallet_tujuan_id
                      ? wallets.find((w) => w.id === tx.wallet_tujuan_id)
                      : null
                    return (
                      <div key={tx.id} className="py-3.5 flex items-start justify-between gap-2.5">
                        <button
                          type="button"
                          onClick={() => setDetailTx(tx)}
                          className="flex items-start gap-3 min-w-0 flex-1 text-left group"
                        >
                          <CategoryBadgeIcon name={cat?.nama || tx.judul} tipe={tx.tipe} />
                          <div className="min-w-0 flex-1">
                            <div className="font-heading font-semibold text-[13.5px] text-cashly-ink leading-snug break-words group-hover:text-primary-700 transition-colors">
                              {tx.judul}
                            </div>
                            <div className="text-[11.5px] text-cashly-muted leading-snug break-words mt-0.5">
                              {tx.tipe === 'transfer'
                                ? `${wal?.nama || ''} ke ${walTo?.nama || ''}`
                                : `${cat?.nama || 'Lainnya'}${wal ? ` · ${wal.nama}` : ''}`}
                            </div>
                            {tx.catatan && tx.catatan !== tx.judul && (
                              <p className="text-[11px] text-cashly-muted leading-snug break-words mt-0.5">
                                {tx.catatan}
                              </p>
                            )}
                          </div>
                        </button>

                        <div className="flex items-center gap-0.5 shrink-0 pt-0.5">
                          <span
                            className={`font-num text-[13.5px] font-semibold ${
                              tx.tipe === 'masuk'
                                ? 'text-cashly-income'
                                : tx.tipe === 'keluar'
                                  ? 'text-cashly-expense'
                                  : 'text-cashly-ink'
                            }`}
                          >
                            {tx.tipe === 'masuk' ? '+' : tx.tipe === 'keluar' ? '-' : ''}
                            {formatRupiah(tx.nominal)}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              setDeleteError('')
                              setPendingDelete(tx)
                            }}
                            className="w-8 h-8 rounded-full text-cashly-muted hover:text-cashly-expense hover:bg-red-50 flex items-center justify-center transition-colors"
                            aria-label={`Hapus transaksi ${tx.judul}`}
                          >
                            <Trash2 className="w-4 h-4" aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                    )
                  })}
                </div>
              </section>
            )
          })}
        </div>
      )}

      <ManualTxModal open={manualOpen} onClose={() => setManualOpen(false)} />

      <TransactionDetailModal
        tx={detailTx}
        wallets={wallets}
        categories={categories}
        onClose={() => setDetailTx(null)}
        onDelete={(tx) => {
          setDeleteError('')
          setPendingDelete(tx)
        }}
      />

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        title="Hapus Transaksi?"
        description={
          pendingDelete
            ? `Transaksi "${pendingDelete.judul}" senilai ${formatRupiah(pendingDelete.nominal)} akan dihapus permanen dan saldo dompet akan disesuaikan.`
            : ''
        }
        confirmLabel="Ya, Hapus"
        loading={deleting}
        error={deleteError}
        onCancel={() => {
          setPendingDelete(null)
          setDeleteError('')
        }}
        onConfirm={async () => {
          if (!pendingDelete) return
          setDeleting(true)
          setDeleteError('')
          try {
            await deleteTransaction(pendingDelete.id)
            setPendingDelete(null)
          } catch (err) {
            setDeleteError(err instanceof Error ? err.message : 'Gagal menghapus transaksi.')
          } finally {
            setDeleting(false)
          }
        }}
      />
    </div>
  )
}
