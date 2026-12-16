import React, { useState } from 'react'
import { Link } from 'react-router-dom'
import { motion } from 'motion/react'
import { ArrowLeftRight, Eye, EyeOff, Pencil, Plus, Trash2 } from 'lucide-react'
import { useCashly } from '../context/CashlyContext'
import { Transaction, Wallet, WalletType } from '../types'
import { ManualTxModal } from '../components/ManualTxModal'
import { Modal } from '../components/Modal'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { PrivacyAmount } from '../components/PrivacyAmount'
import { TransactionDetailModal } from '../components/TransactionDetailModal'
import { CategoryBadgeIcon, WalletBadgeIcon } from '../components/BrandMark'
import { MotionOrbButton, V3Icon3D } from '../components/MotionPrimitives'
import { CALM_SPRING, SMOOTH_EASE, STAGGER_CONTAINER, STAGGER_ITEM, TAP_ICON, TAP_PRESS, TAP_SUBTLE } from '../lib/motion'
import {
  formatDateShortLabel,
  formatRupiah,
  formatRupiahInput,
  parseRupiahInput,
} from '../lib/format'

const TYPE_LABELS: Record<WalletType, string> = {
  bank: 'Bank',
  ewallet: 'E-Wallet',
  tunai: 'Kas fisik',
  kartu_kredit: 'Kartu Kredit',
}

function getWallet3DIcon(w: Wallet): string {
  const lower = w.nama.toLowerCase()
  if (w.parent_id || lower.includes('darurat') || lower.includes('tabung')) return '/v3/abi.png'
  if (w.tipe === 'ewallet') return '/v3/aia.png'
  if (w.tipe === 'tunai') return '/v3/3d-tx-tx-wallet.png'
  if (w.tipe === 'kartu_kredit') return '/v3/3d-rose-wallet.png'
  return '/v3/ico-bca.png'
}

export const WalletsPage: React.FC = () => {
  const {
    wallets,
    walletBalances,
    transactions,
    categories,
    profile,
    privacyMode,
    togglePrivacyMode,
    addWallet,
    updateWallet,
    deleteWallet,
    updateProfile,
  } = useCashly()

  const [modalOpen, setModalOpen] = useState(false)
  const [transferOpen, setTransferOpen] = useState(false)
  const [editing, setEditing] = useState<Wallet | null>(null)
  const [detailTx, setDetailTx] = useState<Transaction | null>(null)

  const [nama, setNama] = useState('')
  const [tipe, setTipe] = useState<WalletType>('bank')
  const [saldoAwal, setSaldoAwal] = useState('0')
  const [parentId, setParentId] = useState('')
  const [ikon, setIkon] = useState('Rp')
  const [saveError, setSaveError] = useState('')
  const [confirmDeleteWallet, setConfirmDeleteWallet] = useState<Wallet | null>(null)
  const [deletingWallet, setDeletingWallet] = useState(false)
  const [deleteWalletError, setDeleteWalletError] = useState('')
  const [saving, setSaving] = useState(false)

  const savingsWallets = wallets.filter((w) => w.tipe !== 'kartu_kredit')
  const creditWallets = wallets.filter((w) => w.tipe === 'kartu_kredit')
  const recentWalletTx = transactions.slice(0, 3)

  const openAdd = () => {
    setEditing(null)
    setNama('')
    setTipe('bank')
    setSaldoAwal('')
    setParentId('')
    setIkon('Rp')
    setSaveError('')
    setModalOpen(true)
  }

  const openEdit = (w: Wallet) => {
    setEditing(w)
    setNama(w.nama)
    setTipe(w.tipe)
    setSaldoAwal(w.saldo_awal === 0 ? '' : formatRupiahInput(w.saldo_awal, true))
    setParentId(w.parent_id || '')
    setIkon(w.ikon)
    setSaveError('')
    setModalOpen(true)
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaveError('')
    if (!nama.trim()) {
      setSaveError('Nama dompet tidak boleh kosong.')
      return
    }
    const num = parseRupiahInput(saldoAwal, true)

    setSaving(true)
    try {
      if (editing) {
        await updateWallet(editing.id, {
          nama: nama.trim(),
          tipe,
          saldo_awal: tipe === 'kartu_kredit' && num > 0 ? -num : num,
          parent_id: parentId || null,
          ikon,
        })
      } else {
        await addWallet({
          nama: nama.trim(),
          tipe,
          saldo_awal: tipe === 'kartu_kredit' && num > 0 ? -num : num,
          parent_id: parentId || null,
          ikon,
          warna: tipe === 'kartu_kredit' ? '#023938' : '#055A4B',
        })
      }
      setModalOpen(false)
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Gagal menyimpan dompet ke database.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="space-y-6 pb-6">
      {/* Header: White over Deep Emerald Cloud-Cleft top band (Exact FigCraft 02) */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <h1 className="font-heading text-[22px] font-bold text-white drop-shadow-[0_1px_6px_rgba(0,0,0,0.2)]">
            Dompet
          </h1>
          <motion.button
            type="button"
            whileTap={TAP_ICON}
            transition={CALM_SPRING}
            onClick={togglePrivacyMode}
            className="w-9 h-9 rounded-full flex items-center justify-center text-white/85 hover:text-white hover:bg-white/15 transition-colors"
            aria-label={privacyMode ? 'Tampilkan saldo dompet' : 'Sembunyikan saldo dompet'}
          >
            {privacyMode ? (
              <Eye className="w-[18px] h-[18px]" aria-hidden="true" />
            ) : (
              <EyeOff className="w-[18px] h-[18px]" aria-hidden="true" />
            )}
          </motion.button>
        </div>

        <div className="flex items-center gap-2">
          <motion.button
            type="button"
            whileTap={TAP_PRESS}
            transition={CALM_SPRING}
            onClick={() => setTransferOpen(true)}
            className="h-9 px-3.5 rounded-full bg-white/95 hover:bg-white text-[#045243] font-heading font-semibold text-xs shadow-[0_6px_16px_rgba(2,59,49,0.18)] inline-flex items-center gap-1.5"
          >
            <ArrowLeftRight className="w-3.5 h-3.5 text-[#056350]" aria-hidden="true" />
            Transfer
          </motion.button>
          <MotionOrbButton onClick={openAdd} ariaLabel="Tambah dompet baru">
            <Plus className="w-4 h-4 stroke-[2.5]" aria-hidden="true" />
          </MotionOrbButton>
        </div>
      </div>

      {/* Section 1: Daftar Dompet (2-col frosted glass grid matching FigCraft 02) */}
      <section className="space-y-3">
        <h2 className="font-heading text-[14.5px] font-bold text-white/95 px-0.5 drop-shadow-[0_1px_4px_rgba(0,0,0,0.16)]">
          Daftar Dompet
        </h2>

        {savingsWallets.length === 0 ? (
          <div className="v3-glass-card p-6 text-center space-y-2.5">
            <p className="font-heading text-sm font-semibold text-cashly-ink">
              Belum ada dompet tercatat
            </p>
            <p className="text-xs text-cashly-muted">
              Tambahkan rekening bank, e-wallet, atau kas tunai untuk mulai mencatat.
            </p>
            <button
              type="button"
              onClick={openAdd}
              className="min-h-[42px] px-4 rounded-xl v3-btn-emerald text-white text-xs font-semibold"
            >
              Tambah Dompet Pertama
            </button>
          </div>
        ) : (
          <motion.div
            variants={STAGGER_CONTAINER}
            initial="hidden"
            animate="show"
            className="grid grid-cols-2 gap-3.5"
          >
            {savingsWallets.map((w) => {
              const bal = walletBalances[w.id] || 0
              const isDefault = profile.dompet_default_id === w.id
              const parent = w.parent_id ? wallets.find((p) => p.id === w.parent_id) : null
              const subtitle = parent
                ? `Kantong ${parent.nama}`
                : isDefault
                  ? 'Utama'
                  : TYPE_LABELS[w.tipe]
              return (
                <motion.article
                  key={w.id}
                  variants={STAGGER_ITEM}
                  whileTap={{ ...TAP_SUBTLE, transition: { duration: 0.14 } }}
                  className="v3-glass-card p-4 relative flex flex-col items-center text-center"
                >
                  <button
                    type="button"
                    onClick={() => openEdit(w)}
                    className="absolute top-2.5 right-2.5 w-8 h-8 rounded-full text-cashly-muted hover:text-cashly-ink hover:bg-[#EDF7F3] flex items-center justify-center transition-colors"
                    aria-label={`Ubah dompet ${w.nama}`}
                  >
                    <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>

                  <V3Icon3D src={getWallet3DIcon(w)} size={48} />

                  <h3 className="mt-2.5 font-heading font-bold text-[13.5px] text-cashly-ink truncate max-w-full">
                    {w.nama}
                  </h3>
                  <p className="text-[11px] text-cashly-muted truncate max-w-full mt-0.5">
                    {subtitle}
                  </p>
                  <div
                    className={`mt-1.5 font-num text-[14px] font-bold ${
                      bal < 0 ? 'text-cashly-expense' : 'text-[#0F1B24]'
                    }`}
                  >
                    <PrivacyAmount amount={bal} hidden={privacyMode} size="md" />
                  </div>
                </motion.article>
              )
            })}
          </motion.div>
        )}
      </section>

      {/* Section 2: Kartu Kredit & Liabilitas (individual cards, ZERO combined total) */}
      <motion.section
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ ...SMOOTH_EASE, delay: 0.16 }}
        className="space-y-3"
      >
        <h2 className="font-heading text-[14px] font-semibold text-cashly-ink px-0.5">
          Kartu Kredit &amp; Liabilitas
        </h2>

        {creditWallets.length === 0 ? (
          <div className="cashly-card p-5 border-dashed text-xs text-cashly-muted text-center">
            Tidak ada kartu kredit terdaftar. Tambah kartu jika ingin memantau tagihan bulanan.
          </div>
        ) : (
          <div className="space-y-2.5">
            {creditWallets.map((w) => {
              const bal = walletBalances[w.id] || 0
              return (
                <div
                  key={w.id}
                  className="cashly-card p-4 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <WalletBadgeIcon tipe="kartu_kredit" nama={w.nama} size="md" />
                    <div className="min-w-0">
                      <div className="font-heading font-semibold text-[13.5px] text-cashly-ink truncate">
                        {w.nama}
                      </div>
                      <div className="text-[11.5px] text-cashly-muted">Tagihan berjalan</div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <span className="font-num text-[13.5px] font-semibold text-cashly-expense">
                      <PrivacyAmount amount={bal} hidden={privacyMode} size="md" />
                    </span>
                    <button
                      type="button"
                      onClick={() => openEdit(w)}
                      className="w-9 h-9 rounded-full text-cashly-muted hover:text-cashly-ink hover:bg-cashly-bg flex items-center justify-center transition-colors"
                      aria-label={`Ubah kartu ${w.nama}`}
                    >
                      <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </motion.section>

      {/* Section 3: Riwayat Singkat */}
      <motion.section
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ ...SMOOTH_EASE, delay: 0.22 }}
        className="space-y-3"
      >
        <div className="flex items-center justify-between px-0.5">
          <h2 className="font-heading text-[14px] font-semibold text-cashly-ink">
            Riwayat Singkat
          </h2>
          <Link
            to="/transaksi"
            className="text-xs font-semibold text-primary-700 hover:text-primary-900 hover:underline"
          >
            Lihat Semua
          </Link>
        </div>

        <div className="cashly-card px-4 py-1">
          {recentWalletTx.length === 0 ? (
            <p className="py-5 text-xs text-cashly-muted text-center">
              Belum ada aktivitas dompet tercatat.
            </p>
          ) : (
            <div className="divide-y divide-[#EDF2F5]">
              {recentWalletTx.map((tx) => {
                const cat = categories.find((c) => c.id === tx.category_id)
                const wal = wallets.find((w) => w.id === tx.wallet_id)
                const walTo = tx.wallet_tujuan_id
                  ? wallets.find((w) => w.id === tx.wallet_tujuan_id)
                  : null
                return (
                  <button
                    key={tx.id}
                    type="button"
                    onClick={() => setDetailTx(tx)}
                    className="w-full flex items-start justify-between gap-3 py-3.5 text-left hover:bg-[#F8FAFC]/80 -mx-1 px-1 rounded-xl transition-colors"
                  >
                    <div className="flex items-start gap-3 min-w-0 flex-1">
                      <CategoryBadgeIcon name={cat?.nama || tx.judul} tipe={tx.tipe} />
                      <div className="min-w-0 flex-1">
                        <div className="font-heading font-semibold text-[13.5px] text-cashly-ink leading-snug break-words">
                          {tx.judul}
                        </div>
                        <div className="text-[11.5px] text-cashly-muted leading-snug break-words mt-0.5">
                          {formatDateShortLabel(tx.tanggal)} ·{' '}
                          {tx.tipe === 'transfer'
                            ? `${wal?.nama || 'Dompet'} ke ${walTo?.nama || 'Dompet'}`
                            : wal?.nama || 'Dompet'}
                        </div>
                      </div>
                    </div>
                    <span
                      className={`font-num text-[13.5px] font-semibold shrink-0 pt-0.5 ${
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
                )
              })}
            </div>
          )}
        </div>
      </motion.section>

      <Modal
        open={modalOpen}
        title={editing ? 'Ubah Dompet' : 'Tambah Dompet atau Kantong'}
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={handleSave} className="space-y-3.5">
          <div>
            <label htmlFor="w-nama" className="block text-xs font-semibold text-cashly-muted mb-1">
              Nama dompet
            </label>
            <input
              id="w-nama"
              type="text"
              required
              placeholder="Contoh: Bank BCA, GoPay, Dana Darurat"
              value={nama}
              onChange={(e) => setNama(e.target.value)}
              className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-cashly-border bg-cashly-bg text-sm focus:border-primary-700 focus:bg-white"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="w-tipe" className="block text-xs font-semibold text-cashly-muted mb-1">
                Tipe
              </label>
              <select
                id="w-tipe"
                value={tipe}
                onChange={(e) => setTipe(e.target.value as WalletType)}
                className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-cashly-border bg-cashly-bg text-sm"
              >
                <option value="bank">Bank</option>
                <option value="ewallet">E-Wallet</option>
                <option value="tunai">Tunai</option>
                <option value="kartu_kredit">Kartu Kredit</option>
              </select>
            </div>
            <div>
              <label htmlFor="w-parent" className="block text-xs font-semibold text-cashly-muted mb-1">
                Kantong dari
              </label>
              <select
                id="w-parent"
                value={parentId}
                onChange={(e) => setParentId(e.target.value)}
                className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-cashly-border bg-cashly-bg text-sm"
              >
                <option value="">Dompet Utama</option>
                {savingsWallets
                  .filter((w) => w.id !== editing?.id)
                  .map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.nama}
                    </option>
                  ))}
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="w-saldo" className="block text-xs font-semibold text-cashly-muted mb-1">
              Saldo awal atau penyesuaian (Rp)
            </label>
            <div className="relative">
              <span className="absolute left-3.5 top-1/2 -translate-y-1/2 font-num font-semibold text-cashly-muted">
                Rp
              </span>
              <input
                id="w-saldo"
                type="text"
                inputMode={tipe === 'kartu_kredit' ? 'text' : 'numeric'}
                placeholder="0"
                value={saldoAwal}
                onChange={(e) => setSaldoAwal(formatRupiahInput(e.target.value, true))}
                className="w-full min-h-[46px] pl-11 pr-3.5 py-2 rounded-xl border border-cashly-border bg-cashly-bg font-num font-bold text-base text-cashly-ink focus:border-primary-700 focus:bg-white"
              />
            </div>
            <p className="text-[11px] text-cashly-muted mt-1">
              Untuk kartu kredit, masukkan angka negatif untuk tagihan berjalan (mis. -500.000).
            </p>
            {editing && (() => {
              const currentBal = walletBalances[editing.id] || 0
              const txMutation = currentBal - (Number(editing.saldo_awal) || 0)
              const draftInitial = parseRupiahInput(saldoAwal, true)
              const nextInitial = tipe === 'kartu_kredit' && draftInitial > 0 ? -draftInitial : draftInitial
              const previewBal = nextInitial + txMutation
              return (
                <div className="mt-2 p-2.5 rounded-xl bg-cashly-bg border border-[#EDF2F5] text-[11px] space-y-1">
                  <div className="flex justify-between text-cashly-muted">
                    <span>Mutasi transaksi tercatat</span>
                    <span className="font-num font-semibold text-cashly-ink">
                      {formatRupiah(txMutation, false, true)}
                    </span>
                  </div>
                  <div className="flex justify-between font-semibold text-primary-800">
                    <span>Estimasi saldo setelah disimpan</span>
                    <span className="font-num">{formatRupiah(previewBal)}</span>
                  </div>
                </div>
              )
            })()}
          </div>

          {editing && (
            <div className="flex items-center justify-between pt-1">
              <button
                type="button"
                onClick={async () => {
                  setSaveError('')
                  try {
                    await updateProfile({ dompet_default_id: editing.id })
                    setModalOpen(false)
                  } catch (err) {
                    setSaveError(err instanceof Error ? err.message : 'Gagal mengatur dompet default.')
                  }
                }}
                className="min-h-[44px] text-xs font-semibold text-primary-700 hover:underline"
              >
                Jadikan dompet default AI
              </button>
              <button
                type="button"
                onClick={() => {
                  setDeleteWalletError('')
                  setConfirmDeleteWallet(editing)
                }}
                className="min-h-[44px] px-2 text-xs font-semibold text-cashly-expense flex items-center gap-1"
              >
                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                Hapus
              </button>
            </div>
          )}

          {saveError && (
            <div
              role="alert"
              className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-semibold text-cashly-expense"
            >
              Gagal menyimpan: {saveError}
            </div>
          )}

          <button
            type="submit"
            disabled={saving}
            className="w-full min-h-[48px] rounded-[14px] emerald-cta text-white font-heading font-semibold text-sm transition-all disabled:opacity-50"
          >
            {saving ? 'Menyimpan...' : editing ? 'Simpan Perubahan' : 'Simpan Dompet'}
          </button>
        </form>
      </Modal>

      <ManualTxModal
        open={transferOpen}
        initialType="transfer"
        onClose={() => setTransferOpen(false)}
      />

      <TransactionDetailModal
        tx={detailTx}
        wallets={wallets}
        categories={categories}
        onClose={() => setDetailTx(null)}
      />

      <ConfirmDialog
        open={Boolean(confirmDeleteWallet)}
        title="Hapus Dompet?"
        description={
          confirmDeleteWallet
            ? `Dompet "${confirmDeleteWallet.nama}" akan dihapus permanen. Dompet yang masih memiliki riwayat transaksi tidak dapat dihapus.`
            : ''
        }
        confirmLabel="Ya, Hapus"
        loading={deletingWallet}
        error={deleteWalletError}
        onCancel={() => {
          setConfirmDeleteWallet(null)
          setDeleteWalletError('')
        }}
        onConfirm={async () => {
          if (!confirmDeleteWallet) return
          setDeletingWallet(true)
          setDeleteWalletError('')
          try {
            await deleteWallet(confirmDeleteWallet.id)
            setConfirmDeleteWallet(null)
            setModalOpen(false)
          } catch (err) {
            setDeleteWalletError(err instanceof Error ? err.message : 'Gagal menghapus dompet.')
          } finally {
            setDeletingWallet(false)
          }
        }}
      />
    </div>
  )
}
