import React, { useEffect, useState } from 'react'
import { Calendar, CheckCircle2, Plus, Trash2 } from 'lucide-react'
import { useCashly } from '../context/CashlyContext'
import {
  formatDateReadable,
  formatRupiah,
  formatRupiahInput,
  offsetDaysISO,
  parseRupiahInput,
} from '../lib/format'
import { DebtItem } from '../types'
import { Modal } from '../components/Modal'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { MotionOrbButton, MotionSegmentedTabs, V3Icon3D } from '../components/MotionPrimitives'

export const DebtsPage: React.FC = () => {
  const { debts, wallets, profile, addDebt, payDebt, deleteDebt } = useCashly()
  const [tab, setTab] = useState<'utang' | 'piutang'>('utang')
  const [modalOpen, setModalOpen] = useState(false)
  const [pihak, setPihak] = useState('')
  const [total, setTotal] = useState('')
  const [jatuhTempo, setJatuhTempo] = useState(offsetDaysISO(30))
  const [catatan, setCatatan] = useState('')

  const [payingId, setPayingId] = useState<string | null>(null)
  const [payAmount, setPayAmount] = useState('')
  const [payWalletId, setPayWalletId] = useState(profile.dompet_default_id || wallets[0]?.id || '')
  const [payError, setPayError] = useState('')
  const [formError, setFormError] = useState('')
  const [saving, setSaving] = useState(false)
  const [pendingDelete, setPendingDelete] = useState<DebtItem | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState('')

  useEffect(() => {
    if (!payWalletId || !wallets.some((w) => w.id === payWalletId)) {
      setPayWalletId(profile.dompet_default_id || wallets[0]?.id || '')
    }
  }, [wallets, profile.dompet_default_id, payWalletId])

  const list = debts.filter((d) => d.arah === tab)
  const totalRemaining = list.filter((d) => !d.lunas).reduce((s, d) => s + d.sisa, 0)

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault()
    setFormError('')
    const num = parseRupiahInput(total)
    if (!pihak.trim() || num <= 0) {
      setFormError('Isi nama pihak dan total nominal lebih dari Rp0.')
      return
    }
    setSaving(true)
    try {
      await addDebt({
        pihak: pihak.trim(),
        arah: tab,
        total: num,
        sisa: num,
        jatuh_tempo: jatuhTempo,
        catatan: catatan.trim(),
        lunas: false,
      })
      setPihak('')
      setTotal('')
      setCatatan('')
      setModalOpen(false)
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Gagal menyimpan catatan.')
    } finally {
      setSaving(false)
    }
  }

  const handlePay = async (id: string) => {
    setPayError('')
    const num = parseRupiahInput(payAmount)
    if (num <= 0) {
      setPayError('Masukkan nominal pembayaran lebih dari Rp0.')
      return
    }
    if (!payWalletId) {
      setPayError('Tambahkan minimal satu dompet dulu di menu Dompet.')
      return
    }
    try {
      await payDebt(id, num, payWalletId)
      setPayingId(null)
      setPayAmount('')
    } catch (err) {
      setPayError(err instanceof Error ? err.message : 'Gagal mencatat pembayaran.')
    }
  }

  return (
    <div className="space-y-5 pb-6">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h1 className="font-heading text-[22px] font-bold text-white drop-shadow-[0_1px_6px_rgba(0,0,0,0.2)]">
            Utang &amp; Piutang
          </h1>
          <p className="text-xs text-white/80 mt-0.5">
            Pembayaran cicilan otomatis tercatat ke daftar transaksi
          </p>
        </div>
        <MotionOrbButton onClick={() => setModalOpen(true)} ariaLabel={`Tambah ${tab}`}>
          <Plus className="w-5 h-5 stroke-[2.5]" aria-hidden="true" />
        </MotionOrbButton>
      </div>

      {/* Motion layoutId Segmented Pill Tabs matching FigCraft 07 */}
      <MotionSegmentedTabs
        options={[
          { value: 'utang', label: 'Utang' },
          { value: 'piutang', label: 'Piutang' },
        ]}
        value={tab}
        onChange={setTab}
      />

      {/* Soft Pastel Summary Banner Card with 3D Wallet Icon */}
      <div
        className={`rounded-[22px] p-5 flex items-center justify-between gap-3 border shadow-[0_8px_22px_rgba(3,71,56,0.06)] backdrop-blur-md ${
          tab === 'utang'
            ? 'bg-[#FFF1F2]/95 border-[#FFD8DD]'
            : 'bg-[#E6F7F1]/95 border-[#CBECE1]'
        }`}
      >
        <div>
          <span className={`text-xs font-medium ${tab === 'utang' ? 'text-[#9B3A46]' : 'text-[#056350]'}`}>
            {tab === 'utang' ? 'Total Utang' : 'Total Piutang'}
          </span>
          <div className="font-num text-[24px] font-bold mt-0.5 text-[#0F1B24]">
            {formatRupiah(totalRemaining)}
          </div>
        </div>
        <V3Icon3D src={tab === 'utang' ? '/v3/3d-rose-wallet.png' : '/v3/3d-tx-tx-wallet.png'} size={48} />
      </div>

      <div className="space-y-3">
        {list.length === 0 ? (
          <div className="cashly-card p-7 text-center space-y-2.5">
            <p className="font-heading text-sm font-semibold text-cashly-ink">
              Tidak ada catatan {tab}
            </p>
            <p className="text-xs text-cashly-muted">
              Tambahkan jika ingin melacak jatuh tempo dan riwayat cicilan.
            </p>
            <button
              type="button"
              onClick={() => setModalOpen(true)}
              className="min-h-[42px] px-4 rounded-xl emerald-cta text-white text-xs font-semibold"
            >
              Catat {tab === 'utang' ? 'Utang' : 'Piutang'}
            </button>
          </div>
        ) : (
          list.map((d) => {
            const paidPct = d.total > 0 ? Math.round(((d.total - d.sisa) / d.total) * 100) : 100
            return (
              <article key={d.id} className="cashly-card p-4 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-heading font-semibold text-sm text-cashly-ink flex items-center gap-2">
                      <span>{d.pihak}</span>
                      {d.lunas && (
                        <span className="text-[11px] px-2 py-0.5 rounded-full bg-primary-100 text-primary-700 inline-flex items-center gap-1">
                          <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                          Lunas
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-cashly-muted flex items-center gap-1 mt-0.5">
                      <Calendar className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Jatuh tempo {formatDateReadable(d.jatuh_tempo)}</span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setDeleteError('')
                      setPendingDelete(d)
                    }}
                    className="w-9 h-9 -mr-1.5 -mt-1 rounded-full text-cashly-muted hover:text-cashly-expense hover:bg-red-50 flex items-center justify-center transition-colors"
                    aria-label={`Hapus catatan ${d.pihak}`}
                  >
                    <Trash2 className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>

                <div className="flex items-center justify-between text-xs">
                  <span className="text-cashly-muted">Sisa tagihan</span>
                  <span className="font-num font-bold text-cashly-ink inline-flex items-center gap-1.5">
                    <span>{formatRupiah(d.sisa)}</span>
                    <span className="text-cashly-muted font-normal">/</span>
                    <span>{formatRupiah(d.total)}</span>
                  </span>
                </div>

                <div className="h-1.5 rounded-full bg-[#EDF2F5] overflow-hidden">
                  <div
                    className="h-full bg-primary-700 rounded-full"
                    style={{ width: `${paidPct}%` }}
                  />
                </div>

                {!d.lunas &&
                  (payingId === d.id ? (
                    <div className="pt-3 border-t border-[#EDF2F5] space-y-2.5">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <input
                          aria-label={`Nominal pembayaran ${d.pihak}`}
                          type="text"
                          inputMode="numeric"
                          placeholder="500.000"
                          value={payAmount}
                          onChange={(e) => setPayAmount(formatRupiahInput(e.target.value))}
                          className="w-full min-w-0 min-h-[42px] px-3 rounded-xl border border-primary-300 font-num text-xs"
                        />
                        <select
                          aria-label="Dompet pembayaran"
                          value={payWalletId}
                          onChange={(e) => setPayWalletId(e.target.value)}
                          className="w-full min-w-0 min-h-[42px] px-2.5 rounded-xl border border-cashly-border text-xs"
                        >
                          {wallets.length === 0 ? (
                            <option value="">Belum ada dompet</option>
                          ) : (
                            wallets.map((w) => (
                              <option key={w.id} value={w.id}>
                                {w.nama}
                              </option>
                            ))
                          )}
                        </select>
                      </div>
                      {payError && (
                        <div
                          role="alert"
                          className="p-2.5 rounded-xl bg-red-50 border border-red-200 text-xs font-semibold text-cashly-expense"
                        >
                          {payError}
                        </div>
                      )}
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => handlePay(d.id)}
                          className="flex-1 min-h-[42px] rounded-xl emerald-cta text-white text-xs font-semibold"
                        >
                          Konfirmasi Pembayaran
                        </button>
                        <button
                          type="button"
                          onClick={() => setPayingId(null)}
                          className="min-h-[42px] px-3 text-xs text-cashly-muted"
                        >
                          Batal
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex justify-end pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          setPayingId(d.id)
                          setPayAmount(formatRupiahInput(d.sisa))
                        }}
                        className="h-9 px-3.5 rounded-full bg-primary-100 hover:bg-primary-200/70 text-xs font-semibold text-primary-700 transition-colors"
                      >
                        Catat Pembayaran
                      </button>
                    </div>
                  ))}
              </article>
            )
          })
        )}
      </div>

      <Modal
        open={modalOpen}
        title={`Tambah ${tab === 'utang' ? 'Utang' : 'Piutang'}`}
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={handleAdd} className="space-y-3.5">
          <div>
            <label htmlFor="d-pihak" className="block text-xs font-semibold text-cashly-muted mb-1">
              Nama pihak atau cicilan
            </label>
            <input
              id="d-pihak"
              type="text"
              required
              placeholder="Contoh: Cicilan Laptop, Talangan Tiket"
              value={pihak}
              onChange={(e) => setPihak(e.target.value)}
              className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-cashly-border bg-cashly-bg text-sm"
            />
          </div>
          <div>
            <label htmlFor="d-total" className="block text-xs font-semibold text-cashly-muted mb-1">
              Total nominal (Rp)
            </label>
            <input
              id="d-total"
              type="text"
              inputMode="numeric"
              required
              placeholder="1.000.000"
              value={total}
              onChange={(e) => setTotal(formatRupiahInput(e.target.value))}
              className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-cashly-border bg-cashly-bg font-num font-bold"
            />
          </div>
          <div className="min-w-0">
            <label htmlFor="d-tempo" className="block text-xs font-semibold text-cashly-muted mb-1">
              Jatuh tempo
            </label>
            <div className="relative w-full min-w-0 overflow-hidden rounded-xl">
              <input
                id="d-tempo"
                type="date"
                value={jatuhTempo}
                onChange={(e) => setJatuhTempo(e.target.value)}
                className="date-input-field pl-3.5 pr-10 rounded-xl border border-cashly-border bg-cashly-bg text-sm text-cashly-ink focus:border-primary-700 focus:bg-white"
              />
              <Calendar
                className="w-4 h-4 text-cashly-muted absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
            </div>
          </div>
          <div>
            <label htmlFor="d-cat" className="block text-xs font-semibold text-cashly-muted mb-1">
              Catatan (opsional)
            </label>
            <input
              id="d-cat"
              type="text"
              placeholder="Detail tambahan"
              value={catatan}
              onChange={(e) => setCatatan(e.target.value)}
              className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-cashly-border bg-cashly-bg text-sm"
            />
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
            {saving ? 'Menyimpan...' : 'Simpan Catatan'}
          </button>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        title={`Hapus Catatan ${pendingDelete?.arah === 'piutang' ? 'Piutang' : 'Utang'}?`}
        description={
          pendingDelete
            ? `Catatan atas nama "${pendingDelete.pihak}" akan dihapus permanen.`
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
            await deleteDebt(pendingDelete.id)
            setPendingDelete(null)
          } catch (err) {
            setDeleteError(err instanceof Error ? err.message : 'Gagal menghapus catatan.')
          } finally {
            setDeleting(false)
          }
        }}
      />
    </div>
  )
}
