import React, { useEffect, useMemo, useState } from 'react'
import { motion } from 'motion/react'
import {
  Eye,
  EyeOff,
  Plus,
  Trash2,
  Trophy,
} from 'lucide-react'
import { useCashly } from '../context/CashlyContext'
import { formatRupiahInput, getPeriodProgress, isDateInPeriod, parseRupiahInput } from '../lib/format'
import { AssetItem, AssetKind } from '../types'
import { Modal } from '../components/Modal'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { PrivacyAmount } from '../components/PrivacyAmount'
import { HeroMountainWave } from '../components/BrandMark'
import { MotionOrbButton, V3Icon3D } from '../components/MotionPrimitives'
import { CALM_SPRING, TAP_ICON } from '../lib/motion'

const KIND_LABELS: Record<AssetKind, string> = {
  reksadana: 'Reksa Dana',
  saham: 'Saham',
  emas: 'Emas',
  crypto: 'Crypto',
  deposito: 'Deposito',
  aset_tetap: 'Aset Tetap',
  lainnya: 'Lainnya',
}

const LEVELS = [
  { name: 'Rintis', min: 0, nextTarget: 50_000_000 },
  { name: 'Stabil', min: 50_000_000, nextTarget: 250_000_000 },
  { name: 'Mapan', min: 250_000_000, nextTarget: 1_000_000_000 },
  { name: 'Bebas', min: 1_000_000_000, nextTarget: 5_000_000_000 },
]

function AssetKindIcon({ jenis }: { jenis: AssetKind }) {
  if (jenis === 'emas') {
    return <V3Icon3D src="/v3/ai1.png" size={42} />
  }
  if (jenis === 'aset_tetap' || jenis === 'deposito') {
    return <V3Icon3D src="/v3/ico-bca.png" size={42} />
  }
  return <V3Icon3D src="/v3/3d-trend-top.png" size={42} />
}

export const AssetsPage: React.FC<{ onlyInvestments?: boolean }> = ({ onlyInvestments = false }) => {
  const {
    profile,
    wallets,
    walletBalances,
    assets,
    debts,
    transactions,
    privacyMode,
    togglePrivacyMode,
    addAsset,
    deleteAsset,
  } = useCashly()

  const [modalOpen, setModalOpen] = useState(false)
  const [nama, setNama] = useState('')
  const [jenis, setJenis] = useState<AssetKind>(onlyInvestments ? 'reksadana' : 'aset_tetap')
  const [nilaiModal, setNilaiModal] = useState('')
  const [nilaiKini, setNilaiKini] = useState('')
  const [likuid, setLikuid] = useState(onlyInvestments)
  const [formError, setFormError] = useState('')
  const [saving, setSaving] = useState(false)
  const [pendingDelete, setPendingDelete] = useState<AssetItem | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState('')

  useEffect(() => {
    setJenis(onlyInvestments ? 'reksadana' : 'aset_tetap')
    setLikuid(onlyInvestments)
    setFormError('')
  }, [onlyInvestments])

  const summary = useMemo(() => {
    const walletNet = wallets.reduce((s, w) => s + (walletBalances[w.id] || 0), 0)
    const liquidAssets = assets.filter((a) => a.likuid).reduce((s, a) => s + a.nilai_kini, 0)
    const fixedAssets = assets.filter((a) => !a.likuid).reduce((s, a) => s + a.nilai_kini, 0)
    const totalDebt = debts
      .filter((d) => d.arah === 'utang' && !d.lunas)
      .reduce((s, d) => s + d.sisa, 0)
    const netWorth = walletNet + liquidAssets + fixedAssets - totalDebt

    const period = getPeriodProgress(profile.awal_periode)
    const monthlyExpense = Math.max(
      1_500_000,
      transactions
        .filter((t) => t.tipe === 'keluar' && isDateInPeriod(t.tanggal, period.startISO, period.endISO))
        .reduce((s, t) => s + t.nominal, 0)
    )
    const liquidWalletCash = wallets
      .filter((w) => w.tipe !== 'kartu_kredit')
      .reduce((s, w) => s + Math.max(0, walletBalances[w.id] || 0), 0)
    const runwayMonths = (liquidWalletCash + liquidAssets) / monthlyExpense

    const level = [...LEVELS].reverse().find((l) => netWorth >= l.min) || LEVELS[0]
    const progressPct = Math.min(
      100,
      Math.max(0, Math.round(((netWorth - level.min) / (level.nextTarget - level.min)) * 100))
    )

    return {
      walletNet,
      liquidAssets,
      fixedAssets,
      totalDebt,
      netWorth,
      runwayMonths,
      level,
      progressPct,
    }
  }, [wallets, walletBalances, assets, debts, transactions, profile.awal_periode])

  const shownAssets = onlyInvestments ? assets.filter((a) => a.jenis !== 'aset_tetap') : assets

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault()
    setFormError('')
    const m = parseRupiahInput(nilaiModal)
    const k = parseRupiahInput(nilaiKini) || m
    if (!nama.trim() || k <= 0) {
      setFormError('Isi nama aset dan nilai saat ini lebih dari Rp0.')
      return
    }
    setSaving(true)
    try {
      await addAsset({
        nama: nama.trim(),
        jenis,
        nilai_modal: m,
        nilai_kini: k,
        likuid: jenis !== 'aset_tetap' && likuid,
      })
      setNama('')
      setNilaiModal('')
      setNilaiKini('')
      setModalOpen(false)
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Gagal menyimpan aset.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="space-y-5 pb-6">
      <div className="flex items-center justify-between gap-2">
        <div>
          <div className="flex items-center gap-1.5">
            <h1 className="font-heading text-[22px] font-bold text-white drop-shadow-[0_1px_6px_rgba(0,0,0,0.2)]">
              {onlyInvestments ? 'Investasi' : 'Aset & Investasi'}
            </h1>
            <motion.button
              type="button"
              whileTap={TAP_ICON}
              transition={CALM_SPRING}
              onClick={togglePrivacyMode}
              className="w-9 h-9 rounded-full flex items-center justify-center text-white/85 hover:text-white hover:bg-white/15 transition-colors"
              aria-label={privacyMode ? 'Tampilkan nilai aset' : 'Sembunyikan nilai aset'}
            >
              {privacyMode ? (
                <Eye className="w-[18px] h-[18px]" aria-hidden="true" />
              ) : (
                <EyeOff className="w-[18px] h-[18px]" aria-hidden="true" />
              )}
            </motion.button>
          </div>
          <p className="text-xs text-white/80">
            {onlyInvestments ? 'Pantau pertumbuhan portofoliomu.' : 'Pantau kekayaan bersih dan portofoliomu.'}
          </p>
        </div>
        <MotionOrbButton
          onClick={() => setModalOpen(true)}
          ariaLabel={`Tambah ${onlyInvestments ? 'investasi' : 'aset'}`}
        >
          <Plus className="w-5 h-5 stroke-[2.5]" aria-hidden="true" />
        </MotionOrbButton>
      </div>

      {/* Obsidian-Emerald Net Worth Hero (Exact FigCraft 05 & 06) */}
      <section className="v3-hero-emerald relative overflow-hidden rounded-[22px] p-5 text-white space-y-4">
        <HeroMountainWave />
        <div className="relative z-10 space-y-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="text-xs font-medium text-[#A4D8CA]">
                {onlyInvestments ? 'Total Nilai Investasi' : 'Kekayaan Bersih'}
              </div>
              <div className="font-num text-[28px] font-bold mt-1 min-h-[36px] flex items-center">
                <PrivacyAmount
                  amount={
                    onlyInvestments
                      ? shownAssets.reduce((s, a) => s + a.nilai_kini, 0)
                      : summary.netWorth
                  }
                  hidden={privacyMode}
                  size="hero"
                />
              </div>
            </div>
            {onlyInvestments && <V3Icon3D src="/v3/3d-trend-top.png" size={44} />}
          </div>

          {!onlyInvestments && (
            <>
              <div className="p-3.5 rounded-2xl bg-white/10 border border-white/15 flex items-center gap-3">
                <V3Icon3D src="/v3/abi.png" size={40} />
                <div>
                  <div className="text-[11px] font-medium text-[#A4D8CA]">
                    Ketahanan Dana Likuid
                  </div>
                  <div className="font-num text-base font-bold">
                    {privacyMode ? '••' : summary.runwayMonths.toFixed(1)}{' '}
                    <span className="text-xs font-normal text-[#CBECE2]">
                      bulan setara pengeluaran
                    </span>
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Trophy className="w-4 h-4 text-[#6EE7B7]" aria-hidden="true" />
                    <div>
                      <div className="text-[11px] text-[#A4D8CA]">Level saat ini</div>
                      <div className="font-heading font-semibold text-sm">{summary.level.name}</div>
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-[11px] text-[#A4D8CA]">Target berikutnya</div>
                    <div className="font-num text-xs font-semibold text-[#CBECE2]">
                      <PrivacyAmount amount={summary.level.nextTarget} hidden={privacyMode} size="sm" />
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between text-[11px] text-[#A4D8CA]">
                  <span>Progres ke level berikutnya</span>
                  <span className="font-num font-bold text-white">{summary.progressPct}%</span>
                </div>
                <div className="h-1.5 rounded-full bg-white/15 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#10B981]"
                    style={{ width: `${summary.progressPct}%` }}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 pt-3 border-t border-white/15">
                <div>
                  <div className="text-[11px] text-[#A4D8CA]">Dompet &amp; Akun</div>
                  <div className="font-num text-sm font-semibold mt-0.5">
                    <PrivacyAmount amount={summary.walletNet} hidden={privacyMode} size="md" />
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-[#A4D8CA]">Aset Likuid</div>
                  <div className="font-num text-sm font-semibold mt-0.5">
                    <PrivacyAmount amount={summary.liquidAssets} hidden={privacyMode} size="md" />
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-[#A4D8CA]">Aset Tetap</div>
                  <div className="font-num text-sm font-semibold mt-0.5">
                    <PrivacyAmount amount={summary.fixedAssets} hidden={privacyMode} size="md" />
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-rose-200">Utang Berjalan</div>
                  <div className="font-num text-sm font-semibold text-rose-200 mt-0.5">
                    <PrivacyAmount amount={-Math.abs(summary.totalDebt)} hidden={privacyMode} size="md" />
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
      </section>

      {/* Daftar Aset / Portofolio */}
      <section className="space-y-3">
        <h2 className="font-heading text-[14px] font-semibold text-cashly-ink px-0.5">
          {onlyInvestments ? 'Portofolio Investasi' : 'Daftar Aset & Investasi'}
        </h2>
        {shownAssets.length === 0 ? (
          <div className="cashly-card p-7 text-center space-y-3">
            <p className="font-heading text-sm font-semibold text-cashly-ink">
              Belum ada {onlyInvestments ? 'portofolio investasi' : 'aset'} tercatat
            </p>
            <p className="text-xs text-cashly-muted">
              Catat reksa dana, emas, deposito, atau aset tetap untuk menghitung kekayaan bersihmu.
            </p>
            <button
              type="button"
              onClick={() => setModalOpen(true)}
              className="min-h-[42px] px-4 rounded-xl emerald-cta text-white text-xs font-semibold"
            >
              Tambah {onlyInvestments ? 'Investasi' : 'Aset'} Pertama
            </button>
          </div>
        ) : (
          <div className="cashly-card px-4 py-1 divide-y divide-[#EDF2F5]">
            {shownAssets.map((a) => {
              const pnl = a.nilai_kini - a.nilai_modal
              const pnlPct = a.nilai_modal > 0 ? ((pnl / a.nilai_modal) * 100).toFixed(1) : '0.0'
              return (
                <div key={a.id} className="py-3.5 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <AssetKindIcon jenis={a.jenis} />
                    <div className="min-w-0">
                      <div className="font-heading font-semibold text-[13.5px] text-cashly-ink truncate">
                        {a.nama}
                      </div>
                      <div className="text-[11.5px] text-cashly-muted mt-0.5">
                        {KIND_LABELS[a.jenis]} · {a.likuid ? 'Likuid' : 'Tetap'}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <div className="text-right">
                      <div className="font-num text-[13.5px] font-semibold text-cashly-ink">
                        <PrivacyAmount amount={a.nilai_kini} hidden={privacyMode} size="md" />
                      </div>
                      <div
                        className={`font-num text-[11.5px] font-semibold ${
                          pnl >= 0 ? 'text-cashly-income' : 'text-cashly-expense'
                        }`}
                      >
                        {pnl >= 0 ? '+' : ''}
                        {pnlPct}%
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setDeleteError('')
                        setPendingDelete(a)
                      }}
                      className="w-9 h-9 rounded-full text-cashly-muted hover:text-cashly-expense hover:bg-red-50 flex items-center justify-center transition-colors"
                      aria-label={`Hapus ${a.nama}`}
                    >
                      <Trash2 className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </section>

      <Modal
        open={modalOpen}
        title={`Tambah ${onlyInvestments ? 'Investasi' : 'Aset'}`}
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={handleAdd} className="space-y-3.5">
          <div>
            <label htmlFor="a-nama" className="block text-xs font-semibold text-cashly-muted mb-1">
              Nama aset atau instrumen
            </label>
            <input
              id="a-nama"
              type="text"
              required
              placeholder="Contoh: Reksa Dana Pasar Uang, Emas"
              value={nama}
              onChange={(e) => setNama(e.target.value)}
              className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-cashly-border bg-cashly-bg text-sm"
            />
          </div>
          <div>
            <label htmlFor="a-jenis" className="block text-xs font-semibold text-cashly-muted mb-1">
              Jenis
            </label>
            <select
              id="a-jenis"
              value={jenis}
              onChange={(e) => setJenis(e.target.value as AssetKind)}
              className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-cashly-border bg-cashly-bg text-sm"
            >
              {Object.entries(KIND_LABELS).map(([k, label]) => (
                <option key={k} value={k}>
                  {label}
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="a-modal" className="block text-xs font-semibold text-cashly-muted mb-1">
                Nilai modal (Rp)
              </label>
              <input
                id="a-modal"
                type="text"
                inputMode="numeric"
                required
                placeholder="10.000.000"
                value={nilaiModal}
                onChange={(e) => setNilaiModal(formatRupiahInput(e.target.value))}
                className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-cashly-border bg-cashly-bg font-num text-sm"
              />
            </div>
            <div>
              <label htmlFor="a-kini" className="block text-xs font-semibold text-cashly-muted mb-1">
                Nilai saat ini (Rp)
              </label>
              <input
                id="a-kini"
                type="text"
                inputMode="numeric"
                required
                placeholder="10.500.000"
                value={nilaiKini}
                onChange={(e) => setNilaiKini(formatRupiahInput(e.target.value))}
                className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-cashly-border bg-cashly-bg font-num text-sm"
              />
            </div>
          </div>
          {jenis !== 'aset_tetap' && (
            <label className="flex items-center gap-2.5 text-xs text-cashly-ink min-h-[44px]">
              <input
                type="checkbox"
                checked={likuid}
                onChange={(e) => setLikuid(e.target.checked)}
                className="w-4 h-4 accent-[#055A4B]"
              />
              Termasuk aset likuid (mudah dicairkan)
            </label>
          )}
          {formError && (
            <div
              role="alert"
              className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-semibold text-cashly-expense"
            >
              {formError}
            </div>
          )}
          <button
            type="submit"
            disabled={saving}
            className="w-full min-h-[48px] rounded-[14px] emerald-cta text-white font-heading font-semibold text-sm transition-all disabled:opacity-50"
          >
            {saving ? 'Menyimpan...' : `Simpan ${onlyInvestments ? 'Investasi' : 'Aset'}`}
          </button>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        title={`Hapus ${onlyInvestments ? 'Investasi' : 'Aset'}?`}
        description={
          pendingDelete
            ? `"${pendingDelete.nama}" akan dihapus permanen dari daftar kekayaan bersihmu.`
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
            await deleteAsset(pendingDelete.id)
            setPendingDelete(null)
          } catch (err) {
            setDeleteError(err instanceof Error ? err.message : 'Gagal menghapus aset.')
          } finally {
            setDeleting(false)
          }
        }}
      />
    </div>
  )
}
