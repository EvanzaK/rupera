import React, { useState } from 'react'
import { motion } from 'motion/react'
import { Calendar, Plus, Trash2 } from 'lucide-react'
import { useCashly } from '../context/CashlyContext'
import { formatDateReadable, formatRupiah, formatRupiahInput, parseRupiahInput } from '../lib/format'
import { Goal } from '../types'
import { Modal } from '../components/Modal'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { MotionOrbButton, MotionRingChart, V3Icon3D } from '../components/MotionPrimitives'
import { STAGGER_CONTAINER, STAGGER_ITEM } from '../lib/motion'

export const GoalsPage: React.FC = () => {
  const { goals, addGoal, updateGoal, deleteGoal } = useCashly()
  const [modalOpen, setModalOpen] = useState(false)
  const [nama, setNama] = useState('')
  const [target, setTarget] = useState('')
  const [terkumpul, setTerkumpul] = useState('')
  const [tanggalTarget, setTanggalTarget] = useState('2028-12-31')
  const [topupGoalId, setTopupGoalId] = useState<string | null>(null)
  const [topupAmount, setTopupAmount] = useState('')
  const [topupSaving, setTopupSaving] = useState(false)
  const [topupError, setTopupError] = useState('')
  const [formError, setFormError] = useState('')
  const [saving, setSaving] = useState(false)
  const [pendingDelete, setPendingDelete] = useState<Goal | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState('')

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault()
    setFormError('')
    const tNum = parseRupiahInput(target)
    const kNum = parseRupiahInput(terkumpul)
    if (!nama.trim() || tNum <= 0) {
      setFormError('Isi nama goal dan target nominal lebih dari Rp0.')
      return
    }
    setSaving(true)
    try {
      await addGoal({
        nama: nama.trim(),
        ikon: 'Rp',
        target: tNum,
        terkumpul: kNum,
        tanggal_target: tanggalTarget,
      })
      setNama('')
      setTarget('')
      setTerkumpul('')
      setModalOpen(false)
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Gagal menyimpan goal.')
    } finally {
      setSaving(false)
    }
  }

  const handleTopup = async (goalId: string) => {
    const goal = goals.find((g) => g.id === goalId)
    const addNum = parseRupiahInput(topupAmount)
    if (!goal || addNum <= 0) {
      setTopupError('Masukkan nominal tambahan lebih dari Rp0.')
      return
    }
    setTopupError('')
    setTopupSaving(true)
    try {
      await updateGoal(goalId, { terkumpul: goal.terkumpul + addNum })
      setTopupGoalId(null)
      setTopupAmount('')
    } catch (err) {
      setTopupError(err instanceof Error ? err.message : 'Gagal menambah tabungan goal.')
    } finally {
      setTopupSaving(false)
    }
  }

  return (
    <div className="space-y-5 pb-6">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h1 className="font-heading text-[22px] font-bold text-white drop-shadow-[0_1px_6px_rgba(0,0,0,0.2)]">
            Goals
          </h1>
          <p className="text-xs text-white/80 mt-0.5">
            Target tabungan dan rencana jangka panjangmu
          </p>
        </div>
        <MotionOrbButton onClick={() => setModalOpen(true)} ariaLabel="Buat goal baru">
          <Plus className="w-5 h-5 stroke-[2.5]" aria-hidden="true" />
        </MotionOrbButton>
      </div>

      {goals.length === 0 ? (
        <div className="v3-glass-card p-7 text-center space-y-3">
          <p className="font-heading text-sm font-semibold text-cashly-ink">
            Belum ada goal tabungan
          </p>
          <p className="text-xs text-cashly-muted">
            Buat target dana darurat, liburan, atau DP rumah untuk melihat kebutuhan nabung per bulan.
          </p>
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="min-h-[42px] px-4 rounded-xl v3-btn-emerald text-white text-xs font-semibold"
          >
            Buat Goal Pertama
          </button>
        </div>
      ) : (
        <motion.div
          variants={STAGGER_CONTAINER}
          initial="hidden"
          animate="show"
          className="space-y-4"
        >
          {goals.map((g) => {
            const pct = g.target > 0 ? Math.min(100, Math.round((g.terkumpul / g.target) * 100)) : 0
            const remaining = Math.max(0, g.target - g.terkumpul)
            const monthsLeft = g.tanggal_target
              ? Math.max(
                  1,
                  Math.ceil(
                    (new Date(g.tanggal_target).getTime() - Date.now()) / (30 * 86_400_000)
                  )
                )
              : 12
            const monthlyRec = Math.ceil(remaining / monthsLeft)
            const lower = g.nama.toLowerCase()
            const gIcon = lower.includes('darurat')
              ? '/v3/abi.png'
              : lower.includes('rumah') || lower.includes('dp')
                ? '/v3/nav-home.png'
                : '/v3/3d-target.png'

            return (
              <motion.article key={g.id} variants={STAGGER_ITEM} className="v3-glass-card p-5 space-y-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-3">
                    <V3Icon3D src={gIcon} size={42} />
                    <div>
                      <h2 className="font-heading font-bold text-[15px] text-cashly-ink">
                        {g.nama}
                      </h2>
                      <div className="flex items-center gap-1 text-xs text-cashly-muted mt-0.5">
                        <Calendar className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Target {formatDateReadable(g.tanggal_target)}</span>
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setDeleteError('')
                      setPendingDelete(g)
                    }}
                    className="w-9 h-9 -mr-1.5 -mt-1 rounded-full text-cashly-muted hover:text-cashly-expense hover:bg-red-50 flex items-center justify-center transition-colors"
                    aria-label={`Hapus goal ${g.nama}`}
                  >
                    <Trash2 className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>

                <div className="flex items-center gap-4">
                  <MotionRingChart percent={pct} size={70} strokeWidth={6} />
                  <div className="flex-1 min-w-0">
                    <div className="font-num text-[19px] font-bold text-cashly-ink truncate">
                      {formatRupiah(g.terkumpul)}
                    </div>
                    <div className="font-num text-xs text-cashly-muted flex items-center gap-1">
                      <span>dari</span>
                      <span>{formatRupiah(g.target)}</span>
                    </div>
                    {remaining > 0 && (
                      <div className="text-xs text-[#047857] font-medium mt-1.5 flex items-center gap-1 flex-wrap">
                        <span>Perlu sisihkan</span>
                        <span className="font-num font-bold">{formatRupiah(monthlyRec)}</span>
                        <span>/bulan</span>
                      </div>
                    )}
                  </div>
                </div>

                {topupGoalId === g.id ? (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault()
                      void handleTopup(g.id)
                    }}
                    className="pt-3 border-t border-[#EDF2F5] space-y-2.5"
                  >
                    <div className="relative w-full min-w-0">
                      <span className="absolute left-3.5 top-1/2 -translate-y-1/2 font-num text-xs font-semibold text-cashly-muted pointer-events-none">
                        Rp
                      </span>
                      <input
                        aria-label={`Nominal tambahan untuk ${g.nama}`}
                        type="text"
                        inputMode="numeric"
                        placeholder="100.000"
                        autoFocus
                        value={topupAmount}
                        onChange={(e) => {
                          setTopupError('')
                          setTopupAmount(formatRupiahInput(e.target.value))
                        }}
                        className="block w-full min-w-0 max-w-full box-border h-[42px] pl-10 pr-3.5 rounded-xl border border-primary-300 bg-cashly-bg font-num font-semibold text-sm text-cashly-ink focus:border-primary-700 focus:bg-white focus:outline-none"
                      />
                    </div>
                    {topupError && (
                      <div
                        role="alert"
                        className="p-2.5 rounded-xl bg-red-50 border border-red-200 text-xs font-semibold text-cashly-expense"
                      >
                        {topupError}
                      </div>
                    )}
                    <div className="flex items-center gap-2">
                      <button
                        type="submit"
                        disabled={topupSaving || parseRupiahInput(topupAmount) <= 0}
                        className="flex-1 min-h-[42px] px-4 rounded-xl emerald-cta text-white text-xs font-semibold transition-opacity disabled:opacity-45"
                      >
                        {topupSaving ? 'Menyimpan...' : 'Simpan Tabungan'}
                      </button>
                      <button
                        type="button"
                        disabled={topupSaving}
                        onClick={() => {
                          setTopupGoalId(null)
                          setTopupAmount('')
                          setTopupError('')
                        }}
                        className="min-h-[42px] px-3.5 rounded-xl bg-cashly-bg hover:bg-[#E6EEF0] text-xs font-semibold text-cashly-muted transition-colors shrink-0"
                      >
                        Batal
                      </button>
                    </div>
                  </form>
                ) : (
                  <div className="pt-3 border-t border-[#EDF2F5] flex justify-end">
                    <button
                      type="button"
                      onClick={() => {
                        setTopupGoalId(g.id)
                        setTopupAmount('')
                        setTopupError('')
                      }}
                      className="h-9 px-3.5 rounded-full bg-primary-100 hover:bg-primary-200/70 text-xs font-semibold text-primary-700 transition-colors"
                    >
                      Tambah Tabungan
                    </button>
                  </div>
                )}
              </motion.article>
            )
          })}
        </motion.div>
      )}

      <Modal open={modalOpen} title="Buat Goal Baru" onClose={() => setModalOpen(false)}>
        <form onSubmit={handleAdd} className="space-y-3.5">
          <div>
            <label htmlFor="g-nama" className="block text-xs font-semibold text-cashly-muted mb-1">
              Nama goal
            </label>
            <input
              id="g-nama"
              type="text"
              required
              placeholder="Contoh: Dana Darurat, Liburan Bali"
              value={nama}
              onChange={(e) => setNama(e.target.value)}
              className="w-full h-[44px] px-3.5 rounded-xl border border-cashly-border bg-cashly-bg text-sm focus:border-primary-700 focus:bg-white"
            />
          </div>
          <div>
            <label htmlFor="g-target" className="block text-xs font-semibold text-cashly-muted mb-1">
              Target nominal (Rp)
            </label>
            <input
              id="g-target"
              type="text"
              inputMode="numeric"
              required
              value={target}
              onChange={(e) => setTarget(formatRupiahInput(e.target.value))}
              placeholder="50.000.000"
              className="w-full h-[44px] px-3.5 rounded-xl border border-cashly-border bg-cashly-bg font-num font-bold text-sm focus:border-primary-700 focus:bg-white"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="min-w-0">
              <label htmlFor="g-kumpul" className="block text-xs font-semibold text-cashly-muted mb-1">
                Sudah terkumpul
              </label>
              <input
                id="g-kumpul"
                type="text"
                inputMode="numeric"
                placeholder="0"
                value={terkumpul}
                onChange={(e) => setTerkumpul(formatRupiahInput(e.target.value))}
                className="block w-full min-w-0 max-w-full box-border h-[44px] px-3.5 rounded-xl border border-cashly-border bg-cashly-bg font-num text-sm focus:border-primary-700 focus:bg-white"
              />
            </div>
            <div className="min-w-0">
              <label htmlFor="g-tgl" className="block text-xs font-semibold text-cashly-muted mb-1">
                Target tanggal
              </label>
              <div className="relative w-full min-w-0 overflow-hidden rounded-xl">
                <input
                  id="g-tgl"
                  type="date"
                  value={tanggalTarget}
                  onChange={(e) => setTanggalTarget(e.target.value)}
                  className="date-input-field pl-3.5 pr-10 rounded-xl border border-cashly-border bg-cashly-bg text-sm text-cashly-ink focus:border-primary-700 focus:bg-white"
                />
                <Calendar
                  className="w-4 h-4 text-cashly-muted absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
              </div>
            </div>
          </div>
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
            {saving ? 'Menyimpan...' : 'Simpan Goal'}
          </button>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        title="Hapus Goal?"
        description={
          pendingDelete
            ? `Target "${pendingDelete.nama}" akan dihapus permanen. Transaksi di dompetmu tidak ikut terhapus.`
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
            await deleteGoal(pendingDelete.id)
            setPendingDelete(null)
          } catch (err) {
            setDeleteError(err instanceof Error ? err.message : 'Gagal menghapus goal.')
          } finally {
            setDeleting(false)
          }
        }}
      />
    </div>
  )
}
