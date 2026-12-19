import React, { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { AnimatePresence, motion } from 'motion/react'
import { ChevronDown, ChevronRight, MessageSquareText } from 'lucide-react'
import { useCashly } from '../context/CashlyContext'
import { LiquidGlassSaldoOrb } from '../components/LiquidGlassSaldoOrb'
import { MotionProgressBar, V3Icon3D } from '../components/MotionPrimitives'
import { ManualTxModal } from '../components/ManualTxModal'
import { ReceiptScanModal } from '../components/ReceiptScanModal'
import { Modal } from '../components/Modal'
import { SalaryAllocatorModal } from '../components/SalaryAllocatorModal'
import { TransactionDetailModal } from '../components/TransactionDetailModal'
import { Transaction, TransactionType, WalletType } from '../types'
import {
  formatCompactRupiah,
  formatDateHeading,
  formatDateShortLabel,
  formatMonthYearUpper,
  formatRupiah,
  getCurrentPeriodYM,
  getPeriodProgress,
  getTodayISO,
  isDateInPeriod,
} from '../lib/format'
import { computeTotalLiquidBalance } from '../lib/balance'
import {
  CALM_SPRING,
  QUICK_ACTION_CONTAINER,
  QUICK_ACTION_ITEM,
  SMOOTH_EASE,
  STAGGER_CONTAINER,
  STAGGER_ITEM,
  TAP_ICON,
  TAP_PRESS,
} from '../lib/motion'

const WALLET_TYPE_LABELS: Record<WalletType, string> = {
  bank: 'Bank',
  ewallet: 'E-Wallet',
  tunai: 'Kas fisik',
  kartu_kredit: 'Kartu Kredit',
}

const MORE_FEATURES = [
  { label: 'Anggaran', path: '/budget', icon: '/v3/3d-pie.png' },
  { label: 'Goals', path: '/goals', icon: '/v3/3d-target.png' },
  { label: 'Aset', path: '/aset', icon: '/v3/abi.png' },
  { label: 'Investasi', path: '/investasi', icon: '/v3/3d-trend-top.png' },
  { label: 'Utang', path: '/utang', icon: '/v3/3d-rose-wallet.png' },
  { label: 'Arus Kas', path: '/transaksi', icon: '/v3/3d-transfer.png' },
  { label: 'Automasi', path: '/automasi', icon: '/v3/ri1.png' },
  { label: 'Rupera AI', path: '/ai', icon: '/v3/3d-rupera-ai-mascot.png' },
]

function pickTx3DIcon(tx: Transaction, catName: string): string {
  if (tx.tipe === 'transfer' || tx.tipe === 'masuk') return '/v3/3d-tx-tx-wallet.png'
  const lower = `${tx.judul} ${catName}`.toLowerCase()
  if (lower.includes('kopi') || lower.includes('minum') || lower.includes('jajan') || lower.includes('cafe')) {
    return '/v3/3d-cat-1.png'
  }
  if (lower.includes('makan') || lower.includes('roti') || lower.includes('bahan') || lower.includes('kuliner')) {
    return '/v3/3d-cat-0.png'
  }
  if (lower.includes('listrik') || lower.includes('wifi') || lower.includes('tagihan') || lower.includes('internet')) {
    return '/v3/ri1.png'
  }
  return '/v3/3d-tx-tx-wallet.png'
}

export const DashboardPage: React.FC = () => {
  const navigate = useNavigate()
  const {
    profile,
    wallets,
    walletBalances,
    categories,
    budgets,
    goals,
    transactions,
    privacyMode,
    togglePrivacyMode,
    pendingSalaryOffer,
    dismissSalaryOffer,
  } = useCashly()

  const todayISO = getTodayISO()
  const currentYM = getCurrentPeriodYM()
  const { remainingDays, startISO, endISO } = getPeriodProgress(profile.awal_periode)

  const [selectedDay, setSelectedDay] = useState<string | null>(null)
  const [calendarOpen, setCalendarOpen] = useState(false)
  const [selectedWalletId, setSelectedWalletId] = useState<string>('all')
  const [walletMenuOpen, setWalletMenuOpen] = useState(false)
  const [manualOpen, setManualOpen] = useState(false)
  const [manualType, setManualType] = useState<TransactionType>('keluar')
  const [receiptOpen, setReceiptOpen] = useState(false)
  const [moreOpen, setMoreOpen] = useState(false)
  const [detailTx, setDetailTx] = useState<Transaction | null>(null)
  const [salaryModalOpen, setSalaryModalOpen] = useState(false)
  const [salaryModalAmount, setSalaryModalAmount] = useState(0)
  const [salaryNotice, setSalaryNotice] = useState('')
  const walletMenuContainerRef = useRef<HTMLDivElement>(null)

  const selectedWallet = useMemo(
    () => (selectedWalletId === 'all' ? null : wallets.find((w) => w.id === selectedWalletId) || null),
    [selectedWalletId, wallets]
  )

  useEffect(() => {
    if (selectedWalletId !== 'all' && !wallets.some((w) => w.id === selectedWalletId)) {
      setSelectedWalletId('all')
    }
  }, [selectedWalletId, wallets])

  useEffect(() => {
    if (!walletMenuOpen) return
    const onPointerDown = (e: PointerEvent) => {
      if (
        walletMenuContainerRef.current &&
        !walletMenuContainerRef.current.contains(e.target as Node)
      ) {
        setWalletMenuOpen(false)
      }
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setWalletMenuOpen(false)
    }
    document.addEventListener('pointerdown', onPointerDown)
    window.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [walletMenuOpen])

  const openQuickTx = (type: TransactionType) => {
    setManualType(type)
    setManualOpen(true)
  }

  const monthStats = useMemo(() => {
    const monthTx = transactions.filter((t) => isDateInPeriod(t.tanggal, startISO, endISO))
    const totalOut = monthTx.filter((t) => t.tipe === 'keluar').reduce((s, t) => s + t.nominal, 0)
    const totalIn = monthTx.filter((t) => t.tipe === 'masuk').reduce((s, t) => s + t.nominal, 0)
    const totalBudget = budgets
      .filter((b) => b.periode === currentYM)
      .reduce((s, b) => s + b.batas, 0)
    const totalLiquidCash = computeTotalLiquidBalance(wallets, walletBalances)
    const hasBudget = totalBudget > 0
    const dailyBudgetRemaining = hasBudget
      ? Math.max(0, Math.round((totalBudget - totalOut) / remainingDays))
      : totalLiquidCash
    const budgetPct = hasBudget ? Math.min(100, Math.round((totalOut / totalBudget) * 100)) : 0

    return {
      totalOut,
      totalIn,
      totalBudget,
      totalLiquidCash,
      hasBudget,
      dailyBudgetRemaining,
      budgetPct,
    }
  }, [transactions, startISO, endISO, currentYM, budgets, wallets, walletBalances, remainingDays])

  const calendarData = useMemo(() => {
    const now = new Date()
    const year = now.getFullYear()
    const month = now.getMonth()
    const firstDay = new Date(year, month, 1)
    const startOffset = (firstDay.getDay() + 6) % 7
    const daysInMonth = new Date(year, month + 1, 0).getDate()

    const dailyNet: Record<string, number> = {}
    for (const tx of transactions) {
      if (!tx.tanggal.startsWith(currentYM) || tx.tipe === 'transfer') continue
      const delta = tx.tipe === 'masuk' ? tx.nominal : -tx.nominal
      dailyNet[tx.tanggal] = (dailyNet[tx.tanggal] || 0) + delta
    }

    const cells: Array<{ day: number | null; iso?: string; net?: number }> = []
    for (let i = 0; i < startOffset; i++) cells.push({ day: null })
    for (let d = 1; d <= daysInMonth; d++) {
      const iso = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`
      cells.push({ day: d, iso, net: dailyNet[iso] })
    }
    return {
      title: formatMonthYearUpper(year, month),
      cells,
    }
  }, [transactions, currentYM])

  const selectedDayTransactions = useMemo(
    () => (selectedDay ? transactions.filter((t) => t.tanggal === selectedDay) : []),
    [selectedDay, transactions]
  )

  const displayedBalance = selectedWallet
    ? walletBalances[selectedWallet.id] ?? Number(selectedWallet.saldo_awal) ?? 0
    : monthStats.totalLiquidCash
  const liquidWalletCount = wallets.filter((w) => w.tipe !== 'kartu_kredit').length
  const recentTx = transactions.slice(0, 3)
  const primaryGoal = goals[0] || null
  const primaryGoalPct =
    primaryGoal && primaryGoal.target > 0
      ? Math.min(100, Math.round((primaryGoal.terkumpul / primaryGoal.target) * 100))
      : 0

  const netRatioPct =
    monthStats.totalIn > 0
      ? Math.round(((monthStats.totalIn - monthStats.totalOut) / monthStats.totalIn) * 100)
      : 0

  const statusLine = selectedWallet
    ? displayedBalance < 0
      ? selectedWallet.tipe === 'kartu_kredit'
        ? 'Tagihan kartu kredit berjalan'
        : 'Saldo minus: melebihi saldo awal'
      : `${WALLET_TYPE_LABELS[selectedWallet.tipe]} · Saldo aktif`
    : displayedBalance < 0
      ? 'Saldo minus: periksa catatan dompet'
      : netRatioPct > 0
        ? `Surplus ${netRatioPct}% periode ini`
        : monthStats.hasBudget
          ? `Jatah harian ${formatRupiah(monthStats.dailyBudgetRemaining)}`
          : `Pengeluaran ${formatRupiah(monthStats.totalOut)}`

  const quickActions = [
    { label: 'Pemasukan', icon: '/v3/3d-pemasukan.png', onClick: () => openQuickTx('masuk') },
    { label: 'Pengeluaran', icon: '/v3/3d-pengeluaran.png', onClick: () => openQuickTx('keluar') },
    { label: 'Scan Struk', icon: '/v3/3d-scan-struk.png', onClick: () => setReceiptOpen(true) },
    { label: 'Transfer', icon: '/v3/3d-transfer.png', onClick: () => openQuickTx('transfer') },
    { label: 'Lainnya', icon: '/v3/3d-lainnya.png', onClick: () => setMoreOpen(true) },
  ]

  return (
    <div className="space-y-4 pb-6">
      {/* Greeting Row over Deep Emerald Cloud-Cleft Top */}
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="font-heading text-[22px] font-bold text-white tracking-tight leading-tight drop-shadow-[0_1px_8px_rgba(0,0,0,0.2)] truncate">
            Halo, {profile.nama}
          </h1>
          <p className="text-[12px] text-white/80 mt-0.5">Semoga harimu menyenangkan.</p>
        </div>

        <motion.button
          type="button"
          whileTap={TAP_PRESS}
          whileHover={{ scale: 1.03 }}
          transition={CALM_SPRING}
          onClick={() => navigate('/ai')}
          className="h-9 px-3.5 rounded-full bg-white/95 hover:bg-white text-[#044B3D] font-heading font-semibold text-xs flex items-center gap-1.5 shadow-[0_6px_16px_rgba(2,59,49,0.22)] shrink-0"
        >
          <MessageSquareText className="w-3.5 h-3.5 text-[#056350]" aria-hidden="true" />
          Rupera AI
        </motion.button>
      </div>

      {/* Optional Auto Salary Allocator Banner */}
      <AnimatePresence initial={false}>
        {pendingSalaryOffer && pendingSalaryOffer > 0 && (
          <motion.section
            key="salary-offer"
            initial={{ opacity: 0, y: -8, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.98 }}
            transition={CALM_SPRING}
            aria-label="Tawaran bagi gaji otomatis"
            className="v3-glass-card p-3.5 space-y-2.5"
          >
            <div>
              <div className="font-heading text-[13px] font-semibold text-cashly-ink">
                Gaji {formatRupiah(pendingSalaryOffer)} sudah tercatat
              </div>
              <p className="text-xs text-cashly-muted mt-0.5">
                Mau langsung bagi otomatis ke anggaran bulan ini sesuai proporsimu?
              </p>
            </div>
            <div className="flex items-center gap-2">
              <motion.button
                type="button"
                whileTap={TAP_PRESS}
                transition={CALM_SPRING}
                onClick={() => {
                  setSalaryModalAmount(pendingSalaryOffer)
                  setSalaryModalOpen(true)
                }}
                className="flex-1 min-h-[38px] px-3 rounded-xl v3-btn-emerald text-white text-xs font-semibold"
              >
                Bagi Gaji Sekarang
              </motion.button>
              <button
                type="button"
                onClick={dismissSalaryOffer}
                className="min-h-[38px] px-3.5 rounded-xl bg-[#F4FBF8] border border-[#DCECE6] text-xs font-semibold text-cashly-muted hover:text-cashly-ink"
              >
                Nanti
              </button>
            </div>
          </motion.section>
        )}
      </AnimatePresence>

      {salaryNotice && (
        <div
          role="status"
          className="rounded-2xl bg-emerald-50/95 border border-emerald-200 px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs font-semibold text-cashly-income"
        >
          <span>{salaryNotice}</span>
          <button
            type="button"
            onClick={() => setSalaryNotice('')}
            className="text-[11px] underline shrink-0"
          >
            Tutup
          </button>
        </div>
      )}

      {/* Living Animated 3D Liquid Glass Saldo Orb (Exact FigCraft 01) */}
      <LiquidGlassSaldoOrb
        displayedBalance={displayedBalance}
        privacyMode={privacyMode}
        onTogglePrivacy={togglePrivacyMode}
        wallets={wallets}
        walletBalances={walletBalances}
        selectedWallet={selectedWallet}
        selectedWalletId={selectedWalletId}
        onSelectWallet={setSelectedWalletId}
        walletMenuOpen={walletMenuOpen}
        setWalletMenuOpen={setWalletMenuOpen}
        walletMenuContainerRef={walletMenuContainerRef}
        totalLiquidCash={monthStats.totalLiquidCash}
        liquidWalletCount={liquidWalletCount}
        statusLine={statusLine}
        isNegative={displayedBalance < 0}
      />

      {/* 5 Exact 3D Liquid Glass Quick Action Buttons (Silky 460ms wave cascade, zero bounce jitter) */}
      <motion.section
        aria-label="Aksi cepat"
        variants={QUICK_ACTION_CONTAINER}
        initial="hidden"
        animate="show"
        className="grid grid-cols-5 gap-1 sm:gap-1.5 pt-1"
      >
        {quickActions.map((act) => (
          <motion.button
            key={act.label}
            type="button"
            variants={QUICK_ACTION_ITEM}
            whileHover={{ y: -2, transition: { duration: 0.18 } }}
            whileTap={{ scale: 0.91, transition: { duration: 0.14 } }}
            onClick={act.onClick}
            className="flex flex-col items-center gap-1.5 py-1 min-w-0 rounded-2xl focus:outline-none"
          >
            <img
              src={act.icon}
              alt=""
              draggable={false}
              className="w-[48px] h-[48px] min-[390px]:w-[52px] min-[390px]:h-[52px] object-contain drop-shadow-[0_6px_12px_rgba(3,71,56,0.16)] select-none"
            />
            <span className="text-[10px] min-[390px]:text-[11px] font-semibold text-[#063A31] leading-tight tracking-[-0.01em] whitespace-nowrap">
              {act.label}
            </span>
          </motion.button>
        ))}
      </motion.section>

      {/* Anggaran Bulan Ini Glass Widget Card */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ ...SMOOTH_EASE, delay: 0.14 }}
        whileTap={{ scale: 0.985, transition: { duration: 0.14 } }}
      >
        <Link
          to="/budget"
          className="v3-glass-card p-3.5 flex items-center gap-3.5 hover:bg-white transition-colors"
        >
          <V3Icon3D src="/v3/3d-pie.png" size={46} />
          <div className="flex-1 min-w-0">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-heading text-[14.5px] font-bold text-[#0F1B24] truncate">
                Anggaran Bulan Ini
              </h2>
              <span className="px-2.5 py-0.5 rounded-full bg-[#DFF7EC] text-[#047857] font-num text-[11.5px] font-bold shrink-0">
                {monthStats.hasBudget ? `${monthStats.budgetPct}%` : 'Atur'}
              </span>
            </div>
            <div className="text-[12px] text-[#64748B] font-num mt-0.5 truncate">
              {monthStats.hasBudget ? (
                <>
                  {formatRupiah(monthStats.totalOut)} / {formatRupiah(monthStats.totalBudget)}
                </>
              ) : (
                'Ketuk untuk atur batas anggaran 50/30/20'
              )}
            </div>
            <MotionProgressBar
              percent={monthStats.hasBudget ? monthStats.budgetPct : 0}
              className="h-[6px] mt-2"
              barClassName={
                monthStats.budgetPct >= 90
                  ? 'bg-gradient-to-r from-[#D97706] to-[#F59E0B]'
                  : 'bg-gradient-to-r from-[#059669] to-[#10B981]'
              }
            />
          </div>
          <ChevronRight className="w-4 h-4 text-[#64748B] shrink-0" aria-hidden="true" />
        </Link>
      </motion.div>

      {/* Transaksi Terbaru Section (Exact FigCraft 01 — Zero AI Badges!) */}
      <section aria-label="Transaksi terbaru" className="space-y-2.5">
        <div className="flex items-center justify-between px-0.5">
          <h2 className="font-heading text-[16px] font-bold text-[#0F1B24]">Transaksi Terbaru</h2>
          <Link
            to="/transaksi"
            className="text-[12.5px] font-semibold text-[#047857] hover:text-[#035444] inline-flex items-center gap-0.5"
          >
            Lihat Semua
            <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
          </Link>
        </div>

        <div className="v3-glass-card px-3.5 py-1.5 divide-y divide-[#EDF5F2]">
          {recentTx.length === 0 ? (
            <div className="py-6 text-center text-xs text-cashly-muted">
              Belum ada transaksi. Ketuk tombol <strong>+</strong> untuk mulai mencatat.
            </div>
          ) : (
            recentTx.map((tx) => {
              const cat = categories.find((c) => c.id === tx.category_id)
              const iconSrc = pickTx3DIcon(tx, cat?.nama || '')
              const isIn = tx.tipe === 'masuk'
              const isOut = tx.tipe === 'keluar'
              return (
                <motion.button
                  key={tx.id}
                  type="button"
                  whileTap={{ scale: 0.985 }}
                  transition={CALM_SPRING}
                  onClick={() => setDetailTx(tx)}
                  className="w-full py-2.5 flex items-center gap-3 text-left hover:bg-[#F4FBF8]/70 rounded-xl px-1 -mx-1 transition-colors"
                >
                  <V3Icon3D src={iconSrc} size={38} />
                  <div className="flex-1 min-w-0">
                    <div className="font-heading text-[13.5px] font-bold text-[#0F1B24] truncate">
                      {tx.judul}
                    </div>
                    <div className="text-[11.5px] text-[#64748B] truncate mt-0.5">
                      {formatDateShortLabel(tx.tanggal)} · {cat?.nama || (tx.tipe === 'transfer' ? 'Transfer' : 'Umum')}
                    </div>
                  </div>
                  <div
                    className={`font-num text-[13.5px] font-bold shrink-0 ${
                      isIn ? 'text-[#059669]' : isOut ? 'text-[#DC2626]' : 'text-[#0F1B24]'
                    }`}
                  >
                    {isIn ? '+' : isOut ? '-' : ''}
                    {formatRupiah(tx.nominal)}
                  </div>
                </motion.button>
              )
            })
          )}
        </div>
      </section>

      {/* Goals Utama Section (Exact FigCraft 01) */}
      <section aria-label="Goals utama" className="space-y-2.5">
        <div className="flex items-center justify-between px-0.5">
          <h2 className="font-heading text-[16px] font-bold text-[#0F1B24]">Goals Utama</h2>
          <Link
            to="/goals"
            className="text-[12.5px] font-semibold text-[#047857] hover:text-[#035444] inline-flex items-center gap-0.5"
          >
            Lihat Semua ({goals.length})
            <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
          </Link>
        </div>

        <motion.div whileTap={TAP_PRESS} transition={CALM_SPRING}>
          <Link
            to="/goals"
            className="v3-glass-card p-3.5 flex items-center gap-3.5 hover:bg-white transition-colors"
          >
            <V3Icon3D src="/v3/3d-target.png" size={44} />
            {primaryGoal ? (
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <div className="font-heading text-[14.5px] font-bold text-[#0F1B24] truncate">
                    {primaryGoal.nama}
                  </div>
                  <span className="px-2.5 py-0.5 rounded-full bg-[#DFF7EC] text-[#047857] font-num text-[11.5px] font-bold shrink-0">
                    {primaryGoalPct}%
                  </span>
                </div>
                <div className="text-[12px] text-[#64748B] font-num mt-0.5 truncate">
                  {formatRupiah(primaryGoal.terkumpul)} / {formatRupiah(primaryGoal.target)}
                </div>
                <MotionProgressBar percent={primaryGoalPct} className="h-[6px] mt-2" />
              </div>
            ) : (
              <div className="flex-1 min-w-0">
                <div className="font-heading text-[14px] font-bold text-[#0F1B24]">
                  Buat Target Tabungan Pertamamu
                </div>
                <div className="text-[12px] text-[#64748B] mt-0.5">
                  Pantau dana darurat atau impian jangka panjang di sini
                </div>
              </div>
            )}
            <ChevronRight className="w-4 h-4 text-[#64748B] shrink-0" aria-hidden="true" />
          </Link>
        </motion.div>
      </section>

      {/* Collapsible Kalender Arus Kas (Preserves full calendar feature cleanly) */}
      <section aria-label="Kalender arus kas" className="v3-glass-card p-4">
        <button
          type="button"
          onClick={() => setCalendarOpen((v) => !v)}
          aria-expanded={calendarOpen}
          className="w-full flex items-center justify-between gap-2 text-left"
        >
          <div>
            <h2 className="font-heading text-[14.5px] font-bold text-[#0F1B24]">
              Kalender Arus Kas
            </h2>
            <p className="text-[11.5px] text-[#64748B]">{calendarData.title}</p>
          </div>
          <span className="w-8 h-8 rounded-full bg-[#E6F7F1] text-[#056350] flex items-center justify-center">
            <ChevronDown
              className={`w-4 h-4 transition-transform duration-200 ${calendarOpen ? 'rotate-180' : ''}`}
              aria-hidden="true"
            />
          </span>
        </button>

        <AnimatePresence initial={false}>
          {calendarOpen && (
            <motion.div
              key="cal-body"
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={CALM_SPRING}
              style={{ overflow: 'hidden' }}
            >
              <div className="pt-3.5">
                <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-semibold text-cashly-muted mb-1.5">
                  {['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'].map((d) => (
                    <div key={d}>{d}</div>
                  ))}
                </div>
                <div className="grid grid-cols-7 gap-1">
                  {calendarData.cells.map((cell, idx) => {
                    if (cell.day === null) return <div key={`empty-${idx}`} />
                    const isToday = cell.iso === todayISO
                    const isSelected = cell.iso === selectedDay
                    const hasActivity = typeof cell.net === 'number' && cell.net !== 0
                    const isPos = (cell.net ?? 0) > 0
                    return (
                      <button
                        key={cell.iso}
                        type="button"
                        onClick={() =>
                          setSelectedDay((prev) => (prev === cell.iso ? null : cell.iso ?? null))
                        }
                        className={`min-h-[42px] rounded-xl p-1 flex flex-col justify-between text-left transition-colors border ${
                          isSelected
                            ? 'border-[#047857] bg-[#DFF7EC]'
                            : isToday
                              ? 'border-[#10B981] bg-[#ECFDF5]'
                              : hasActivity
                                ? isPos
                                  ? 'border-emerald-200 bg-emerald-50/70'
                                  : 'border-rose-100 bg-rose-50/70'
                                : 'border-transparent bg-[#F4FBF8]/70 hover:bg-[#E6F7F1]'
                        }`}
                      >
                        <span className="text-[10.5px] font-semibold text-cashly-ink leading-none">
                          {cell.day}
                        </span>
                        {hasActivity && (
                          <span
                            className={`font-num text-[9.5px] font-semibold leading-none truncate ${
                              isPos ? 'text-cashly-income' : 'text-cashly-expense'
                            }`}
                          >
                            {formatCompactRupiah(cell.net!)}
                          </span>
                        )}
                      </button>
                    )
                  })}
                </div>

                {selectedDay && (
                  <div className="mt-3.5 pt-3 border-t border-[#E6F2EE]">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-xs font-bold text-cashly-ink">
                        Catatan {formatDateHeading(selectedDay)}
                      </span>
                      <button
                        type="button"
                        onClick={() => setSelectedDay(null)}
                        className="text-xs text-[#047857] font-semibold hover:underline px-1.5 py-0.5"
                      >
                        Tutup
                      </button>
                    </div>
                    {selectedDayTransactions.length === 0 ? (
                      <p className="text-xs text-cashly-muted">Tidak ada transaksi di tanggal ini.</p>
                    ) : (
                      <div className="divide-y divide-[#EDF5F2]">
                        {selectedDayTransactions.map((tx) => (
                          <button
                            key={tx.id}
                            type="button"
                            onClick={() => setDetailTx(tx)}
                            className="w-full flex items-center justify-between gap-2 py-2 text-xs text-left hover:bg-[#F4FBF8] rounded-lg px-1"
                          >
                            <span className="font-semibold text-cashly-ink truncate">{tx.judul}</span>
                            <span
                              className={`font-num font-semibold shrink-0 ${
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
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </section>

      {/* Menu Lainnya Bottom Sheet Modal (Opsi B — Solid Frost Pearl, zero '+' CTA) */}
      <Modal open={moreOpen} title="Semua Fitur Rupera" onClose={() => setMoreOpen(false)}>
        <div className="space-y-4">
          <motion.div
            variants={STAGGER_CONTAINER}
            initial="hidden"
            animate="show"
            className="grid grid-cols-4 gap-2.5 pt-0.5"
          >
            {MORE_FEATURES.map((item) => (
              <motion.button
                key={item.path}
                type="button"
                variants={STAGGER_ITEM}
                whileTap={{ ...TAP_ICON, transition: { duration: 0.14 } }}
                onClick={() => {
                  setMoreOpen(false)
                  navigate(item.path)
                }}
                className="flex flex-col items-center justify-center gap-1.5 py-2.5 px-1 rounded-[18px] bg-white hover:bg-[#F4FBF8] border border-[#E2EFEA] shadow-[0_3px_10px_rgba(3,71,56,0.05)] transition-colors"
              >
                <V3Icon3D src={item.icon} size={42} />
                <span className="text-[11px] font-semibold text-[#0F1B24] text-center leading-tight">
                  {item.label}
                </span>
              </motion.button>
            ))}
          </motion.div>

          <motion.button
            type="button"
            whileTap={TAP_PRESS}
            transition={CALM_SPRING}
            onClick={() => {
              setMoreOpen(false)
              openQuickTx('keluar')
            }}
            className="w-full min-h-[48px] rounded-[15px] v3-btn-emerald text-white font-heading font-semibold text-[13.5px]"
          >
            Catat Transaksi Cepat
          </motion.button>
        </div>
      </Modal>

      <ManualTxModal
        open={manualOpen}
        initialType={manualType}
        onClose={() => setManualOpen(false)}
      />
      <ReceiptScanModal open={receiptOpen} onClose={() => setReceiptOpen(false)} />
      <SalaryAllocatorModal
        open={salaryModalOpen}
        initialSalary={salaryModalAmount}
        onClose={() => setSalaryModalOpen(false)}
        onApplied={(msg) => setSalaryNotice(msg)}
      />
      <TransactionDetailModal
        tx={detailTx}
        wallets={wallets}
        categories={categories}
        onClose={() => setDetailTx(null)}
      />
    </div>
  )
}
