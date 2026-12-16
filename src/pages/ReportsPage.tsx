import React, { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { AnimatePresence, motion } from 'motion/react'
import { ChevronRight, Search, X } from 'lucide-react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { useCashly } from '../context/CashlyContext'
import { MotionSegmentedTabs, V3Icon3D } from '../components/MotionPrimitives'
import { TransactionDetailModal } from '../components/TransactionDetailModal'
import { ReportRangeOption, Transaction, TransactionType } from '../types'
import {
  formatDateHeading,
  formatDateShortLabel,
  formatRupiah,
  getPeriodProgress,
  getTodayISO,
  isDateInPeriod,
} from '../lib/format'
import { CALM_SPRING, SMOOTH_EASE, TAB_SPRING, TAP_PRESS } from '../lib/motion'

const PIE_COLORS = ['#023938', '#055A4B', '#10B981', '#5CC1A3', '#94C5B8', '#D97706', '#EF4444']
const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des']

type ReportViewTab = 'grafik' | 'riwayat'
type HistoryTypeFilter = 'semua' | TransactionType

function formatLocalISO(d: Date): string {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

function formatAxisRupiah(value: number): string {
  const abs = Math.abs(value)
  if (abs === 0) return '0'
  if (abs >= 1_000_000_000) {
    return `${(abs / 1_000_000_000).toFixed(1).replace(/\.0$/, '')}M`
  }
  if (abs >= 1_000_000) {
    return `${(abs / 1_000_000).toFixed(1).replace(/\.0$/, '')}jt`
  }
  if (abs >= 1_000) {
    return `${Math.round(abs / 1_000)}rb`
  }
  return String(abs)
}

function pickCategory3DIcon(catName: string): string {
  const lower = catName.toLowerCase()
  if (lower.includes('kopi') || lower.includes('jajan') || lower.includes('cafe') || lower.includes('minum')) {
    return '/v3/3d-cat-1.png'
  }
  if (lower.includes('makan') || lower.includes('bahan') || lower.includes('kuliner') || lower.includes('roti')) {
    return '/v3/3d-cat-0.png'
  }
  if (lower.includes('listrik') || lower.includes('wifi') || lower.includes('tagihan') || lower.includes('internet') || lower.includes('air') || lower.includes('pulsa')) {
    return '/v3/ri1.png'
  }
  if (lower.includes('transport') || lower.includes('bensin') || lower.includes('ojek') || lower.includes('parkir') || lower.includes('tol')) {
    return '/v3/3d-transfer.png'
  }
  if (lower.includes('belanja') || lower.includes('utang') || lower.includes('cicilan') || lower.includes('hiburan')) {
    return '/v3/3d-rose-wallet.png'
  }
  if (lower.includes('invest') || lower.includes('saham') || lower.includes('reksa')) {
    return '/v3/3d-trend-top.png'
  }
  return '/v3/3d-tx-tx-wallet.png'
}

function pickTx3DIcon(tx: Transaction, catName: string): string {
  if (tx.tipe === 'masuk') return '/v3/3d-tx-tx-wallet.png'
  if (tx.tipe === 'transfer') return '/v3/3d-transfer.png'
  return pickCategory3DIcon(`${tx.judul} ${catName}`)
}

export const ReportsPage: React.FC = () => {
  const {
    profile,
    wallets,
    transactions,
    categories,
    reportRange,
    setReportRange,
  } = useCashly()

  const [activeRange, setActiveRange] = useState<ReportRangeOption>(reportRange)
  const [viewTab, setViewTab] = useState<ReportViewTab>('grafik')
  const [typeFilter, setTypeFilter] = useState<HistoryTypeFilter>('semua')
  const [selectedCategory, setSelectedCategory] = useState<string>('semua')
  const [searchQuery, setSearchQuery] = useState('')
  const [detailTx, setDetailTx] = useState<Transaction | null>(null)

  useEffect(() => {
    setActiveRange(reportRange)
  }, [reportRange])

  const rangeInfo = useMemo(() => {
    const todayISO = getTodayISO()
    if (activeRange === 'mingguan') {
      const endDate = new Date(`${todayISO}T00:00:00`)
      const startDate = new Date(endDate)
      startDate.setDate(endDate.getDate() - 6)
      return {
        startISO: formatLocalISO(startDate),
        endISO: todayISO,
        label: '7 hari terakhir',
        summaryTitle: 'Selisih Bersih 7 Hari',
        chartTitle: 'Arus kas 7 hari terakhir',
        chartSub: 'Perbandingan pemasukan dan pengeluaran harian',
        expenseTitle: 'Kategori Terbesar',
        emptyText: 'Belum ada transaksi dalam 7 hari terakhir.',
      }
    }
    if (activeRange === 'tahunan') {
      const year = todayISO.slice(0, 4)
      return {
        startISO: `${year}-01-01`,
        endISO: `${year}-12-31`,
        label: `Tahun ${year}`,
        summaryTitle: `Selisih Bersih ${year}`,
        chartTitle: `Arus kas bulanan ${year}`,
        chartSub: `Perbandingan pemasukan dan pengeluaran sepanjang ${year}`,
        expenseTitle: 'Kategori Terbesar',
        emptyText: `Belum ada transaksi di tahun ${year}.`,
      }
    }
    const period = getPeriodProgress(profile.awal_periode)
    return {
      startISO: period.startISO,
      endISO: period.endISO,
      label: period.label,
      summaryTitle: 'Selisih Bersih',
      chartTitle: 'Arus kas harian',
      chartSub: `Perbandingan harian ${period.label}`,
      expenseTitle: 'Kategori Terbesar',
      emptyText: `Belum ada transaksi di periode ${period.label}.`,
    }
  }, [activeRange, profile.awal_periode])

  const report = useMemo(() => {
    const scopedTx = transactions
      .filter((t) => isDateInPeriod(t.tanggal, rangeInfo.startISO, rangeInfo.endISO))
      .sort((a, b) => {
        const d = b.tanggal.localeCompare(a.tanggal)
        if (d !== 0) return d
        return (b.created_at || '').localeCompare(a.created_at || '')
      })

    const totalIn = scopedTx.filter((t) => t.tipe === 'masuk').reduce((s, t) => s + t.nominal, 0)
    const totalOut = scopedTx.filter((t) => t.tipe === 'keluar').reduce((s, t) => s + t.nominal, 0)
    const diff = totalIn - totalOut
    const savingRatio = totalIn > 0 ? Math.max(0, Math.round((diff / totalIn) * 100)) : 0

    const catMap = new Map<string, { value: number; count: number }>()
    for (const tx of scopedTx) {
      if (tx.tipe !== 'keluar') continue
      const name = categories.find((c) => c.id === tx.category_id)?.nama || 'Lainnya'
      const cur = catMap.get(name) || { value: 0, count: 0 }
      cur.value += tx.nominal
      cur.count += 1
      catMap.set(name, cur)
    }
    const categoryData = Array.from(catMap.entries())
      .map(([name, info]) => ({ name, value: info.value, count: info.count }))
      .sort((a, b) => b.value - a.value)

    const hasCashflowTx = scopedTx.some((t) => t.tipe !== 'transfer')
    let seriesData: Array<{ key: string; label: string; masuk: number; keluar: number }> = []

    if (hasCashflowTx) {
      if (activeRange === 'tahunan') {
        const year = rangeInfo.startISO.slice(0, 4)
        const monthTotals = Array.from({ length: 12 }, (_, idx) => ({
          key: `${year}-${String(idx + 1).padStart(2, '0')}`,
          label: MONTH_SHORT[idx],
          masuk: 0,
          keluar: 0,
        }))
        for (const tx of scopedTx) {
          if (tx.tipe === 'transfer') continue
          const monthIdx = Math.max(0, Math.min(11, Number(tx.tanggal.slice(5, 7)) - 1))
          if (tx.tipe === 'masuk') monthTotals[monthIdx].masuk += tx.nominal
          else monthTotals[monthIdx].keluar += tx.nominal
        }

        const hasFirstHalf = monthTotals.slice(0, 6).some((m) => m.masuk > 0 || m.keluar > 0)
        const hasSecondHalf = monthTotals.slice(6, 12).some((m) => m.masuk > 0 || m.keluar > 0)
        if (hasFirstHalf && !hasSecondHalf) {
          seriesData = monthTotals.slice(0, 6)
        } else if (!hasFirstHalf && hasSecondHalf) {
          seriesData = monthTotals.slice(6, 12)
        } else {
          seriesData = monthTotals
        }
      } else if (activeRange === 'mingguan') {
        const dayMap = new Map<string, { key: string; label: string; masuk: number; keluar: number }>()
        const start = new Date(`${rangeInfo.startISO}T00:00:00`)
        for (let i = 0; i < 7; i++) {
          const d = new Date(start)
          d.setDate(start.getDate() + i)
          const iso = formatLocalISO(d)
          dayMap.set(iso, {
            key: iso,
            label: `${iso.slice(8, 10)}/${iso.slice(5, 7)}`,
            masuk: 0,
            keluar: 0,
          })
        }
        for (const tx of scopedTx) {
          if (tx.tipe === 'transfer') continue
          const cur = dayMap.get(tx.tanggal)
          if (!cur) continue
          if (tx.tipe === 'masuk') cur.masuk += tx.nominal
          else cur.keluar += tx.nominal
        }
        seriesData = Array.from(dayMap.values())
      } else {
        const crossMonth = rangeInfo.startISO.slice(0, 7) !== rangeInfo.endISO.slice(0, 7)
        const dayMap = new Map<string, { key: string; label: string; masuk: number; keluar: number }>()
        for (const tx of scopedTx) {
          if (tx.tipe === 'transfer') continue
          const label = crossMonth
            ? `${tx.tanggal.slice(8, 10)}/${tx.tanggal.slice(5, 7)}`
            : tx.tanggal.slice(8, 10)
          const cur = dayMap.get(tx.tanggal) || { key: tx.tanggal, label, masuk: 0, keluar: 0 }
          if (tx.tipe === 'masuk') cur.masuk += tx.nominal
          else cur.keluar += tx.nominal
          dayMap.set(tx.tanggal, cur)
        }
        seriesData = Array.from(dayMap.values()).sort((a, b) => a.key.localeCompare(b.key))
      }
    }

    return { scopedTx, totalIn, totalOut, diff, savingRatio, categoryData, seriesData }
  }, [transactions, categories, rangeInfo.startISO, rangeInfo.endISO, activeRange])

  // Categories available for the active type filter (Pengeluaran or Pemasukan)
  const availableCategories = useMemo(() => {
    if (typeFilter !== 'keluar' && typeFilter !== 'masuk') return []
    const counts = new Map<string, number>()
    for (const tx of report.scopedTx) {
      if (tx.tipe !== typeFilter) continue
      const name = categories.find((c) => c.id === tx.category_id)?.nama || 'Lainnya'
      counts.set(name, (counts.get(name) || 0) + 1)
    }
    return Array.from(counts.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count)
  }, [report.scopedTx, typeFilter, categories])

  // Filtered transaction history inside Laporan
  const filteredHistory = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return report.scopedTx.filter((tx) => {
      if (typeFilter !== 'semua' && tx.tipe !== typeFilter) return false
      const catName = categories.find((c) => c.id === tx.category_id)?.nama || 'Lainnya'
      if (selectedCategory !== 'semua' && catName !== selectedCategory) return false
      if (!q) return true
      const walletName = wallets.find((w) => w.id === tx.wallet_id)?.nama || ''
      const targetWalletName = tx.wallet_tujuan_id
        ? wallets.find((w) => w.id === tx.wallet_tujuan_id)?.nama || ''
        : ''
      return (
        tx.judul.toLowerCase().includes(q) ||
        catName.toLowerCase().includes(q) ||
        walletName.toLowerCase().includes(q) ||
        targetWalletName.toLowerCase().includes(q) ||
        (tx.catatan || '').toLowerCase().includes(q)
      )
    })
  }, [report.scopedTx, typeFilter, selectedCategory, searchQuery, categories, wallets])

  // Group transactions by date when viewing "Semua" (matching FigCraft 19)
  const groupedHistory = useMemo(() => {
    const groups = new Map<string, { date: string; net: number; items: Transaction[] }>()
    for (const tx of filteredHistory) {
      const cur = groups.get(tx.tanggal) || { date: tx.tanggal, net: 0, items: [] }
      cur.items.push(tx)
      if (tx.tipe === 'masuk') cur.net += tx.nominal
      else if (tx.tipe === 'keluar') cur.net -= tx.nominal
      groups.set(tx.tanggal, cur)
    }
    return Array.from(groups.values())
  }, [filteredHistory])

  const filteredSummaryTotal = useMemo(() => {
    if (typeFilter === 'keluar') {
      return -filteredHistory.reduce((s, t) => s + t.nominal, 0)
    }
    if (typeFilter === 'masuk') {
      return filteredHistory.reduce((s, t) => s + t.nominal, 0)
    }
    if (typeFilter === 'transfer') {
      return filteredHistory.reduce((s, t) => s + t.nominal, 0)
    }
    return filteredHistory.reduce(
      (s, t) => (t.tipe === 'masuk' ? s + t.nominal : t.tipe === 'keluar' ? s - t.nominal : s),
      0
    )
  }, [filteredHistory, typeFilter])

  const handleRangeChange = (next: ReportRangeOption) => {
    setActiveRange(next)
    setReportRange(next)
    setSelectedCategory('semua')
  }

  const handleSelectTypeFilter = (next: HistoryTypeFilter) => {
    setTypeFilter(next)
    setSelectedCategory('semua')
  }

  const jumpToCategoryDetail = (catName: string) => {
    setTypeFilter('keluar')
    setSelectedCategory(catName)
    setSearchQuery('')
    setViewTab('riwayat')
  }

  const jumpToTypeHistory = (nextType: HistoryTypeFilter) => {
    setTypeFilter(nextType)
    setSelectedCategory('semua')
    setViewTab('riwayat')
  }

  const barWidth = report.seriesData.length > 8 ? 8 : 14
  const showSubtotalStrip =
    typeFilter !== 'semua' || selectedCategory !== 'semua' || searchQuery.trim().length > 0

  const subtotalLabel =
    selectedCategory !== 'semua'
      ? selectedCategory
      : typeFilter === 'keluar'
        ? 'Total Pengeluaran'
        : typeFilter === 'masuk'
          ? 'Total Pemasukan'
          : typeFilter === 'transfer'
            ? 'Total Transfer'
            : 'Hasil Pencarian'

  const subtotalOrbSrc =
    typeFilter === 'masuk'
      ? '/v3/3d-pemasukan.png'
      : typeFilter === 'transfer'
        ? '/v3/3d-transfer.png'
        : '/v3/3d-pengeluaran.png'

  return (
    <div className="space-y-4 pb-6">
      {/* Header + Period Selector */}
      <div className="space-y-3">
        <div>
          <h1 className="font-heading text-[22px] font-bold text-white drop-shadow-[0_1px_6px_rgba(0,0,0,0.2)]">
            Laporan
          </h1>
          <p className="text-xs text-white/80 mt-0.5">Ringkasan arus kas {rangeInfo.label}</p>
        </div>
        <MotionSegmentedTabs
          options={[
            { value: 'mingguan', label: 'Minggu' },
            { value: 'bulanan', label: 'Bulan' },
            { value: 'tahunan', label: 'Tahun' },
          ]}
          value={activeRange}
          onChange={handleRangeChange}
        />
      </div>

      {/* Obsidian-Emerald Glass Hero Summary Card with 3D Liquid Glass Orbs (FigCraft 18/19/20) */}
      <section className="v3-hero-emerald rounded-[22px] p-4 text-white space-y-3">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => jumpToTypeHistory('masuk')}
            className="flex items-center gap-2.5 text-left min-w-0 group"
          >
            <img
              src="/v3/3d-pemasukan.png"
              alt=""
              draggable={false}
              className="w-8 h-8 object-contain shrink-0 select-none"
            />
            <div className="min-w-0">
              <div className="text-[10.5px] text-[#9CD4C4] group-hover:text-white transition-colors">
                Total Pemasukan
              </div>
              <div className="font-num text-[16.5px] sm:text-lg font-bold leading-snug truncate">
                {formatRupiah(report.totalIn)}
              </div>
            </div>
          </button>
          <div className="text-right shrink-0">
            <div className="text-[10.5px] text-[#9CD4C4]">Rasio Tabungan</div>
            <div className="font-num text-[17px] sm:text-lg font-bold text-[#6EE7B7] leading-snug">
              {report.savingRatio}%
            </div>
          </div>
        </div>

        <div className="h-px bg-white/15" />

        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => jumpToTypeHistory('keluar')}
            className="flex items-center gap-2.5 text-left min-w-0 group"
          >
            <img
              src="/v3/3d-pengeluaran.png"
              alt=""
              draggable={false}
              className="w-8 h-8 object-contain shrink-0 select-none"
            />
            <div className="min-w-0">
              <div className="text-[10.5px] text-[#9CD4C4] group-hover:text-white transition-colors">
                Total Pengeluaran
              </div>
              <div className="font-num text-[16.5px] sm:text-lg font-bold leading-snug truncate">
                {formatRupiah(report.totalOut)}
              </div>
            </div>
          </button>
          <div className="text-right shrink-0">
            <div className="text-[10.5px] text-[#9CD4C4]">{rangeInfo.summaryTitle}</div>
            <div className="font-num text-[15px] font-bold leading-snug">
              {formatRupiah(report.diff, false, true)}
            </div>
          </div>
        </div>
      </section>

      {/* Frosted Glass Mode Switcher: Ringkasan Grafik | Riwayat Transaksi (FigCraft 18/19/20) */}
      <div
        role="tablist"
        aria-label="Tampilan laporan"
        className="relative grid grid-cols-2 p-1 rounded-[14px] bg-white/85 backdrop-blur-md border border-[#E2F2EB] shadow-[0_4px_14px_rgba(3,71,56,0.06)]"
      >
        {(
          [
            { id: 'grafik', label: 'Ringkasan Grafik' },
            { id: 'riwayat', label: `Riwayat Transaksi (${report.scopedTx.length})` },
          ] as const
        ).map((tab) => {
          const active = viewTab === tab.id
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setViewTab(tab.id)}
              className={`relative z-10 py-2 px-2.5 rounded-[10px] text-[12px] transition-colors ${
                active ? 'text-[#0F1B24] font-bold' : 'text-[#64748B] font-medium hover:text-[#0F1B24]'
              }`}
            >
              {active && (
                <motion.span
                  layoutId="laporan-mode-pill"
                  transition={TAB_SPRING}
                  className="absolute inset-0 -z-10 rounded-[10px] bg-white shadow-[0_2px_8px_rgba(3,71,56,0.1)]"
                />
              )}
              <span className="truncate block">{tab.label}</span>
            </button>
          )
        })}
      </div>

      {/* Mode Content */}
      <AnimatePresence mode="wait" initial={false}>
        {viewTab === 'grafik' ? (
          <motion.div
            key="tab-grafik"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={SMOOTH_EASE}
            className="space-y-4"
          >
            {/* Card 1: Glassmorphism Arus Kas Harian + 3D Bar Stat Orb */}
            <section className="v3-glass-card p-4 sm:p-5">
              <div className="flex items-center gap-3 mb-3">
                <V3Icon3D src="/v3/3d-bar-stat-orb.png" size={38} />
                <div className="min-w-0">
                  <h2 className="font-heading text-[15px] font-bold text-[#0F1B24] leading-tight">
                    {rangeInfo.chartTitle}
                  </h2>
                  <p className="text-[11.5px] text-[#64748B] mt-0.5 truncate">{rangeInfo.chartSub}</p>
                </div>
              </div>

              {report.seriesData.length > 0 && (
                <div className="flex items-center gap-4 mb-3.5 text-[11px] font-medium text-[#64748B]">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#055A4B]" aria-hidden="true" />
                    Pemasukan
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#5CC1A3]" aria-hidden="true" />
                    Pengeluaran
                  </span>
                </div>
              )}

              {report.seriesData.length === 0 ? (
                <div className="py-6 text-center space-y-2.5">
                  <p className="text-xs text-[#64748B]">{rangeInfo.emptyText}</p>
                  <Link
                    to="/ai"
                    className="inline-flex items-center min-h-[42px] px-4 rounded-xl bg-[#E1F7EF] text-[#045644] text-xs font-semibold"
                  >
                    Catat Transaksi Lewat Rupera AI
                  </Link>
                </div>
              ) : (
                <div className="h-48 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={report.seriesData}
                      barGap={4}
                      barCategoryGap="28%"
                      margin={{ top: 8, right: 6, left: -6, bottom: 0 }}
                    >
                      <CartesianGrid vertical={false} stroke="#EDF4F1" strokeDasharray="3 3" />
                      <XAxis
                        dataKey="label"
                        axisLine={false}
                        tickLine={false}
                        tickMargin={8}
                        tick={{ fontSize: 10.5, fill: '#64748B', fontWeight: 500 }}
                      />
                      <YAxis
                        axisLine={false}
                        tickLine={false}
                        tickCount={4}
                        tickFormatter={formatAxisRupiah}
                        tick={{ fontSize: 10, fill: '#94A3B8' }}
                        width={40}
                      />
                      <Tooltip
                        cursor={{ fill: 'rgba(225, 247, 239, 0.55)', radius: 8 }}
                        formatter={(value: number) => formatRupiah(value)}
                        contentStyle={{
                          borderRadius: 14,
                          borderColor: '#DCEEE6',
                          boxShadow: '0 8px 24px rgba(15,23,42,0.08)',
                          fontSize: 12,
                          padding: '8px 12px',
                        }}
                      />
                      <Bar
                        dataKey="masuk"
                        name="Pemasukan"
                        fill="#055A4B"
                        radius={[6, 6, 0, 0]}
                        barSize={barWidth}
                        maxBarSize={16}
                      />
                      <Bar
                        dataKey="keluar"
                        name="Pengeluaran"
                        fill="#5CC1A3"
                        radius={[6, 6, 0, 0]}
                        barSize={barWidth}
                        maxBarSize={16}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </section>

            {/* Card 2: Glassmorphism Kategori Terbesar + 3D Pie + Clickable 3D Category Rows */}
            <section className="v3-glass-card p-4 sm:p-5">
              <div className="flex items-center justify-between gap-2 mb-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <V3Icon3D src="/v3/3d-pie.png" size={32} />
                  <h2 className="font-heading text-[14.5px] font-bold text-[#0F1B24] truncate">
                    {rangeInfo.expenseTitle}
                  </h2>
                </div>
                {report.categoryData.length > 0 && (
                  <span className="text-[11px] font-semibold text-[#057A5C] shrink-0">
                    Ketuk untuk detail
                  </span>
                )}
              </div>

              {report.categoryData.length === 0 ? (
                <p className="text-xs text-[#64748B] text-center py-6">
                  Belum ada pengeluaran tercatat di {rangeInfo.label}.
                </p>
              ) : (
                <>
                  <div className="h-48 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={report.categoryData}
                          dataKey="value"
                          nameKey="name"
                          innerRadius={52}
                          outerRadius={80}
                          paddingAngle={2}
                          onClick={(entry) => {
                            if (entry?.name) jumpToCategoryDetail(String(entry.name))
                          }}
                          className="cursor-pointer"
                        >
                          {report.categoryData.map((entry, idx) => (
                            <Cell key={entry.name} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                          ))}
                        </Pie>
                        <Tooltip
                          formatter={(value: number) => formatRupiah(value)}
                          contentStyle={{
                            borderRadius: 14,
                            borderColor: '#DCEEE6',
                            boxShadow: '0 8px 24px rgba(15,23,42,0.08)',
                            fontSize: 12,
                          }}
                        />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>

                  <div className="divide-y divide-[#EDF4F1] mt-2">
                    {report.categoryData.map((item) => {
                      const pct = report.totalOut > 0 ? Math.round((item.value / report.totalOut) * 100) : 0
                      return (
                        <motion.button
                          key={item.name}
                          type="button"
                          whileTap={TAP_PRESS}
                          transition={CALM_SPRING}
                          onClick={() => jumpToCategoryDetail(item.name)}
                          className="w-full flex items-center justify-between gap-2.5 py-2.5 text-left hover:bg-[#F4FAF7]/80 rounded-xl px-1 -mx-1 transition-colors"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <V3Icon3D src={pickCategory3DIcon(item.name)} size={34} />
                            <div className="min-w-0">
                              <div className="font-heading text-[12.5px] font-semibold text-[#0F1B24] truncate">
                                {item.name}
                              </div>
                              <div className="text-[10.5px] text-[#94A3B8]">
                                {item.count} transaksi
                              </div>
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <span className="font-num text-[12px] font-semibold text-[#0F1B24]">
                              {formatRupiah(item.value)}{' '}
                              <span className="text-[#64748B] font-normal">({pct}%)</span>
                            </span>
                            <ChevronRight className="w-3.5 h-3.5 text-[#94A3B8]" aria-hidden="true" />
                          </div>
                        </motion.button>
                      )
                    })}
                  </div>
                </>
              )}
            </section>
          </motion.div>
        ) : (
          <motion.section
            key="tab-riwayat"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={SMOOTH_EASE}
            aria-label="Riwayat transaksi periode laporan"
            className="v3-glass-card p-4 space-y-3"
          >
            {/* Search Input — exact full width aligned with pills, subtotal, and rows */}
            <div className="relative">
              <Search
                className="w-4 h-4 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari transaksi, kategori, atau dompet..."
                className="w-full h-[38px] pl-9 pr-8 rounded-[12px] bg-[#F4FAF7] border border-[#DCEEE6] text-[12px] text-[#0F1B24] placeholder:text-[#94A3B8] focus:bg-white focus:border-[#057A5C] transition-colors"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Hapus pencarian"
                  className="w-6 h-6 rounded-full hover:bg-[#E2EFEA] flex items-center justify-center text-[#64748B] absolute right-2 top-1/2 -translate-y-1/2"
                >
                  <X className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              )}
            </div>

            {/* 4 Precision-Aligned Type Filter Pills (exact left & right alignment) */}
            <div className="grid grid-cols-4 gap-1.5">
              {(
                [
                  { id: 'semua', label: 'Semua' },
                  { id: 'keluar', label: 'Pengeluaran' },
                  { id: 'masuk', label: 'Pemasukan' },
                  { id: 'transfer', label: 'Transfer' },
                ] as const
              ).map((pill) => {
                const active = typeFilter === pill.id
                return (
                  <button
                    key={pill.id}
                    type="button"
                    onClick={() => handleSelectTypeFilter(pill.id)}
                    className={`h-[30px] px-1.5 rounded-full text-[11px] border transition-colors truncate ${
                      active
                        ? 'bg-[#044D3F] text-white border-[#044D3F] font-semibold'
                        : 'bg-[#EFF7F4] text-[#475569] border-[#DCEEE6] font-medium hover:bg-[#E2F2EB]'
                    }`}
                  >
                    {pill.label}
                  </button>
                )
              })}
            </div>

            {/* Category Filter Chips (when Pengeluaran or Pemasukan is active) */}
            {availableCategories.length > 0 && (
              <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 no-scrollbar">
                <button
                  type="button"
                  onClick={() => setSelectedCategory('semua')}
                  className={`shrink-0 h-[28px] px-2.5 rounded-[9px] text-[10.5px] border transition-colors ${
                    selectedCategory === 'semua'
                      ? 'bg-[#E1F7EF] text-[#045644] border-[#A7E2CE] font-semibold'
                      : 'bg-[#F6FBF9] text-[#64748B] border-[#DCEEE6] font-medium hover:bg-[#EDF7F3]'
                  }`}
                >
                  Semua ({report.scopedTx.filter((t) => t.tipe === typeFilter).length})
                </button>
                {availableCategories.map((cat) => {
                  const active = selectedCategory === cat.name
                  return (
                    <button
                      key={cat.name}
                      type="button"
                      onClick={() => setSelectedCategory(active ? 'semua' : cat.name)}
                      className={`shrink-0 h-[28px] px-2.5 rounded-[9px] text-[10.5px] border transition-colors ${
                        active
                          ? 'bg-[#E1F7EF] text-[#045644] border-[#A7E2CE] font-semibold'
                          : 'bg-[#F6FBF9] text-[#64748B] border-[#DCEEE6] font-medium hover:bg-[#EDF7F3]'
                      }`}
                    >
                      {cat.name}
                    </button>
                  )
                })}
              </div>
            )}

            {/* Precision Symmetric Subtotal Strip (FigCraft 20) */}
            {showSubtotalStrip && (
              <div className="w-full px-3 py-2.5 rounded-[13px] bg-[#F4FBF8] border border-[#D4EBE2] flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <img
                    src={subtotalOrbSrc}
                    alt=""
                    draggable={false}
                    className="w-6 h-6 object-contain shrink-0 select-none"
                  />
                  <span className="text-[11px] font-medium text-[#334155] truncate">
                    {subtotalLabel} · {filteredHistory.length} transaksi
                  </span>
                </div>
                <span
                  className={`font-num text-[12.5px] font-bold shrink-0 ${
                    typeFilter === 'keluar' || filteredSummaryTotal < 0
                      ? 'text-[#DC2626]'
                      : typeFilter === 'masuk' || filteredSummaryTotal > 0
                        ? 'text-[#057A5C]'
                        : 'text-[#0F1B24]'
                  }`}
                >
                  {typeFilter === 'transfer'
                    ? formatRupiah(filteredSummaryTotal)
                    : formatRupiah(filteredSummaryTotal, false, true)}
                </span>
              </div>
            )}

            {/* Transaction Rows */}
            {filteredHistory.length === 0 ? (
              <div className="py-8 text-center space-y-2">
                <p className="text-xs text-[#64748B]">
                  Tidak ada transaksi yang cocok di {rangeInfo.label}.
                </p>
                {(typeFilter !== 'semua' || selectedCategory !== 'semua' || searchQuery) && (
                  <button
                    type="button"
                    onClick={() => {
                      setTypeFilter('semua')
                      setSelectedCategory('semua')
                      setSearchQuery('')
                    }}
                    className="text-xs font-semibold text-[#057A5C] hover:underline"
                  >
                    Reset filter
                  </button>
                )}
              </div>
            ) : typeFilter === 'semua' && selectedCategory === 'semua' && !searchQuery.trim() ? (
              /* Grouped by Date with Daily Net Subtotal (FigCraft 19) */
              <div className="space-y-3.5 pt-0.5">
                {groupedHistory.map((grp) => (
                  <div key={grp.date} className="space-y-1">
                    <div className="flex items-center justify-between text-[10.5px] pb-1">
                      <span className="font-bold uppercase tracking-wide text-[#94A3B8]">
                        {formatDateHeading(grp.date)}
                      </span>
                      {grp.net !== 0 && (
                        <span
                          className={`font-num font-semibold ${
                            grp.net > 0 ? 'text-[#057A5C]' : 'text-[#64748B]'
                          }`}
                        >
                          {formatRupiah(grp.net, false, true)}
                        </span>
                      )}
                    </div>

                    <div className="divide-y divide-[#EDF4F1]">
                      {grp.items.map((tx) => {
                        const catName =
                          categories.find((c) => c.id === tx.category_id)?.nama ||
                          (tx.tipe === 'transfer' ? 'Transfer' : 'Umum')
                        const walletName = wallets.find((w) => w.id === tx.wallet_id)?.nama || 'Dompet'
                        const targetWalletName = tx.wallet_tujuan_id
                          ? wallets.find((w) => w.id === tx.wallet_tujuan_id)?.nama
                          : null
                        const metaText =
                          tx.tipe === 'transfer' && targetWalletName
                            ? `${walletName} → ${targetWalletName}`
                            : `${catName} · ${walletName}`
                        const isIn = tx.tipe === 'masuk'
                        const isOut = tx.tipe === 'keluar'

                        return (
                          <motion.button
                            key={tx.id}
                            type="button"
                            whileTap={{ scale: 0.985 }}
                            transition={CALM_SPRING}
                            onClick={() => setDetailTx(tx)}
                            className="w-full py-2.5 flex items-center gap-3 text-left hover:bg-[#F4FAF7]/80 rounded-xl px-1 -mx-1 transition-colors"
                          >
                            <V3Icon3D src={pickTx3DIcon(tx, catName)} size={38} />
                            <div className="flex-1 min-w-0">
                              <div className="font-heading text-[13px] font-semibold text-[#0F1B24] truncate">
                                {tx.judul}
                              </div>
                              <div className="text-[11px] text-[#64748B] truncate mt-0.5">
                                {metaText}
                              </div>
                            </div>
                            <div
                              className={`font-num text-[13px] font-bold shrink-0 ${
                                isIn ? 'text-[#057A5C]' : isOut ? 'text-[#DC2626]' : 'text-[#0F1B24]'
                              }`}
                            >
                              {isIn ? '+' : isOut ? '-' : ''}
                              {formatRupiah(tx.nominal)}
                            </div>
                          </motion.button>
                        )
                      })}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              /* Clean Filtered List with Date inside Metadata (FigCraft 20) */
              <div className="divide-y divide-[#EDF4F1]">
                {filteredHistory.map((tx) => {
                  const catName =
                    categories.find((c) => c.id === tx.category_id)?.nama ||
                    (tx.tipe === 'transfer' ? 'Transfer' : 'Umum')
                  const walletName = wallets.find((w) => w.id === tx.wallet_id)?.nama || 'Dompet'
                  const targetWalletName = tx.wallet_tujuan_id
                    ? wallets.find((w) => w.id === tx.wallet_tujuan_id)?.nama
                    : null
                  const metaText =
                    tx.tipe === 'transfer' && targetWalletName
                      ? `${walletName} → ${targetWalletName} · ${formatDateShortLabel(tx.tanggal)}`
                      : `${catName} · ${walletName} · ${formatDateShortLabel(tx.tanggal)}`
                  const isIn = tx.tipe === 'masuk'
                  const isOut = tx.tipe === 'keluar'

                  return (
                    <motion.button
                      key={tx.id}
                      type="button"
                      whileTap={{ scale: 0.985 }}
                      transition={CALM_SPRING}
                      onClick={() => setDetailTx(tx)}
                      className="w-full py-2.5 flex items-center gap-3 text-left hover:bg-[#F4FAF7]/80 rounded-xl px-1 -mx-1 transition-colors"
                    >
                      <V3Icon3D src={pickTx3DIcon(tx, catName)} size={38} />
                      <div className="flex-1 min-w-0">
                        <div className="font-heading text-[13px] font-semibold text-[#0F1B24] truncate">
                          {tx.judul}
                        </div>
                        <div className="text-[11px] text-[#64748B] truncate mt-0.5">
                          {metaText}
                        </div>
                      </div>
                      <div
                        className={`font-num text-[13px] font-bold shrink-0 ${
                          isIn ? 'text-[#057A5C]' : isOut ? 'text-[#DC2626]' : 'text-[#0F1B24]'
                        }`}
                      >
                        {isIn ? '+' : isOut ? '-' : ''}
                        {formatRupiah(tx.nominal)}
                      </div>
                    </motion.button>
                  )
                })}
              </div>
            )}
          </motion.section>
        )}
      </AnimatePresence>

      {/* Detail Modal (Opsi B Solid Frost Pearl #F9FDFA) */}
      <TransactionDetailModal
        tx={detailTx}
        wallets={wallets}
        categories={categories}
        onClose={() => setDetailTx(null)}
      />
    </div>
  )
}
