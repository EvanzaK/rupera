import React, { useEffect, useState } from 'react'
import { Calendar, Lightbulb, Play, Plus, Trash2 } from 'lucide-react'
import { useCashly } from '../context/CashlyContext'
import {
  formatDateReadable,
  formatRupiah,
  formatRupiahInput,
  getTodayISO,
  parseRupiahInput,
} from '../lib/format'
import { RecurringRule, TransactionType } from '../types'
import { Modal } from '../components/Modal'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { MotionOrbButton, V3Icon3D } from '../components/MotionPrimitives'

export const AutomationPage: React.FC = () => {
  const {
    recurringRules,
    wallets,
    categories,
    profile,
    addRecurring,
    toggleRecurring,
    runRecurringNow,
    deleteRecurring,
  } = useCashly()

  const [modalOpen, setModalOpen] = useState(false)
  const [nama, setNama] = useState('')
  const [tipe, setTipe] = useState<TransactionType>('keluar')
  const [nominal, setNominal] = useState('')
  const [walletId, setWalletId] = useState(profile.dompet_default_id || wallets[0]?.id || '')
  const [categoryId, setCategoryId] = useState(categories[0]?.id || '')
  const [frekuensi, setFrekuensi] = useState<'harian' | 'mingguan' | 'bulanan'>('bulanan')
  const [tanggalBerikutnya, setTanggalBerikutnya] = useState(getTodayISO())
  const [ranNotice, setRanNotice] = useState('')
  const [pageError, setPageError] = useState('')
  const [formError, setFormError] = useState('')
  const [saving, setSaving] = useState(false)
  const [pendingDelete, setPendingDelete] = useState<RecurringRule | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState('')

  const filteredCats = categories.filter((c) => c.tipe === (tipe === 'masuk' ? 'masuk' : 'keluar'))

  useEffect(() => {
    if (!walletId || !wallets.some((w) => w.id === walletId)) {
      setWalletId(profile.dompet_default_id || wallets[0]?.id || '')
    }
  }, [wallets, profile.dompet_default_id, walletId, modalOpen])

  useEffect(() => {
    if (filteredCats.length > 0 && !filteredCats.some((c) => c.id === categoryId)) {
      setCategoryId(filteredCats[0].id)
    }
  }, [tipe, categories, categoryId, filteredCats])

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault()
    setFormError('')
    const num = parseRupiahInput(nominal)
    if (!nama.trim()) {
      setFormError('Masukkan nama jadwal terlebih dahulu.')
      return
    }
    if (num <= 0) {
      setFormError('Nominal harus lebih dari Rp0.')
      return
    }
    if (!walletId) {
      setFormError('Tambahkan minimal satu dompet dulu di menu Dompet.')
      return
    }
    setSaving(true)
    try {
      await addRecurring({
        nama: nama.trim(),
        tipe,
        nominal: num,
        wallet_id: walletId,
        category_id: tipe === 'transfer' ? null : categoryId || null,
        frekuensi,
        tanggal_berikutnya: tanggalBerikutnya,
        aktif: true,
      })
      setNama('')
      setNominal('')
      setModalOpen(false)
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Gagal menyimpan automasi.')
    } finally {
      setSaving(false)
    }
  }

  const handleToggle = async (id: string) => {
    setPageError('')
    try {
      await toggleRecurring(id)
    } catch (err) {
      setPageError(err instanceof Error ? err.message : 'Gagal mengubah status automasi.')
    }
  }

  const handleRun = async (id: string, ruleName: string) => {
    setPageError('')
    try {
      await runRecurringNow(id)
      setRanNotice(`"${ruleName}" berhasil dicatat ke daftar Transaksi.`)
      setTimeout(() => setRanNotice(''), 3500)
    } catch (err) {
      setPageError(err instanceof Error ? err.message : 'Gagal mencatat transaksi automasi.')
    }
  }

  return (
    <div className="space-y-5 pb-6">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h1 className="font-heading text-[22px] font-bold text-white drop-shadow-[0_1px_6px_rgba(0,0,0,0.2)]">
            Automasi
          </h1>
          <p className="text-xs text-white/80 mt-0.5">
            Atur alokasi dan jadwal transaksi rutinmu
          </p>
        </div>
        <MotionOrbButton onClick={() => setModalOpen(true)} ariaLabel="Tambah jadwal automasi">
          <Plus className="w-5 h-5 stroke-[2.5]" aria-hidden="true" />
        </MotionOrbButton>
      </div>

      {ranNotice && (
        <div
          role="status"
          className="p-3 rounded-2xl bg-primary-50 border border-primary-200 text-xs font-semibold text-primary-700"
        >
          {ranNotice}
        </div>
      )}

      {pageError && (
        <div
          role="alert"
          className="p-3 rounded-2xl bg-red-50 border border-red-200 text-xs font-semibold text-cashly-expense"
        >
          {pageError}
        </div>
      )}

      {recurringRules.length === 0 ? (
        <div className="cashly-card p-7 text-center space-y-2.5">
          <p className="font-heading text-sm font-semibold text-cashly-ink">
            Belum ada aturan berulang
          </p>
          <p className="text-xs text-cashly-muted">
            Tambahkan jadwal rutin agar kamu tidak lupa mencatat gaji atau tagihan bulanan.
          </p>
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="min-h-[42px] px-4 rounded-xl emerald-cta text-white text-xs font-semibold"
          >
            Buat Automasi Pertama
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {recurringRules.map((rule) => {
            const wal = wallets.find((w) => w.id === rule.wallet_id)
            const cat = categories.find((c) => c.id === rule.category_id)
            return (
              <article
                key={rule.id}
                className={`cashly-card p-4 transition-opacity ${rule.aktif ? '' : 'opacity-65'}`}
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <V3Icon3D
                      src={rule.tipe === 'masuk' ? '/v3/3d-tx-tx-wallet.png' : '/v3/ri1.png'}
                      size={42}
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <h2 className="font-heading font-semibold text-[13.5px] text-cashly-ink truncate">
                          {rule.nama}
                        </h2>
                        <span className="text-[10.5px] font-semibold capitalize px-2 py-0.5 rounded-full bg-primary-100 text-primary-700">
                          {rule.frekuensi}
                        </span>
                      </div>
                      <div className="font-num text-xs font-semibold mt-0.5 text-cashly-muted">
                        <span
                          className={
                            rule.tipe === 'masuk' ? 'text-cashly-income' : 'text-cashly-ink'
                          }
                        >
                          {rule.tipe === 'masuk' ? '+' : ''}
                          {formatRupiah(rule.nominal)}
                        </span>
                        {' · '}
                        {wal?.nama}
                      </div>
                    </div>
                  </div>

                  {/* Clean Emerald Toggle Switch matching 07 - Automasi v2 */}
                  <button
                    type="button"
                    role="switch"
                    aria-checked={rule.aktif}
                    aria-label={`${rule.aktif ? 'Nonaktifkan' : 'Aktifkan'} ${rule.nama}`}
                    onClick={() => handleToggle(rule.id)}
                    className={`w-12 h-7 rounded-full p-0.5 flex items-center shrink-0 transition-colors ${
                      rule.aktif ? 'bg-primary-700' : 'bg-[#CBD5E1]'
                    }`}
                  >
                    <span
                      className={`w-6 h-6 rounded-full bg-white shadow-sm transition-transform ${
                        rule.aktif ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>

                <div className="flex items-center justify-between pt-3 mt-3 border-t border-[#EDF2F5]">
                  <div className="flex items-center gap-1.5 text-[11.5px] text-cashly-muted">
                    <Calendar className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Berikutnya {formatDateReadable(rule.tanggal_berikutnya)}</span>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setDeleteError('')
                        setPendingDelete(rule)
                      }}
                      className="w-9 h-9 rounded-full text-cashly-muted hover:text-cashly-expense hover:bg-red-50 flex items-center justify-center transition-colors"
                      aria-label={`Hapus automasi ${rule.nama}`}
                    >
                      <Trash2 className="w-4 h-4" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleRun(rule.id, rule.nama)}
                      className="h-9 px-3.5 rounded-full bg-primary-100 hover:bg-primary-200/70 text-primary-700 text-xs font-semibold flex items-center gap-1.5 transition-colors"
                    >
                      <Play className="w-3.5 h-3.5" aria-hidden="true" />
                      Catat
                    </button>
                  </div>
                </div>
              </article>
            )
          })}
        </div>
      )}

      {/* Soft Mint Info Tip matching 07 - Automasi v2 */}
      <div className="rounded-2xl bg-primary-100/80 border border-primary-200/60 p-4 flex items-start gap-3">
        <span className="w-9 h-9 rounded-full bg-white text-primary-700 flex items-center justify-center shrink-0">
          <Lightbulb className="w-4 h-4" aria-hidden="true" />
        </span>
        <p className="text-xs text-primary-900 leading-relaxed pt-0.5">
          Automasi membantu menjaga pencatatan gaji, tagihan rutin, dan alokasi tabunganmu tetap rapi setiap periode.
        </p>
      </div>

      <Modal open={modalOpen} title="Tambah Automasi" onClose={() => setModalOpen(false)}>
        <form onSubmit={handleAdd} className="space-y-3.5">
          <div>
            <label htmlFor="rec-nama" className="block text-xs font-semibold text-cashly-muted mb-1">
              Nama jadwal
            </label>
            <input
              id="rec-nama"
              type="text"
              required
              placeholder="Contoh: Bayar Kos, Langganan Wifi"
              value={nama}
              onChange={(e) => setNama(e.target.value)}
              className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-cashly-border bg-cashly-bg text-sm"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="rec-tipe" className="block text-xs font-semibold text-cashly-muted mb-1">
                Tipe
              </label>
              <select
                id="rec-tipe"
                value={tipe}
                onChange={(e) => setTipe(e.target.value as TransactionType)}
                className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-cashly-border bg-cashly-bg text-sm"
              >
                <option value="keluar">Pengeluaran</option>
                <option value="masuk">Pemasukan</option>
              </select>
            </div>
            <div>
              <label htmlFor="rec-freq" className="block text-xs font-semibold text-cashly-muted mb-1">
                Frekuensi
              </label>
              <select
                id="rec-freq"
                value={frekuensi}
                onChange={(e) => setFrekuensi(e.target.value as 'harian' | 'mingguan' | 'bulanan')}
                className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-cashly-border bg-cashly-bg text-sm"
              >
                <option value="harian">Harian</option>
                <option value="mingguan">Mingguan</option>
                <option value="bulanan">Bulanan</option>
              </select>
            </div>
          </div>
          <div>
            <label htmlFor="rec-nom" className="block text-xs font-semibold text-cashly-muted mb-1">
              Nominal (Rp)
            </label>
            <input
              id="rec-nom"
              type="text"
              inputMode="numeric"
              required
              placeholder="250.000"
              value={nominal}
              onChange={(e) => setNominal(formatRupiahInput(e.target.value))}
              className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-cashly-border bg-cashly-bg font-num font-bold"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="min-w-0">
              <label htmlFor="rec-wal" className="block text-xs font-semibold text-cashly-muted mb-1">
                Dompet
              </label>
              <select
                id="rec-wal"
                value={walletId}
                onChange={(e) => setWalletId(e.target.value)}
                className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-cashly-border bg-cashly-bg text-sm"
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
            <div className="min-w-0">
              <label htmlFor="rec-cat" className="block text-xs font-semibold text-cashly-muted mb-1">
                Kategori
              </label>
              <select
                id="rec-cat"
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-cashly-border bg-cashly-bg text-sm"
              >
                {filteredCats.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nama}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="min-w-0">
            <label htmlFor="rec-date" className="block text-xs font-semibold text-cashly-muted mb-1">
              Jadwal berikutnya
            </label>
            <div className="relative w-full min-w-0 overflow-hidden rounded-xl">
              <input
                id="rec-date"
                type="date"
                value={tanggalBerikutnya}
                onChange={(e) => setTanggalBerikutnya(e.target.value)}
                className="date-input-field pl-3.5 pr-10 rounded-xl border border-cashly-border bg-cashly-bg text-sm text-cashly-ink focus:border-primary-700 focus:bg-white"
              />
              <Calendar
                className="w-4 h-4 text-cashly-muted absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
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
            {saving ? 'Menyimpan...' : 'Simpan Automasi'}
          </button>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        title="Hapus Jadwal Automasi?"
        description={
          pendingDelete
            ? `Jadwal "${pendingDelete.nama}" akan dihapus. Transaksi yang sudah tercatat sebelumnya tetap tersimpan.`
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
            await deleteRecurring(pendingDelete.id)
            setPendingDelete(null)
          } catch (err) {
            setDeleteError(err instanceof Error ? err.message : 'Gagal menghapus automasi.')
          } finally {
            setDeleting(false)
          }
        }}
      />
    </div>
  )
}
