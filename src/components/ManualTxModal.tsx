import React, { useEffect, useMemo, useRef, useState } from 'react'
import { Calendar } from 'lucide-react'
import { useCashly } from '../context/CashlyContext'
import { TransactionType } from '../types'
import { getTodayISO } from '../lib/format'
import { evaluateAntiBoncosWarnings } from '../lib/antiBoncos'
import { AntiBoncosBanner } from './AntiBoncosBanner'
import { Modal } from './Modal'

interface ManualTxModalProps {
  open: boolean
  initialType?: TransactionType
  initialNote?: string
  onClose: () => void
}

export const ManualTxModal: React.FC<ManualTxModalProps> = ({
  open,
  initialType = 'keluar',
  initialNote = '',
  onClose,
}) => {
  const {
    wallets,
    walletBalances,
    categories,
    budgets,
    transactions,
    goals,
    profile,
    antiBoncosEnabled,
    addTransaction,
  } = useCashly()
  const [tipe, setTipe] = useState<TransactionType>(initialType)
  const [nominal, setNominal] = useState('')
  const [judul, setJudul] = useState('')
  const [walletId, setWalletId] = useState('')
  const [walletTujuanId, setWalletTujuanId] = useState('')
  const [categoryId, setCategoryId] = useState('')
  const [goalId, setGoalId] = useState('')
  const [tanggal, setTanggal] = useState(getTodayISO())
  const [catatan, setCatatan] = useState(initialNote)
  const [errorMsg, setErrorMsg] = useState('')
  const [saving, setSaving] = useState(false)
  const wasOpenRef = useRef(false)
  const submittingRef = useRef(false)

  const filteredCats = categories.filter((c) => c.tipe === (tipe === 'masuk' ? 'masuk' : 'keluar'))

  const parsedNominal = parseInt(nominal.replace(/\D/g, ''), 10) || 0
  const antiBoncosWarnings = useMemo(
    () =>
      evaluateAntiBoncosWarnings({
        enabled: antiBoncosEnabled,
        tipe,
        nominal: parsedNominal,
        walletId,
        categoryId,
        wallets,
        walletBalances,
        categories,
        budgets,
        transactions,
        profile,
      }),
    [
      antiBoncosEnabled,
      tipe,
      parsedNominal,
      walletId,
      categoryId,
      wallets,
      walletBalances,
      categories,
      budgets,
      transactions,
      profile,
    ]
  )

  // Hanya inisialisasi ulang saat modal benar-benar baru dibuka (false -> true),
  // agar pembaruan array wallets di background tidak me-reset pilihan tipe/nominal user.
  useEffect(() => {
    if (open && !wasOpenRef.current) {
      setTipe(initialType)
      setCatatan(initialNote)
      setJudul(initialNote ? initialNote.slice(0, 40) : '')
      setNominal('')
      setErrorMsg('')
      setTanggal(getTodayISO())
      const validDefault =
        profile.dompet_default_id && wallets.some((w) => w.id === profile.dompet_default_id)
          ? profile.dompet_default_id
          : wallets[0]?.id || ''
      setWalletId(validDefault)
      const otherW = wallets.find((w) => w.id !== validDefault)?.id || validDefault
      setWalletTujuanId(otherW)
      setGoalId('')
    }
    wasOpenRef.current = open
  }, [open, initialType, initialNote, profile.dompet_default_id, wallets])

  // Pastikan walletId tetap menunjuk ke dompet yang ada jika daftar dompet baru termuat
  useEffect(() => {
    if (!open || wallets.length === 0) return
    if (!walletId || !wallets.some((w) => w.id === walletId)) {
      const validDefault =
        profile.dompet_default_id && wallets.some((w) => w.id === profile.dompet_default_id)
          ? profile.dompet_default_id
          : wallets[0].id
      setWalletId(validDefault)
    }
  }, [open, wallets, walletId, profile.dompet_default_id])

  useEffect(() => {
    if (filteredCats.length > 0 && !filteredCats.some((c) => c.id === categoryId)) {
      setCategoryId(filteredCats[0].id)
    }
  }, [tipe, categories, categoryId, filteredCats])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (submittingRef.current) return
    setErrorMsg('')
    const num = parseInt(nominal.replace(/\D/g, ''), 10)
    if (!num || num <= 0) {
      setErrorMsg('Masukkan nominal lebih dari Rp0.')
      return
    }
    if (!walletId || !wallets.some((w) => w.id === walletId)) {
      setErrorMsg('Pilih dompet yang valid atau tambahkan minimal satu dompet terlebih dahulu.')
      return
    }
    if (tipe === 'transfer' && (!walletTujuanId || walletTujuanId === walletId)) {
      setErrorMsg('Pilih dompet tujuan yang berbeda dari dompet asal.')
      return
    }

    submittingRef.current = true
    setSaving(true)
    try {
      const cat = categories.find((c) => c.id === categoryId)
      const targetWallet = wallets.find((w) => w.id === walletTujuanId)
      await addTransaction({
        tanggal,
        tipe,
        nominal: num,
        wallet_id: walletId,
        wallet_tujuan_id: tipe === 'transfer' ? walletTujuanId : null,
        category_id: tipe === 'transfer' ? null : categoryId || null,
        judul:
          judul.trim() ||
          (tipe === 'transfer'
            ? `Transfer ke ${targetWallet?.nama || 'Dompet'}`
            : cat?.nama || 'Transaksi'),
        catatan: catatan.trim(),
        sumber: 'manual',
        goal_id: goalId || null,
      })
      onClose()
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menyimpan transaksi ke database.')
    } finally {
      submittingRef.current = false
      setSaving(false)
    }
  }

  return (
    <Modal
      open={open}
      title={tipe === 'transfer' ? 'Transfer Antar Dompet' : 'Catat Transaksi'}
      onClose={onClose}
    >
      <div className="grid grid-cols-3 gap-1 bg-[#ECF5F1] p-1 rounded-[13px] mb-4">
        {(['keluar', 'masuk', 'transfer'] as TransactionType[]).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => {
              setTipe(t)
              setErrorMsg('')
            }}
            className={`min-h-[38px] rounded-[10px] text-[12.5px] transition-all ${
              tipe === t
                ? 'bg-white text-[#0F1B24] font-bold shadow-[0_2px_6px_rgba(3,71,56,0.08)]'
                : 'text-[#64748B] font-medium hover:text-[#0F1B24]'
            }`}
          >
            {t === 'keluar' ? 'Pengeluaran' : t === 'masuk' ? 'Pemasukan' : 'Transfer'}
          </button>
        ))}
      </div>

      <form onSubmit={handleSubmit} className="space-y-3.5" noValidate>
        <div>
          <label htmlFor="manual-nominal" className="block text-xs font-semibold text-cashly-muted mb-1">
            Nominal (Rupiah)
          </label>
          <div className="relative">
            <span className="absolute left-3.5 top-1/2 -translate-y-1/2 font-num font-semibold text-cashly-muted">
              Rp
            </span>
            <input
              id="manual-nominal"
              type="text"
              inputMode="numeric"
              required
              placeholder="50.000"
              value={nominal}
              onChange={(e) => {
                const digits = e.target.value.replace(/\D/g, '')
                setNominal(digits ? new Intl.NumberFormat('id-ID').format(Number(digits)) : '')
              }}
              className="w-full min-h-[48px] pl-11 pr-4 py-2.5 rounded-[13px] border border-[#CBDED7] bg-white font-num text-xl font-bold text-[#0F1B24] focus:border-[#057A5C]"
            />
          </div>
        </div>

        <div>
          <label htmlFor="manual-judul" className="block text-xs font-semibold text-cashly-muted mb-1">
            Keterangan singkat
          </label>
          <input
            id="manual-judul"
            type="text"
            placeholder={
              tipe === 'transfer' ? 'Contoh: Setor tunai ke BCA' : 'Contoh: Makan siang, Top up Flazz'
            }
            value={judul}
            onChange={(e) => setJudul(e.target.value)}
            className="w-full h-[44px] px-3.5 rounded-[13px] border border-[#D6E7E0] bg-white text-sm text-[#0F1B24] focus:border-[#057A5C]"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="min-w-0">
            <label htmlFor="manual-wallet" className="block text-xs font-semibold text-cashly-muted mb-1">
              {tipe === 'transfer' ? 'Dari dompet' : 'Dompet'}
            </label>
            <select
              id="manual-wallet"
              value={walletId}
              onChange={(e) => setWalletId(e.target.value)}
              className="block w-full min-w-0 max-w-full box-border h-[44px] px-3.5 rounded-xl border border-cashly-border bg-cashly-bg text-sm focus:border-primary-500 focus:bg-white"
            >
              {wallets.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.nama}
                </option>
              ))}
            </select>
          </div>

          {tipe === 'transfer' ? (
            <div className="min-w-0">
              <label htmlFor="manual-target" className="block text-xs font-semibold text-cashly-muted mb-1">
                Ke dompet
              </label>
              <select
                id="manual-target"
                value={walletTujuanId}
                onChange={(e) => setWalletTujuanId(e.target.value)}
                className="block w-full min-w-0 max-w-full box-border h-[44px] px-3.5 rounded-xl border border-cashly-border bg-cashly-bg text-sm focus:border-primary-500 focus:bg-white"
              >
                {wallets.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.nama}
                  </option>
                ))}
              </select>
            </div>
          ) : (
            <div className="min-w-0">
              <label htmlFor="manual-category" className="block text-xs font-semibold text-cashly-muted mb-1">
                Kategori
              </label>
              <select
                id="manual-category"
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="block w-full min-w-0 max-w-full box-border h-[44px] px-3.5 rounded-xl border border-cashly-border bg-cashly-bg text-sm focus:border-primary-500 focus:bg-white"
              >
                {filteredCats.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nama}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        <div
          className={`grid gap-3 ${
            tipe !== 'transfer' && goals.length > 0 ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-1'
          }`}
        >
          <div className="min-w-0">
            <label htmlFor="manual-date" className="block text-xs font-semibold text-cashly-muted mb-1">
              Tanggal
            </label>
            <div className="relative w-full min-w-0 overflow-hidden rounded-xl">
              <input
                id="manual-date"
                type="date"
                value={tanggal}
                onChange={(e) => setTanggal(e.target.value)}
                className="date-input-field pl-3.5 pr-10 rounded-xl border border-cashly-border bg-cashly-bg text-sm text-primary-900 focus:border-primary-500 focus:bg-white"
              />
              <Calendar
                className="w-4 h-4 text-cashly-muted absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
            </div>
          </div>
          {tipe !== 'transfer' && goals.length > 0 && (
            <div className="min-w-0">
              <label htmlFor="manual-goal" className="block text-xs font-semibold text-cashly-muted mb-1">
                Tautkan goal (opsional)
              </label>
              <select
                id="manual-goal"
                value={goalId}
                onChange={(e) => setGoalId(e.target.value)}
                className="block w-full min-w-0 max-w-full box-border h-[44px] px-3.5 rounded-xl border border-cashly-border bg-cashly-bg text-sm focus:border-primary-500 focus:bg-white"
              >
                <option value="">Tidak ada</option>
                {goals.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.nama}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        <div>
          <label htmlFor="manual-note" className="block text-xs font-semibold text-cashly-muted mb-1">
            Catatan tambahan (opsional)
          </label>
          <input
            id="manual-note"
            type="text"
            placeholder="Detail opsional"
            value={catatan}
            onChange={(e) => setCatatan(e.target.value)}
            className="w-full h-[44px] px-3.5 rounded-[13px] border border-[#D6E7E0] bg-white text-sm text-[#0F1B24] focus:border-[#057A5C]"
          />
        </div>

        <AntiBoncosBanner warnings={antiBoncosWarnings} />

        {errorMsg && (
          <div role="alert" className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-semibold text-cashly-expense">
            {errorMsg}
          </div>
        )}

        <button
          type="submit"
          disabled={saving}
          className="w-full min-h-[48px] rounded-[15px] v3-btn-emerald text-white font-heading font-semibold text-sm transition-all disabled:opacity-50"
        >
          {saving
            ? 'Menyimpan...'
            : antiBoncosWarnings.length > 0
              ? 'Tetap Simpan Transaksi'
              : tipe === 'keluar'
                ? 'Simpan Pengeluaran'
                : tipe === 'masuk'
                  ? 'Simpan Pemasukan'
                  : 'Simpan Transfer'}
        </button>
      </form>
    </Modal>
  )
}
