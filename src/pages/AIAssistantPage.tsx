import React, { useEffect, useMemo, useRef, useState } from 'react'
import { motion } from 'motion/react'
import {
  AlertCircle,
  Calendar,
  Camera,
  Check,
  ChevronRight,
  PenLine,
  PieChart,
  RotateCcw,
  Send,
  X,
} from 'lucide-react'
import { useCashly } from '../context/CashlyContext'
import { BudgetPlanDraft, DraftTransaction, TransactionType } from '../types'
import { formatRupiah, formatRupiahInput, getPeriodProgress, parseRupiahInput } from '../lib/format'
import { AntiBoncosWarning, evaluateAntiBoncosWarnings } from '../lib/antiBoncos'
import { AntiBoncosBanner } from '../components/AntiBoncosBanner'
import { ManualTxModal } from '../components/ManualTxModal'
import { ReceiptScanModal } from '../components/ReceiptScanModal'
import { V3Icon3D } from '../components/MotionPrimitives'
import { CALM_SPRING, STAGGER_CONTAINER, STAGGER_ITEM, TAP_ICON, TAP_PRESS } from '../lib/motion'

const RECOMMENDED_PROMPTS = [
  { label: 'Atur anggaran bulan ini dari gaji 5jt', text: 'Atur anggaran bulan ini dari gaji 5jt' },
  { label: 'Bagaimana cara mengatur keuanganku?', text: 'Bagaimana cara mengatur keuanganku bulan ini?' },
  { label: 'Analisis pengeluaran bulan ini', text: 'aku boros di mana bulan ini?' },
  { label: 'Catat kopi 18rb pakai GoPay', text: 'kopi 18rb pakai gopay' },
]

interface DraftCardListProps {
  messageId: string
  drafts: DraftTransaction[]
  status: 'draf' | 'dikonfirmasi' | 'batal'
}

const DraftConfirmationCard: React.FC<DraftCardListProps> = ({ messageId, drafts, status }) => {
  const {
    wallets,
    walletBalances,
    categories,
    budgets,
    transactions,
    profile,
    antiBoncosEnabled,
    confirmAIDrafts,
    cancelAIDraft,
  } = useCashly()
  const [items, setItems] = useState<DraftTransaction[]>(drafts)
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState('')
  const confirmingRef = useRef(false)

  const cardWarnings = useMemo(() => {
    if (status !== 'draf' || !antiBoncosEnabled) return []
    const outgoing = items.filter((it) => it.tipe === 'keluar' && it.nominal > 0)
    if (outgoing.length === 0) return []
    const totalOut = outgoing.reduce((s, it) => s + it.nominal, 0)
    const primary = outgoing[0]
    const collected = new Map<string, AntiBoncosWarning>()

    // Evaluate daily burn rate across the full batch
    const dailyCheck = evaluateAntiBoncosWarnings({
      enabled: true,
      tipe: 'keluar',
      nominal: totalOut,
      walletId: primary.wallet_id,
      categoryId: primary.category_id,
      wallets,
      walletBalances,
      categories,
      budgets,
      transactions,
      profile,
    })
    for (const w of dailyCheck) {
      if (w.id === 'daily') collected.set('daily', w)
    }

    // Evaluate per-item category & wallet guardrails
    for (const it of outgoing) {
      const ws = evaluateAntiBoncosWarnings({
        enabled: true,
        tipe: 'keluar',
        nominal: it.nominal,
        walletId: it.wallet_id,
        categoryId: it.category_id,
        wallets,
        walletBalances,
        categories,
        budgets,
        transactions,
        profile,
      })
      for (const w of ws) {
        if (w.id !== 'daily' && !collected.has(w.id)) {
          collected.set(w.id, w)
        }
      }
    }
    return Array.from(collected.values())
  }, [
    status,
    antiBoncosEnabled,
    items,
    wallets,
    walletBalances,
    categories,
    budgets,
    transactions,
    profile,
  ])

  const updateItem = (idx: number, patch: Partial<DraftTransaction>) => {
    setItems((prev) => prev.map((it, i) => (i === idx ? { ...it, ...patch } : it)))
  }

  const handleConfirm = async () => {
    if (confirmingRef.current) return
    confirmingRef.current = true
    setSaveError('')
    setSaving(true)
    try {
      await confirmAIDrafts(messageId, items)
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Gagal menyimpan transaksi.')
    } finally {
      confirmingRef.current = false
      setSaving(false)
    }
  }

  if (status === 'dikonfirmasi') {
    return (
      <div className="mt-2.5 p-3 rounded-xl bg-primary-50 border border-primary-200 text-xs text-primary-700 font-semibold flex items-center gap-2">
        <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
        Dikonfirmasi dan disimpan ({items.length} transaksi)
      </div>
    )
  }

  if (status === 'batal') {
    return (
      <div className="mt-2.5 p-2.5 rounded-xl bg-cashly-bg border border-cashly-border text-xs text-cashly-muted">
        Draf dibatalkan.
      </div>
    )
  }

  return (
    <div className="mt-3 space-y-2.5 min-w-0 overflow-hidden">
      {items.map((item, idx) => {
        const filteredCats = categories.filter(
          (c) => c.tipe === (item.tipe === 'masuk' ? 'masuk' : 'keluar')
        )
        return (
          <div
            key={item.id}
            className="p-3 rounded-xl bg-cashly-bg border border-cashly-border space-y-2.5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 min-w-0">
                <select
                  aria-label={`Tipe transaksi ${idx + 1}`}
                  value={item.tipe}
                  onChange={(e) => {
                    const nextType = e.target.value as TransactionType
                    const nextCats = categories.filter(
                      (c) => c.tipe === (nextType === 'masuk' ? 'masuk' : 'keluar')
                    )
                    updateItem(idx, {
                      tipe: nextType,
                      category_id: nextType === 'transfer' ? null : nextCats[0]?.id || null,
                      kategori_nama:
                        nextType === 'transfer' ? 'Transfer' : nextCats[0]?.nama || 'Lainnya',
                    })
                  }}
                  className={`min-h-[36px] text-xs font-bold px-2.5 rounded-lg border ${
                    item.tipe === 'masuk'
                      ? 'bg-[#DCFCE7] border-emerald-200 text-cashly-income'
                      : item.tipe === 'keluar'
                        ? 'bg-[#FEE2E2] border-rose-200 text-cashly-expense'
                        : 'bg-primary-100 border-primary-200 text-primary-700'
                  }`}
                >
                  <option value="keluar">Pengeluaran</option>
                  <option value="masuk">Pemasukan</option>
                  <option value="transfer">Transfer</option>
                </select>
                {(item.perlu_cek_dompet || item.perlu_cek_kategori) && (
                  <span className="text-[11px] font-semibold px-2 py-1 rounded-lg bg-[#FEF3C7] text-[#92400E] flex items-center gap-1">
                    <AlertCircle className="w-3.5 h-3.5" aria-hidden="true" />
                    Cek lagi
                  </span>
                )}
              </div>

              <div className="relative min-w-0 max-w-full overflow-hidden rounded-lg">
                <input
                  aria-label={`Tanggal transaksi ${idx + 1}`}
                  type="date"
                  value={item.tanggal}
                  onChange={(e) => updateItem(idx, { tanggal: e.target.value })}
                  className="date-input-field !h-[36px] pl-2.5 pr-8 text-xs bg-white rounded-lg border border-cashly-border text-cashly-ink"
                />
                <Calendar
                  className="w-3.5 h-3.5 text-cashly-muted absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <input
                aria-label={`Judul transaksi ${idx + 1}`}
                type="text"
                value={item.judul}
                onChange={(e) => updateItem(idx, { judul: e.target.value })}
                placeholder="Judul transaksi"
                className="min-w-0 w-full min-h-[42px] px-2.5 py-2 rounded-lg bg-white border border-cashly-border text-xs font-semibold text-cashly-ink"
              />
              <input
                aria-label={`Nominal transaksi ${idx + 1}`}
                type="text"
                inputMode="numeric"
                value={item.nominal > 0 ? formatRupiahInput(item.nominal) : ''}
                placeholder="0"
                onChange={(e) =>
                  updateItem(idx, { nominal: Math.max(0, parseRupiahInput(e.target.value)) })
                }
                className="min-w-0 w-full min-h-[42px] px-2.5 py-2 rounded-lg bg-white border border-cashly-border font-num text-xs font-bold text-right text-cashly-ink"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <select
                aria-label={`Dompet transaksi ${idx + 1}`}
                value={item.wallet_id || ''}
                onChange={(e) => {
                  const w = wallets.find((x) => x.id === e.target.value)
                  updateItem(idx, {
                    wallet_id: e.target.value,
                    dompet_nama: w?.nama || '',
                    perlu_cek_dompet: false,
                  })
                }}
                className="min-w-0 w-full min-h-[42px] px-2.5 py-1.5 rounded-lg bg-white border border-cashly-border text-xs text-cashly-ink"
              >
                {wallets.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.nama}
                  </option>
                ))}
              </select>

              {item.tipe === 'transfer' ? (
                <select
                  aria-label={`Dompet tujuan transaksi ${idx + 1}`}
                  value={item.wallet_tujuan_id || ''}
                  onChange={(e) => {
                    const w = wallets.find((x) => x.id === e.target.value)
                    updateItem(idx, {
                      wallet_tujuan_id: e.target.value,
                      dompet_tujuan_nama: w?.nama || '',
                      perlu_cek_dompet: false,
                    })
                  }}
                  className="min-w-0 w-full min-h-[42px] px-2.5 py-1.5 rounded-lg bg-white border border-cashly-border text-xs text-cashly-ink"
                >
                  {wallets.map((w) => (
                    <option key={w.id} value={w.id}>
                      Ke {w.nama}
                    </option>
                  ))}
                </select>
              ) : (
                <select
                  aria-label={`Kategori transaksi ${idx + 1}`}
                  value={item.category_id || ''}
                  onChange={(e) => {
                    const c = categories.find((x) => x.id === e.target.value)
                    updateItem(idx, {
                      category_id: e.target.value,
                      kategori_nama: c?.nama || '',
                      perlu_cek_kategori: false,
                    })
                  }}
                  className="min-w-0 w-full min-h-[42px] px-2.5 py-1.5 rounded-lg bg-white border border-cashly-border text-xs text-cashly-ink"
                >
                  {filteredCats.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.nama}
                    </option>
                  ))}
                </select>
              )}
            </div>
          </div>
        )
      })}

      <AntiBoncosBanner warnings={cardWarnings} />

      {saveError && (
        <div
          role="alert"
          className="p-2.5 rounded-xl bg-red-50 border border-red-200 text-xs font-semibold text-cashly-expense"
        >
          Gagal menyimpan: {saveError}
        </div>
      )}

      <div className="border-t border-cashly-border/70 pt-2.5 space-y-2.5">
        <div className="flex items-center justify-between gap-2 px-0.5 text-xs">
          <span className="text-cashly-muted font-medium min-w-0 truncate">
            {items.length > 1 ? `Total ${items.length} transaksi` : 'Total catatan'}
          </span>
          <span className="font-num font-bold text-cashly-ink shrink-0">
            {formatRupiah(items.reduce((s, i) => s + i.nominal, 0))}
          </span>
        </div>

        <div className="grid grid-cols-[auto_minmax(0,1fr)] gap-2 w-full">
          <button
            type="button"
            onClick={() => cancelAIDraft(messageId)}
            className="min-h-[42px] px-3.5 rounded-xl bg-white border border-cashly-border text-xs font-semibold text-cashly-muted hover:text-cashly-expense flex items-center justify-center gap-1.5 shrink-0 transition-colors"
          >
            <X className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Batal</span>
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={handleConfirm}
            className="min-w-0 w-full min-h-[42px] px-3.5 py-2 rounded-xl emerald-cta text-white text-xs font-semibold flex items-center justify-center gap-1.5 overflow-hidden transition-all disabled:opacity-50"
          >
            <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span className="truncate">
              {saving
                ? 'Menyimpan...'
                : cardWarnings.length > 0
                  ? 'Tetap Simpan'
                  : items.length > 1
                    ? 'Simpan Semua'
                    : 'Konfirmasi & Simpan'}
            </span>
          </button>
        </div>
      </div>
    </div>
  )
}

interface BudgetPlanCardProps {
  messageId: string
  plan: BudgetPlanDraft
  status: 'draf' | 'dikonfirmasi' | 'batal'
}

const BudgetPlanConfirmationCard: React.FC<BudgetPlanCardProps> = ({ messageId, plan, status }) => {
  const { profile, confirmAIBudgetPlan, cancelAIDraft } = useCashly()
  const [draftPlan, setDraftPlan] = useState<BudgetPlanDraft>(plan)
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState('')
  const period = getPeriodProgress(profile.awal_periode)

  const updateItemBatas = (categoryId: string, nextVal: number) => {
    setDraftPlan((prev) => ({
      ...prev,
      items: prev.items.map((it) =>
        it.category_id === categoryId ? { ...it, batas: Math.max(0, nextVal) } : it
      ),
    }))
  }

  const totalAllocated = draftPlan.items.reduce((s, it) => s + it.batas, 0)
  const spendablePool = Math.round(
    (draftPlan.gaji * (draftPlan.persen_kebutuhan + draftPlan.persen_keinginan)) / 100
  )
  const dailySafe = Math.round(spendablePool / Math.max(1, period.totalDays))

  const handleApply = async () => {
    setSaveError('')
    setSaving(true)
    try {
      await confirmAIBudgetPlan(messageId, draftPlan)
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Gagal menerapkan anggaran.')
    } finally {
      setSaving(false)
    }
  }

  if (status === 'dikonfirmasi') {
    return (
      <div className="mt-2.5 p-3 rounded-xl bg-primary-50 border border-primary-200 text-xs text-primary-700 font-semibold flex items-center gap-2">
        <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
        Anggaran bulan ini sudah diterapkan ({draftPlan.persen_kebutuhan}/{draftPlan.persen_keinginan}/
        {draftPlan.persen_tabungan})
      </div>
    )
  }

  if (status === 'batal') {
    return (
      <div className="mt-2.5 p-2.5 rounded-xl bg-cashly-bg border border-cashly-border text-xs text-cashly-muted">
        Rencana anggaran dibatalkan.
      </div>
    )
  }

  return (
    <div className="mt-3 rounded-2xl bg-cashly-bg border border-cashly-border p-3 space-y-2.5 min-w-0 overflow-hidden">
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="w-8 h-8 rounded-xl bg-primary-100 text-primary-700 flex items-center justify-center shrink-0">
            <PieChart className="w-4 h-4" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <div className="font-heading text-xs font-semibold text-cashly-ink leading-snug truncate">
              Rencana Anggaran Bulanan
            </div>
            <div className="text-[11px] text-cashly-muted truncate">
              Basis gaji {formatRupiah(draftPlan.gaji)}
            </div>
          </div>
        </div>
        <span className="px-2 py-0.5 rounded-full bg-white border border-cashly-border font-num text-[11px] font-semibold text-primary-700 shrink-0">
          {draftPlan.persen_kebutuhan}/{draftPlan.persen_keinginan}/{draftPlan.persen_tabungan}
        </span>
      </div>

      <div className="rounded-xl bg-white border border-[#EDF2F5] px-3 py-2 flex items-center justify-between gap-2 text-[11.5px]">
        <span className="text-cashly-muted min-w-0 truncate">Estimasi jatah harian</span>
        <span className="font-num font-bold text-primary-700 shrink-0">
          {formatRupiah(dailySafe)}/hari
        </span>
      </div>

      <div className="space-y-1.5 max-h-60 overflow-y-auto pr-0.5">
        {draftPlan.items.map((item) => (
          <div
            key={item.category_id}
            className="flex items-center justify-between gap-2.5 rounded-xl bg-white border border-[#EDF2F5] px-2.5 py-2"
          >
            <div className="min-w-0 flex-1">
              <div className="text-xs font-semibold text-cashly-ink truncate">
                {item.kategori_nama}
              </div>
              <div className="text-[10.5px] text-cashly-muted capitalize">{item.kelompok}</div>
            </div>
            <div className="relative w-[116px] shrink-0">
              <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[10.5px] font-num text-cashly-muted pointer-events-none">
                Rp
              </span>
              <input
                type="text"
                inputMode="numeric"
                aria-label={`Batas ${item.kategori_nama}`}
                value={item.batas > 0 ? formatRupiahInput(item.batas) : ''}
                onChange={(e) => updateItemBatas(item.category_id, parseRupiahInput(e.target.value))}
                className="w-full h-8 pl-7 pr-2.5 rounded-lg bg-cashly-bg border border-cashly-border font-num text-xs font-bold text-right text-cashly-ink focus:bg-white focus:border-primary-700"
              />
            </div>
          </div>
        ))}
      </div>

      <div className="border-t border-cashly-border/70 pt-2.5 space-y-2.5">
        <div className="flex items-center justify-between gap-2 px-0.5 text-xs">
          <span className="text-cashly-muted font-medium min-w-0 truncate">
            Total dialokasikan
          </span>
          <span className="font-num font-bold text-cashly-ink shrink-0">
            {formatRupiah(totalAllocated)}
          </span>
        </div>

        {saveError && (
          <div
            role="alert"
            className="p-2.5 rounded-xl bg-red-50 border border-red-200 text-xs font-semibold text-cashly-expense"
          >
            {saveError}
          </div>
        )}

        <div className="grid grid-cols-[auto_minmax(0,1fr)] gap-2 w-full">
          <button
            type="button"
            onClick={() => cancelAIDraft(messageId)}
            className="min-h-[42px] px-3.5 rounded-xl bg-white border border-cashly-border text-xs font-semibold text-cashly-muted hover:text-cashly-expense flex items-center justify-center gap-1.5 shrink-0 transition-colors"
          >
            <X className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>Batal</span>
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={handleApply}
            className="min-w-0 w-full min-h-[42px] px-3 rounded-xl emerald-cta text-white text-xs font-semibold flex items-center justify-center gap-1.5 overflow-hidden transition-all disabled:opacity-50"
          >
            <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span className="truncate">
              {saving ? 'Menerapkan...' : 'Terapkan Anggaran'}
            </span>
          </button>
        </div>
      </div>
    </div>
  )
}

function renderFormattedText(text: string) {
  const parts = text.split(/(\*\*.*?\*\*|\*.*?\*)/g)
  return parts.map((p, i) => {
    if (p.startsWith('**') && p.endsWith('**')) {
      return (
        <strong key={i} className="font-semibold text-cashly-ink">
          {p.slice(2, -2)}
        </strong>
      )
    }
    if (p.startsWith('*') && p.endsWith('*')) {
      return (
        <em key={i} className="italic">
          {p.slice(1, -1)}
        </em>
      )
    }
    return <React.Fragment key={i}>{p}</React.Fragment>
  })
}

export const AIAssistantPage: React.FC = () => {
  const { aiMessages, aiSending, aiDailyUsed, aiDailyLimit, sendAIMessage, clearAIChat } =
    useCashly()
  const [input, setInput] = useState('')
  const [manualFallbackNote, setManualFallbackNote] = useState('')
  const [manualOpen, setManualOpen] = useState(false)
  const [receiptOpen, setReceiptOpen] = useState(false)
  const bottomRef = useRef<HTMLDivElement>(null)

  const hasUserMessages = aiMessages.some((m) => m.role === 'user')

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [aiMessages, aiSending])

  const submitPrompt = async (text: string) => {
    if (!text.trim() || aiSending) return
    setInput('')
    await sendAIMessage(text)
  }

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault()
    await submitPrompt(input)
  }

  return (
    <div className="flex flex-col ai-chat-shell">
      {/* Header matching FigCraft 11-13 (Clean, ZERO Beta badge) */}
      <div className="flex items-center justify-between gap-3 mb-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <h1 className="font-heading text-[22px] font-bold text-white drop-shadow-[0_1px_6px_rgba(0,0,0,0.2)] truncate">
            Rupera AI
          </h1>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <span className="text-[11px] font-medium text-white/90 bg-white/15 backdrop-blur-md border border-white/25 px-2.5 py-1 rounded-full">
            <b className="font-num font-semibold text-white">{aiDailyUsed}</b>/{aiDailyLimit}
          </span>
          <motion.button
            type="button"
            whileTap={TAP_ICON}
            transition={CALM_SPRING}
            onClick={clearAIChat}
            className="w-9 h-9 rounded-full bg-white/15 backdrop-blur-md border border-white/25 text-white hover:bg-white/25 flex items-center justify-center transition-colors"
            aria-label="Mulai percakapan baru"
          >
            <RotateCcw className="w-4 h-4" aria-hidden="true" />
          </motion.button>
        </div>
      </div>

      {/* Interactive Welcome Stage OR Active Conversation (clean, zero inner scrollbar) */}
      <div className="flex-1 overflow-y-auto no-scrollbar space-y-3 pb-3">
        {!hasUserMessages ? (
          <div className="flex flex-col items-center pt-1 pb-2">
            {/* Authentic 3D Liquid Glass Robot Mascot from repov3.figcraft */}
            <motion.img
              src="/v3/3d-rupera-ai-mascot.png"
              alt="Rupera AI"
              draggable={false}
              initial={{ opacity: 0, scale: 0.88, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              transition={CALM_SPRING}
              className="w-[110px] h-[110px] object-contain drop-shadow-[0_12px_24px_rgba(2,59,49,0.22)] v3-orb-bob select-none"
            />

            {/* Clean Greeting Text matching FigCraft 11 */}
            <div className="mt-3 w-full max-w-[330px] text-center px-2">
              <p className="font-heading font-bold text-[19px] text-[#05332A]">
                Halo! Aku Rupera AI
              </p>
              <p className="text-[12.5px] text-[#335B53] mt-1 leading-relaxed">
                Catat transaksi, susun anggaran otomatis, atau tanyakan saran keuanganmu.
              </p>
            </div>

            {/* Rekomendasi Pertanyaan Interactive Glass Cards */}
            <div className="mt-5 w-full space-y-2.5">
              <h2 className="font-heading text-[14px] font-bold text-[#0F1B24] px-1">
                Rekomendasi Pertanyaan
              </h2>
              <motion.div
                variants={STAGGER_CONTAINER}
                initial="hidden"
                animate="show"
                className="space-y-2.5"
              >
                {RECOMMENDED_PROMPTS.map((item, idx) => {
                  const recIcons = [
                    '/v3/3d-pie.png',
                    '/v3/3d-target.png',
                    '/v3/3d-bar-stat-orb.png',
                    '/v3/3d-cat-1.png',
                  ]
                  return (
                    <motion.button
                      key={item.label}
                      type="button"
                      variants={STAGGER_ITEM}
                      whileTap={TAP_PRESS}
                      transition={CALM_SPRING}
                      disabled={aiSending}
                      onClick={() => void submitPrompt(item.text)}
                      className="w-full min-h-[54px] px-3.5 py-2.5 v3-glass-card hover:bg-white flex items-center justify-between gap-3 text-left transition-colors"
                    >
                      <span className="flex items-center gap-3 min-w-0">
                        <V3Icon3D src={recIcons[idx % recIcons.length]} size={36} />
                        <span className="text-[13px] font-semibold text-cashly-ink">{item.label}</span>
                      </span>
                      <ChevronRight className="w-4 h-4 text-cashly-muted shrink-0" aria-hidden="true" />
                    </motion.button>
                  )
                })}
              </motion.div>
            </div>
          </div>
        ) : (
          aiMessages.map((msg) => {
            const isUser = msg.role === 'user'
            const hasInteractiveCard =
              !isUser &&
              msg.status !== 'info' &&
              Boolean((msg.drafts && msg.drafts.length > 0) || msg.budgetPlan)
            return (
              <motion.div
                key={msg.id}
                initial={{ opacity: 0, y: 10, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={CALM_SPRING}
                className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`${
                    hasInteractiveCard ? 'w-full max-w-full' : 'max-w-[90%]'
                  } min-w-0 overflow-hidden rounded-[22px] ${
                    hasInteractiveCard ? 'px-3.5 py-3' : 'px-4 py-3'
                  } text-sm leading-relaxed ${
                    isUser
                      ? 'v3-btn-emerald text-white rounded-br-md'
                      : 'v3-glass-card text-cashly-ink rounded-bl-md'
                  }`}
                >
                  <div className="whitespace-pre-line">
                    {isUser ? msg.isi : renderFormattedText(msg.isi)}
                  </div>

                  {msg.drafts && msg.drafts.length > 0 && msg.status !== 'info' && (
                    <DraftConfirmationCard
                      messageId={msg.id}
                      drafts={msg.drafts}
                      status={msg.status}
                    />
                  )}

                  {msg.budgetPlan && msg.status !== 'info' && (
                    <BudgetPlanConfirmationCard
                      messageId={msg.id}
                      plan={msg.budgetPlan}
                      status={msg.status}
                    />
                  )}

                  {msg.fallbackText && (
                    <button
                      type="button"
                      onClick={() => {
                        setManualFallbackNote(msg.fallbackText || '')
                        setManualOpen(true)
                      }}
                      className="mt-2.5 w-full min-h-[42px] rounded-xl bg-primary-100 text-primary-700 font-semibold text-xs flex items-center justify-center gap-1.5 hover:bg-primary-200/70"
                    >
                      <PenLine className="w-3.5 h-3.5" aria-hidden="true" />
                      Catat Manual Sekarang
                    </button>
                  )}
                </div>
              </motion.div>
            )
          })
        )}

        {aiSending && (
          <div className="flex justify-start" role="status" aria-live="polite">
            <div className="bg-white border border-[#EDF2F5] shadow-card rounded-2xl rounded-bl-md px-4 py-3 text-xs text-cashly-muted">
              Menyiapkan jawaban Rupera AI...
            </div>
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      {/* Rounded Pill Chat Composer matching 08 - Cashly AI v2 (16px mobile text prevents iOS auto-zoom) */}
      <form
        onSubmit={handleSend}
        className="shrink-0 bg-white rounded-full p-1.5 pl-2 border border-[#E2E8F0] shadow-card flex items-center gap-1.5"
      >
        <button
          type="button"
          onClick={() => setReceiptOpen(true)}
          className="w-10 h-10 rounded-full bg-cashly-bg hover:bg-primary-50 text-cashly-muted hover:text-primary-700 flex items-center justify-center transition-colors shrink-0"
          aria-label="Foto atau unggah struk belanja"
          title="Foto Struk"
        >
          <Camera className="w-4 h-4" aria-hidden="true" />
        </button>
        <label htmlFor="ai-chat-input" className="sr-only">
          Tanyakan sesuatu ke Rupera AI
        </label>
        <input
          id="ai-chat-input"
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onFocus={() => {
            window.setTimeout(() => {
              window.scrollTo(0, 0)
              bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
            }, 120)
          }}
          placeholder="Catat, atur anggaran, atau minta saran..."
          className="flex-1 min-w-0 min-h-[42px] text-[16px] sm:text-sm bg-transparent text-cashly-ink placeholder:text-[#94A3B8] focus:outline-none"
        />
        <button
          type="submit"
          disabled={!input.trim() || aiSending}
          className="w-10 h-10 rounded-full emerald-fab text-white flex items-center justify-center transition-transform hover:scale-105 disabled:opacity-40 shrink-0"
          aria-label="Kirim pesan ke Rupera AI"
        >
          <Send className="w-4 h-4" aria-hidden="true" />
        </button>
      </form>

      <ManualTxModal
        open={manualOpen}
        initialNote={manualFallbackNote}
        onClose={() => setManualOpen(false)}
      />
      <ReceiptScanModal open={receiptOpen} onClose={() => setReceiptOpen(false)} />
    </div>
  )
}
