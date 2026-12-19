import React, { useEffect, useRef, useState } from 'react'
import {
  ChevronRight,
  Clock,
  Download,
  Lock,
  LogOut,
  Plus,
  Trash2,
  Type,
  Upload,
} from 'lucide-react'
import { useCashly } from '../context/CashlyContext'
import { RuperaBrandBadge } from '../components/BrandMark'
import { Modal } from '../components/Modal'
import { formatDateReadable, formatRupiah } from '../lib/format'
import { generateId } from '../lib/id'
import { isIOSDevice, isStandalonePWA } from '../lib/push'
import { usePwaInstall } from '../lib/pwaInstall'
import { CategoryGroup, ReportRangeOption, TextSizeOption } from '../types'

type ActiveSheet =
  | null
  | 'name'
  | 'period'
  | 'categories'
  | 'wallet'
  | 'aliases'
  | 'notifications'
  | 'pin'
  | 'devices'
  | 'password'
  | 'import'
  | 'backup'
  | 'trash'
  | 'delete_account'
  | 'feedback'
  | 'privacy_policy'
  | 'about'
  | 'logout'

const REPORT_RANGE_OPTIONS: Array<{ value: ReportRangeOption; label: string }> = [
  { value: 'mingguan', label: 'Minggu' },
  { value: 'bulanan', label: 'Bulan' },
  { value: 'tahunan', label: 'Tahun' },
]

const TEXT_SIZE_OPTIONS: Array<{ value: TextSizeOption; label: string }> = [
  { value: 'kecil', label: 'Kecil' },
  { value: 'normal', label: 'Normal' },
  { value: 'besar', label: 'Besar' },
]

const Profile3DIcon: React.FC<{ src: string }> = ({ src }) => (
  <img
    src={src}
    alt=""
    aria-hidden="true"
    draggable={false}
    className="w-9 h-9 object-contain shrink-0 drop-shadow-[0_4px_8px_rgba(5,99,80,0.16)]"
  />
)

function getDeviceInfo(): { browser: string; os: string } {
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent : ''
  const os = /iPhone|iPad|iPod/i.test(ua)
    ? 'iPhone / iOS'
    : /Android/i.test(ua)
      ? 'Android'
      : /Windows/i.test(ua)
        ? 'Windows'
        : /Mac OS/i.test(ua)
          ? 'macOS'
          : /Linux/i.test(ua)
            ? 'Linux'
            : 'Perangkat Web'
  const browser = /Edg/i.test(ua)
    ? 'Microsoft Edge'
    : /Chrome/i.test(ua)
      ? 'Chrome'
      : /Safari/i.test(ua)
        ? 'Safari'
        : /Firefox/i.test(ua)
          ? 'Firefox'
          : 'Browser'
  return { browser, os }
}

export const ProfilePage: React.FC = () => {
  const { canInstall, promptInstall } = usePwaInstall()
  const {
    mode,
    profile,
    wallets,
    categories,
    trashedTransactions,
    aiDailyUsed,
    aiDailyLimit,
    aiAliases,
    notificationPrefs,
    pushSubscribed,
    appPinEnabled,
    antiBoncosEnabled,
    setAntiBoncosEnabled,
    privacyMode,
    togglePrivacyMode,
    reportRange,
    setReportRange,
    updateProfile,
    setTextSize,
    addCategory,
    deleteCategory,
    saveAIAliases,
    saveNotificationPrefs,
    enableWebPush,
    disableWebPush,
    sendTestPush,
    enableAppPin,
    disableAppPin,
    signOutOtherDevices,
    updatePassword,
    exportTransactionsCSV,
    importTransactionsCSV,
    exportBackupJSON,
    restoreBackupJSON,
    restoreTransaction,
    permanentlyDeleteTransaction,
    emptyTrash,
    deleteAccount,
    submitFeedback,
    resetLocalData,
    clearToEmptyLocal,
    signOut,
  } = useCashly()

  const [sheet, setSheet] = useState<ActiveSheet>(null)
  const [saving, setSaving] = useState(false)
  const [sheetError, setSheetError] = useState('')
  const [feedbackBanner, setFeedbackBanner] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    null
  )

  // Sheet states
  const [namaInput, setNamaInput] = useState(profile.nama)
  const [periodeInput, setPeriodeInput] = useState(String(profile.awal_periode))

  // Categories
  const [catTab, setCatTab] = useState<'keluar' | 'masuk'>('keluar')
  const [newCatNama, setNewCatNama] = useState('')
  const [newCatIkon, setNewCatIkon] = useState('🏷️')
  const [newCatGroup, setNewCatGroup] = useState<Exclude<CategoryGroup, 'pemasukan'>>('kebutuhan')

  // AI Aliases
  const [aliasShort, setAliasShort] = useState('')
  const [aliasMeaning, setAliasMeaning] = useState('')

  // PIN
  const [pinInput, setPinInput] = useState('')
  const [pinConfirm, setPinConfirm] = useState('')

  // Password
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')

  // Import CSV & Restore JSON
  const csvFileRef = useRef<HTMLInputElement | null>(null)
  const jsonFileRef = useRef<HTMLInputElement | null>(null)
  const [csvText, setCsvText] = useState('')
  const [csvFileName, setCsvFileName] = useState('')
  const [csvPreviewRows, setCsvPreviewRows] = useState(0)

  // Delete account
  const [deleteConfirmText, setDeleteConfirmText] = useState('')

  // Feedback
  const [fbKategori, setFbKategori] = useState<'saran' | 'bug' | 'pertanyaan' | 'lainnya'>('saran')
  const [fbPesan, setFbPesan] = useState('')

  useEffect(() => {
    setNamaInput(profile.nama)
    setPeriodeInput(String(profile.awal_periode))
  }, [profile.nama, profile.awal_periode])

  const showToast = (type: 'ok' | 'err', text: string) => {
    setFeedbackBanner({ type, text })
    window.clearTimeout((window as unknown as { __cashlyProfileTimer?: number }).__cashlyProfileTimer)
    ;(window as unknown as { __cashlyProfileTimer?: number }).__cashlyProfileTimer =
      window.setTimeout(() => setFeedbackBanner(null), 3000)
  }

  const openSheet = (target: ActiveSheet) => {
    setSheetError('')
    if (target === 'name') setNamaInput(profile.nama)
    if (target === 'period') setPeriodeInput(String(profile.awal_periode))
    if (target === 'password') {
      setNewPassword('')
      setConfirmPassword('')
    }
    if (target === 'pin') {
      setPinInput('')
      setPinConfirm('')
    }
    if (target === 'aliases') {
      setAliasShort('')
      setAliasMeaning('')
    }
    if (target === 'import') {
      setCsvText('')
      setCsvFileName('')
      setCsvPreviewRows(0)
    }
    if (target === 'delete_account') setDeleteConfirmText('')
    if (target === 'feedback') {
      setFbKategori('saran')
      setFbPesan('')
    }
    setSheet(target)
  }

  const closeSheet = () => {
    if (saving) return
    setSheet(null)
    setSheetError('')
  }

  // ---- Handlers ----
  const handleSaveName = async (e: React.FormEvent) => {
    e.preventDefault()
    const clean = namaInput.trim()
    if (!clean) {
      setSheetError('Nama panggilan tidak boleh kosong.')
      return
    }
    setSaving(true)
    setSheetError('')
    try {
      await updateProfile({ nama: clean })
      setSheet(null)
      showToast('ok', 'Nama panggilan diperbarui.')
    } catch (err) {
      setSheetError(err instanceof Error ? err.message : 'Gagal memperbarui nama.')
    } finally {
      setSaving(false)
    }
  }

  const handleSavePeriod = async (e: React.FormEvent) => {
    e.preventDefault()
    const trimmed = periodeInput.trim()
    if (!trimmed) {
      setSheetError('Masukkan tanggal awal periode antara 1 sampai 28.')
      return
    }
    const parsed = Number(trimmed)
    if (!Number.isInteger(parsed) || parsed < 1 || parsed > 28) {
      setSheetError('Tanggal awal periode harus antara 1 sampai 28.')
      return
    }
    setSaving(true)
    setSheetError('')
    try {
      await updateProfile({ awal_periode: parsed })
      setSheet(null)
      showToast('ok', `Awal periode diatur ke tanggal ${parsed}.`)
    } catch (err) {
      setSheetError(err instanceof Error ? err.message : 'Gagal memperbarui awal periode.')
    } finally {
      setSaving(false)
    }
  }

  const handleAddCategory = async (e: React.FormEvent) => {
    e.preventDefault()
    const clean = newCatNama.trim()
    if (!clean) {
      setSheetError('Masukkan nama kategori terlebih dahulu.')
      return
    }
    setSaving(true)
    setSheetError('')
    try {
      await addCategory({
        nama: clean,
        ikon: newCatIkon.trim() || '🏷️',
        tipe: catTab,
        kelompok: catTab === 'masuk' ? 'pemasukan' : newCatGroup,
      })
      setNewCatNama('')
      setNewCatIkon('🏷️')
      showToast('ok', `Kategori "${clean}" ditambahkan.`)
    } catch (err) {
      setSheetError(err instanceof Error ? err.message : 'Gagal menambah kategori.')
    } finally {
      setSaving(false)
    }
  }

  const handleDeleteCategory = async (id: string, nama: string) => {
    setSaving(true)
    setSheetError('')
    try {
      await deleteCategory(id)
      showToast('ok', `Kategori "${nama}" dihapus.`)
    } catch (err) {
      setSheetError(err instanceof Error ? err.message : 'Gagal menghapus kategori.')
    } finally {
      setSaving(false)
    }
  }

  const handleSelectWallet = async (walletId: string | null) => {
    setSaving(true)
    setSheetError('')
    try {
      await updateProfile({ dompet_default_id: walletId })
      const pickedName = walletId
        ? wallets.find((w) => w.id === walletId)?.nama || 'Dompet dipilih'
        : 'Otomatis'
      setSheet(null)
      showToast('ok', `Dompet default AI: ${pickedName}.`)
    } catch (err) {
      setSheetError(err instanceof Error ? err.message : 'Gagal mengatur dompet default.')
    } finally {
      setSaving(false)
    }
  }

  const handleAddAlias = async (e: React.FormEvent) => {
    e.preventDefault()
    const s = aliasShort.trim()
    const m = aliasMeaning.trim()
    if (!s || !m) {
      setSheetError('Isi singkatan dan artinya terlebih dahulu.')
      return
    }
    if (aiAliases.length >= 30) {
      setSheetError('Maksimal 30 alias agar prompt AI tetap ringkas.')
      return
    }
    setSaving(true)
    setSheetError('')
    try {
      const next = [...aiAliases, { id: generateId(), singkatan: s, arti: m }]
      await saveAIAliases(next)
      setAliasShort('')
      setAliasMeaning('')
      showToast('ok', `Alias "${s}" disimpan.`)
    } catch (err) {
      setSheetError(err instanceof Error ? err.message : 'Gagal menyimpan alias.')
    } finally {
      setSaving(false)
    }
  }

  const handleRemoveAlias = async (id: string) => {
    setSaving(true)
    setSheetError('')
    try {
      await saveAIAliases(aiAliases.filter((a) => a.id !== id))
    } catch (err) {
      setSheetError(err instanceof Error ? err.message : 'Gagal menghapus alias.')
    } finally {
      setSaving(false)
    }
  }

  const handleSelectTextSize = async (size: TextSizeOption) => {
    try {
      await setTextSize(size)
      const label = TEXT_SIZE_OPTIONS.find((o) => o.value === size)?.label || size
      showToast('ok', `Ukuran teks: ${label}.`)
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : 'Gagal mengubah ukuran teks.')
    }
  }

  const handleEnableWebPush = async () => {
    setSaving(true)
    setSheetError('')
    try {
      await enableWebPush()
      showToast('ok', 'Notifikasi Push aktif di perangkat ini.')
    } catch (err) {
      setSheetError(err instanceof Error ? err.message : 'Gagal mengaktifkan notifikasi push.')
    } finally {
      setSaving(false)
    }
  }

  const handleDisableWebPush = async () => {
    setSaving(true)
    setSheetError('')
    try {
      await disableWebPush()
      showToast('ok', 'Notifikasi Push dinonaktifkan di perangkat ini.')
    } catch (err) {
      setSheetError(err instanceof Error ? err.message : 'Gagal menonaktifkan notifikasi push.')
    } finally {
      setSaving(false)
    }
  }

  const handleSendTestPush = async () => {
    setSaving(true)
    setSheetError('')
    try {
      const res = await sendTestPush()
      if (res.sent > 0) {
        showToast('ok', 'Notifikasi uji dikirim! Cek banner atau Lock Screen HP-mu.')
      } else {
        setSheetError('Tidak ada perangkat yang menerima push. Coba aktifkan ulang notifikasi.')
      }
    } catch (err) {
      setSheetError(err instanceof Error ? err.message : 'Gagal mengirim notifikasi uji.')
    } finally {
      setSaving(false)
    }
  }

  const handleSavePin = async (e: React.FormEvent) => {
    e.preventDefault()
    const cleanPin = pinInput.replace(/\D/g, '')
    if (cleanPin.length !== 4 && cleanPin.length !== 6) {
      setSheetError('PIN harus terdiri dari 4 atau 6 angka.')
      return
    }
    if (cleanPin !== pinConfirm.replace(/\D/g, '')) {
      setSheetError('Konfirmasi PIN tidak cocok.')
      return
    }
    setSaving(true)
    setSheetError('')
    try {
      await enableAppPin(cleanPin)
      setSheet(null)
      showToast('ok', 'Kunci Aplikasi PIN diaktifkan di perangkat ini.')
    } catch (err) {
      setSheetError(err instanceof Error ? err.message : 'Gagal mengaktifkan PIN.')
    } finally {
      setSaving(false)
    }
  }

  const handleSignOutOthers = async () => {
    setSaving(true)
    setSheetError('')
    try {
      await signOutOtherDevices()
      setSheet(null)
      showToast('ok', 'Semua sesi di perangkat lain sudah dikeluarkan.')
    } catch (err) {
      setSheetError(err instanceof Error ? err.message : 'Gagal mengeluarkan perangkat lain.')
    } finally {
      setSaving(false)
    }
  }

  const handleSavePassword = async (e: React.FormEvent) => {
    e.preventDefault()
    setSheetError('')
    if (newPassword.length < 8) {
      setSheetError('Password baru minimal 8 karakter.')
      return
    }
    if (newPassword !== confirmPassword) {
      setSheetError('Konfirmasi password tidak cocok.')
      return
    }
    setSaving(true)
    try {
      const res = await updatePassword(newPassword)
      if (res.error) {
        setSheetError(res.error)
      } else {
        setSheet(null)
        showToast('ok', 'Password berhasil diperbarui.')
      }
    } finally {
      setSaving(false)
    }
  }

  const handleCsvFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setSheetError('')
    const file = e.target.files?.[0]
    if (!file) return
    const text = await file.text()
    const lineCount = Math.max(
      0,
      text
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean).length - 1
    )
    setCsvFileName(file.name)
    setCsvText(text)
    setCsvPreviewRows(lineCount)
  }

  const handleConfirmImportCsv = async () => {
    if (!csvText) {
      setSheetError('Pilih file CSV terlebih dahulu.')
      return
    }
    setSaving(true)
    setSheetError('')
    try {
      const res = await importTransactionsCSV(csvText)
      setSheet(null)
      showToast(
        'ok',
        `${res.imported} transaksi diimpor${res.skipped > 0 ? ` (${res.skipped} dilewati)` : ''}.`
      )
    } catch (err) {
      setSheetError(err instanceof Error ? err.message : 'Gagal mengimpor file CSV.')
    } finally {
      setSaving(false)
    }
  }

  const handleRestoreJsonFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setSheetError('')
    const file = e.target.files?.[0]
    if (!file) return
    setSaving(true)
    try {
      const text = await file.text()
      const res = await restoreBackupJSON(text)
      setSheet(null)
      showToast(
        'ok',
        `Pulihkan selesai: +${res.wallets} dompet, +${res.transactions} transaksi baru.`
      )
    } catch (err) {
      setSheetError(err instanceof Error ? err.message : 'Gagal memulihkan file backup.')
    } finally {
      setSaving(false)
      if (jsonFileRef.current) jsonFileRef.current.value = ''
    }
  }

  const handleDeleteAccount = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)
    setSheetError('')
    try {
      await deleteAccount(deleteConfirmText)
    } catch (err) {
      setSheetError(err instanceof Error ? err.message : 'Gagal menghapus akun.')
      setSaving(false)
    }
  }

  const handleSendFeedback = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)
    setSheetError('')
    try {
      await submitFeedback(fbKategori, fbPesan)
      setSheet(null)
      showToast('ok', 'Terima kasih! Masukanmu sudah terkirim.')
    } catch (err) {
      setSheetError(err instanceof Error ? err.message : 'Gagal mengirim masukan.')
    } finally {
      setSaving(false)
    }
  }

  const handleLogout = async () => {
    setSaving(true)
    try {
      await signOut()
    } finally {
      setSaving(false)
    }
  }

  const initials = (profile.nama || 'P').trim().slice(0, 2).toUpperCase()
  const activeWalletLabel =
    wallets.find((w) => w.id === profile.dompet_default_id)?.nama || 'Otomatis'
  const quotaPct = Math.min(100, Math.round((aiDailyUsed / Math.max(1, aiDailyLimit)) * 100))
  const notifActive =
    notificationPrefs.pengingatHarian ||
    notificationPrefs.pengingatUtang ||
    notificationPrefs.pengingatAutomasi
  const deviceInfo = getDeviceInfo()
  const filteredCats = categories.filter((c) => c.tipe === catTab)

  return (
    <div className="space-y-4 pb-8">
      {/* Page Title over Deep Emerald Cloud-Cleft top band (Exact FigCraft 14) */}
      <div>
        <h1 className="font-heading text-[22px] font-bold text-white drop-shadow-[0_1px_6px_rgba(0,0,0,0.2)]">
          Profil
        </h1>
        <p className="text-xs text-white/80 mt-0.5">Pengaturan akun dan preferensi keuangan</p>
      </div>

      {/* Compact Toast Feedback */}
      {feedbackBanner && (
        <div
          role={feedbackBanner.type === 'err' ? 'alert' : 'status'}
          className={`px-3.5 py-2.5 rounded-xl text-xs font-semibold border ${
            feedbackBanner.type === 'ok'
              ? 'bg-emerald-50 border-emerald-200 text-cashly-income'
              : 'bg-red-50 border-red-200 text-cashly-expense'
          }`}
        >
          {feedbackBanner.text}
        </div>
      )}

      {/* Rupera v3 Glass Profile Identity Card */}
      <section className="v3-glass-card p-4 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3.5 min-w-0">
          <div className="w-12 h-12 rounded-[16px] bg-gradient-to-br from-[#0E8F6E] via-[#056350] to-[#023930] border border-white/50 shadow-[0_6px_14px_rgba(5,99,80,0.25)] text-white flex items-center justify-center font-heading font-bold text-base shrink-0">
            {initials}
          </div>
          <div className="min-w-0">
            <div className="font-heading font-bold text-base text-cashly-ink leading-tight truncate">
              {profile.nama}
            </div>
            <div className="text-xs text-cashly-muted truncate mt-0.5">{profile.email}</div>
          </div>
        </div>
        <button
          type="button"
          onClick={() => openSheet('name')}
          className="h-9 px-4 rounded-full bg-[#E6F7F1] hover:bg-[#D5F3E8] border border-[#CBECE1] text-xs font-semibold text-[#045243] shrink-0 transition-colors"
        >
          Ubah
        </button>
      </section>

      {/* GROUP 1: KEUANGAN */}
      <section className="space-y-1.5">
        <h2 className="px-1 text-[11px] font-bold tracking-wider uppercase text-[#065244]">
          Keuangan
        </h2>
        <div className="cashly-card divide-y divide-[#EDF2F5] overflow-hidden">
          <button
            type="button"
            onClick={() => openSheet('period')}
            className="w-full min-h-[54px] px-3.5 py-2.5 flex items-center justify-between gap-3 hover:bg-[#F8FAFD] active:bg-primary-50 text-left transition-colors"
          >
            <span className="flex items-center gap-3 min-w-0">
              <Profile3DIcon src="/v3/3d-bar-stat-orb.png" />
              <span className="text-sm font-semibold text-primary-900 truncate">Awal Periode</span>
            </span>
            <span className="flex items-center gap-1 shrink-0">
              <span className="font-num text-xs font-semibold text-primary-500">
                Tgl {profile.awal_periode}
              </span>
              <ChevronRight className="w-4 h-4 text-[#8FA0B5]" aria-hidden="true" />
            </span>
          </button>

          <button
            type="button"
            onClick={() => openSheet('categories')}
            className="w-full min-h-[54px] px-3.5 py-2.5 flex items-center justify-between gap-3 hover:bg-[#F8FAFD] active:bg-primary-50 text-left transition-colors"
          >
            <span className="flex items-center gap-3 min-w-0">
              <Profile3DIcon src="/v3/3d-lainnya.png" />
              <span className="text-sm font-semibold text-primary-900 truncate">Kategori</span>
            </span>
            <span className="flex items-center gap-1 shrink-0">
              <span className="font-num text-xs font-semibold text-cashly-muted">
                {categories.length}
              </span>
              <ChevronRight className="w-4 h-4 text-[#8FA0B5]" aria-hidden="true" />
            </span>
          </button>

          <div className="min-h-[54px] px-3.5 py-2.5 flex items-center justify-between gap-2">
            <span className="flex items-center gap-3 min-w-0">
              <Profile3DIcon src="/v3/3d-trend-top.png" />
              <span className="text-sm font-semibold text-primary-900 truncate">
                Rentang Laporan
              </span>
            </span>
            <div
              className="inline-flex p-0.5 rounded-xl bg-cashly-bg border border-cashly-border shrink-0"
              role="group"
              aria-label="Rentang laporan"
            >
              {REPORT_RANGE_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  aria-pressed={reportRange === opt.value}
                  onClick={() => {
                    setReportRange(opt.value)
                    showToast('ok', `Rentang laporan: ${opt.label}.`)
                  }}
                  className={`min-h-[34px] px-2.5 rounded-lg text-[11px] font-semibold transition-colors ${
                    reportRange === opt.value
                      ? 'bg-primary-900 text-white'
                      : 'text-cashly-muted hover:text-primary-900'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="min-h-[56px] px-3.5 py-2.5 flex items-center justify-between gap-3">
            <span className="flex items-center gap-3 min-w-0">
              <Profile3DIcon src="/v3/abi.png" />
              <span className="min-w-0">
                <span className="block text-sm font-semibold text-primary-900 truncate">
                  Peringatan Anti Boncos
                </span>
                <span className="block text-[11px] text-cashly-muted truncate">
                  Ingatkan jika melebihi jatah harian &amp; anggaran
                </span>
              </span>
            </span>
            <button
              type="button"
              role="switch"
              aria-checked={antiBoncosEnabled}
              aria-label="Aktifkan peringatan anti boncos"
              onClick={() => {
                const next = !antiBoncosEnabled
                setAntiBoncosEnabled(next)
                showToast(
                  'ok',
                  next ? 'Peringatan Anti Boncos aktif.' : 'Peringatan Anti Boncos dimatikan.'
                )
              }}
              className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors ${
                antiBoncosEnabled ? 'bg-primary-700' : 'bg-[#CBD5E1]'
              }`}
            >
              <span
                className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${
                  antiBoncosEnabled ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </button>
          </div>
        </div>
      </section>

      {/* GROUP 2: AI ASSISTANT */}
      <section className="space-y-1.5">
        <h2 className="px-1 text-[11px] font-bold tracking-wider uppercase text-cashly-muted">
          AI Assistant
        </h2>
        <div className="cashly-card divide-y divide-[#EDF2F5] overflow-hidden">
          <button
            type="button"
            onClick={() => openSheet('wallet')}
            className="w-full min-h-[54px] px-3.5 py-2.5 flex items-center justify-between gap-3 hover:bg-[#F8FAFD] active:bg-primary-50 text-left transition-colors"
          >
            <span className="flex items-center gap-3 min-w-0">
              <Profile3DIcon src="/v3/3d-tx-tx-wallet.png" />
              <span className="text-sm font-semibold text-primary-900 truncate">
                Dompet Default AI
              </span>
            </span>
            <span className="flex items-center gap-1 shrink-0 max-w-[42%]">
              <span className="text-xs font-semibold text-primary-500 truncate">
                {activeWalletLabel}
              </span>
              <ChevronRight className="w-4 h-4 text-[#8FA0B5] shrink-0" aria-hidden="true" />
            </span>
          </button>

          <button
            type="button"
            onClick={() => openSheet('aliases')}
            className="w-full min-h-[54px] px-3.5 py-2.5 flex items-center justify-between gap-3 hover:bg-[#F8FAFD] active:bg-primary-50 text-left transition-colors"
          >
            <span className="flex items-center gap-3 min-w-0">
              <Profile3DIcon src="/v3/aia.png" />
              <span className="text-sm font-semibold text-primary-900 truncate">
                Alias &amp; Singkatan
              </span>
            </span>
            <span className="flex items-center gap-1 shrink-0">
              {aiAliases.length > 0 && (
                <span className="font-num text-xs font-semibold text-primary-500">
                  {aiAliases.length} alias
                </span>
              )}
              <ChevronRight className="w-4 h-4 text-[#8FA0B5]" aria-hidden="true" />
            </span>
          </button>

          <div className="px-3.5 py-3 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="text-cashly-muted font-medium">Kuota AI hari ini</span>
              <span className="font-num text-xs">
                <b className="font-bold text-primary-900">{aiDailyUsed}</b>{' '}
                <span className="text-cashly-muted">/ {aiDailyLimit} pesan</span>
              </span>
            </div>
            <div className="h-1.5 w-full rounded-full bg-primary-100 overflow-hidden">
              <div
                className={`h-full rounded-full transition-all ${
                  quotaPct >= 90 ? 'bg-cashly-expense' : 'bg-primary-500'
                }`}
                style={{ width: `${quotaPct}%` }}
              />
            </div>
          </div>
        </div>
      </section>

      {/* GROUP 3: NOTIFIKASI & TAMPILAN (Tema Terang saja) */}
      <section className="space-y-1.5">
        <h2 className="px-1 text-[11px] font-bold tracking-wider uppercase text-cashly-muted">
          Notifikasi &amp; Tampilan
        </h2>
        <div className="cashly-card divide-y divide-[#EDF2F5] overflow-hidden">
          <button
            type="button"
            onClick={() => openSheet('notifications')}
            className="w-full min-h-[54px] px-3.5 py-2.5 flex items-center justify-between gap-3 hover:bg-[#F8FAFD] active:bg-primary-50 text-left transition-colors"
          >
            <span className="flex items-center gap-3 min-w-0">
              <Profile3DIcon src="/v3/3d-glass-bell.png" />
              <span className="text-sm font-semibold text-primary-900 truncate">Notifikasi</span>
            </span>
            <span className="flex items-center gap-1 shrink-0">
              <span className="text-xs font-semibold text-primary-500">
                {pushSubscribed ? 'Push Aktif' : notifActive ? 'Aktif' : 'Nonaktif'}
              </span>
              <ChevronRight className="w-4 h-4 text-[#8FA0B5]" aria-hidden="true" />
            </span>
          </button>

          <div className="min-h-[54px] px-3.5 py-2.5 flex items-center justify-between gap-2">
            <span className="flex items-center gap-3 min-w-0">
              <Profile3DIcon src="/v3/3d-pie.png" />
              <span className="text-sm font-semibold text-primary-900 truncate">Ukuran Teks</span>
            </span>
            <div
              className="inline-flex p-0.5 rounded-xl bg-cashly-bg border border-cashly-border shrink-0"
              role="group"
              aria-label="Ukuran teks"
            >
              {TEXT_SIZE_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  aria-pressed={profile.ukuran_teks === opt.value}
                  onClick={() => handleSelectTextSize(opt.value)}
                  className={`min-h-[34px] px-2.5 rounded-lg text-[11px] font-semibold transition-colors ${
                    profile.ukuran_teks === opt.value
                      ? 'bg-primary-900 text-white'
                      : 'text-cashly-muted hover:text-primary-900'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="min-h-[56px] px-3.5 py-2.5 flex items-center justify-between gap-3">
            <span className="flex items-center gap-3 min-w-0">
              <Profile3DIcon src="/v3/abi.png" />
              <span className="min-w-0">
                <span className="block text-sm font-semibold text-primary-900 truncate">
                  Mode Privasi
                </span>
                <span className="block text-[11px] text-cashly-muted truncate">
                  Sembunyikan saldo utama, dompet, dan aset
                </span>
              </span>
            </span>
            <button
              type="button"
              role="switch"
              aria-checked={privacyMode}
              aria-label="Mode Privasi sembunyikan saldo utama, dompet, dan aset"
              onClick={togglePrivacyMode}
              className={`w-12 h-7 rounded-full p-0.5 flex items-center shrink-0 transition-colors ${
                privacyMode ? 'bg-primary-500' : 'bg-[#CBD5E1]'
              }`}
            >
              <span
                className={`w-6 h-6 rounded-full bg-white shadow-sm transition-transform ${
                  privacyMode ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>
        </div>
      </section>

      {/* GROUP 4: KEAMANAN */}
      <section className="space-y-1.5">
        <h2 className="px-1 text-[11px] font-bold tracking-wider uppercase text-cashly-muted">
          Keamanan
        </h2>
        <div className="cashly-card divide-y divide-[#EDF2F5] overflow-hidden">
          <button
            type="button"
            onClick={() => openSheet('pin')}
            className="w-full min-h-[54px] px-3.5 py-2.5 flex items-center justify-between gap-3 hover:bg-[#F8FAFD] active:bg-primary-50 text-left transition-colors"
          >
            <span className="flex items-center gap-3 min-w-0">
              <Profile3DIcon src="/v3/abi.png" />
              <span className="text-sm font-semibold text-primary-900 truncate">
                Kunci Aplikasi
              </span>
            </span>
            <span className="flex items-center gap-1 shrink-0">
              <span className="text-xs font-semibold text-primary-500">
                {appPinEnabled ? 'PIN' : 'Nonaktif'}
              </span>
              <ChevronRight className="w-4 h-4 text-[#8FA0B5]" aria-hidden="true" />
            </span>
          </button>

          <button
            type="button"
            onClick={() => openSheet('devices')}
            className="w-full min-h-[54px] px-3.5 py-2.5 flex items-center justify-between gap-3 hover:bg-[#F8FAFD] active:bg-primary-50 text-left transition-colors"
          >
            <span className="flex items-center gap-3 min-w-0">
              <Profile3DIcon src="/v3/3d-scan-struk.png" />
              <span className="text-sm font-semibold text-primary-900 truncate">
                Perangkat yang Login
              </span>
            </span>
            <ChevronRight className="w-4 h-4 text-[#8FA0B5] shrink-0" aria-hidden="true" />
          </button>

          {mode === 'supabase' && (
            <button
              type="button"
              onClick={() => openSheet('password')}
              className="w-full min-h-[54px] px-3.5 py-2.5 flex items-center justify-between gap-3 hover:bg-[#F8FAFD] active:bg-primary-50 text-left transition-colors"
            >
              <span className="flex items-center gap-3 min-w-0">
                <Profile3DIcon src="/v3/ri1.png" />
                <span className="text-sm font-semibold text-primary-900 truncate">
                  Ubah Password
                </span>
              </span>
              <ChevronRight className="w-4 h-4 text-[#8FA0B5] shrink-0" aria-hidden="true" />
            </button>
          )}
        </div>
      </section>

      {/* GROUP 5: DATA & AKUN */}
      <section className="space-y-1.5">
        <h2 className="px-1 text-[11px] font-bold tracking-wider uppercase text-cashly-muted">
          Data &amp; Akun
        </h2>
        <div className="cashly-card divide-y divide-[#EDF2F5] overflow-hidden">
          <button
            type="button"
            onClick={() => {
              exportTransactionsCSV()
              showToast('ok', 'File CSV transaksi berhasil diunduh.')
            }}
            className="w-full min-h-[54px] px-3.5 py-2.5 flex items-center justify-between gap-3 hover:bg-[#F8FAFD] active:bg-primary-50 text-left transition-colors"
          >
            <span className="flex items-center gap-3 min-w-0">
              <Profile3DIcon src="/v3/3d-transfer.png" />
              <span className="text-sm font-semibold text-primary-900 truncate">
                Ekspor Data (CSV)
              </span>
            </span>
            <ChevronRight className="w-4 h-4 text-[#8FA0B5] shrink-0" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={() => openSheet('import')}
            className="w-full min-h-[54px] px-3.5 py-2.5 flex items-center justify-between gap-3 hover:bg-[#F8FAFD] active:bg-primary-50 text-left transition-colors"
          >
            <span className="flex items-center gap-3 min-w-0">
              <Profile3DIcon src="/v3/3d-pemasukan.png" />
              <span className="text-sm font-semibold text-primary-900 truncate">Impor Data</span>
            </span>
            <ChevronRight className="w-4 h-4 text-[#8FA0B5] shrink-0" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={() => openSheet('backup')}
            className="w-full min-h-[54px] px-3.5 py-2.5 flex items-center justify-between gap-3 hover:bg-[#F8FAFD] active:bg-primary-50 text-left transition-colors"
          >
            <span className="flex items-center gap-3 min-w-0">
              <Profile3DIcon src="/v3/ico-bca.png" />
              <span className="text-sm font-semibold text-primary-900 truncate">
                Backup &amp; Pulihkan
              </span>
            </span>
            <ChevronRight className="w-4 h-4 text-[#8FA0B5] shrink-0" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={() => openSheet('trash')}
            className="w-full min-h-[54px] px-3.5 py-2.5 flex items-center justify-between gap-3 hover:bg-[#F8FAFD] active:bg-primary-50 text-left transition-colors"
          >
            <span className="flex items-center gap-3 min-w-0">
              <Profile3DIcon src="/v3/3d-rose-wallet.png" />
              <span className="text-sm font-semibold text-primary-900 truncate">Tempat Sampah</span>
            </span>
            <span className="flex items-center gap-1 shrink-0">
              <span className="font-num text-xs font-semibold text-primary-500">
                {trashedTransactions.length > 0 ? `${trashedTransactions.length} item` : '30 hari'}
              </span>
              <ChevronRight className="w-4 h-4 text-[#8FA0B5]" aria-hidden="true" />
            </span>
          </button>

          <button
            type="button"
            onClick={() => openSheet('delete_account')}
            className="w-full min-h-[54px] px-3.5 py-2.5 flex items-center justify-between gap-3 hover:bg-red-50/60 active:bg-red-50 text-left transition-colors"
          >
            <span className="flex items-center gap-3 min-w-0">
              <Profile3DIcon src="/v3/3d-pengeluaran.png" />
              <span className="text-sm font-semibold text-cashly-expense truncate">Hapus Akun</span>
            </span>
            <ChevronRight className="w-4 h-4 text-[#8FA0B5] shrink-0" aria-hidden="true" />
          </button>

          {mode === 'local' && (
            <>
              <button
                type="button"
                onClick={() => {
                  clearToEmptyLocal()
                  showToast('ok', 'Data lokal dikosongkan.')
                }}
                className="w-full min-h-[54px] px-3.5 py-2.5 flex items-center justify-between gap-3 hover:bg-[#F8FAFD] text-left transition-colors"
              >
                <span className="flex items-center gap-3 min-w-0">
                  <Profile3DIcon src="/v3/3d-pengeluaran.png" />
                  <span className="text-sm font-semibold text-primary-900 truncate">
                    Mulai Kosong (Lokal)
                  </span>
                </span>
                <ChevronRight className="w-4 h-4 text-[#8FA0B5]" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => {
                  resetLocalData()
                  showToast('ok', 'Data contoh dimuat ulang.')
                }}
                className="w-full min-h-[54px] px-3.5 py-2.5 flex items-center justify-between gap-3 hover:bg-[#F8FAFD] text-left transition-colors"
              >
                <span className="flex items-center gap-3 min-w-0">
                  <Profile3DIcon src="/v3/ai1.png" />
                  <span className="text-sm font-semibold text-primary-900 truncate">
                    Muat Data Contoh (Lokal)
                  </span>
                </span>
                <ChevronRight className="w-4 h-4 text-[#8FA0B5]" aria-hidden="true" />
              </button>
            </>
          )}
        </div>
      </section>

      {/* GROUP 6: BANTUAN */}
      <section className="space-y-1.5">
        <h2 className="px-1 text-[11px] font-bold tracking-wider uppercase text-cashly-muted">
          Bantuan
        </h2>
        <div className="cashly-card divide-y divide-[#EDF2F5] overflow-hidden">
          <button
            type="button"
            onClick={() => openSheet('feedback')}
            className="w-full min-h-[54px] px-3.5 py-2.5 flex items-center justify-between gap-3 hover:bg-[#F8FAFD] active:bg-primary-50 text-left transition-colors"
          >
            <span className="flex items-center gap-3 min-w-0">
              <Profile3DIcon src="/v3/3d-rupera-ai-mascot.png" />
              <span className="text-sm font-semibold text-primary-900 truncate">Kirim Masukan</span>
            </span>
            <ChevronRight className="w-4 h-4 text-[#8FA0B5] shrink-0" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={() => openSheet('privacy_policy')}
            className="w-full min-h-[54px] px-3.5 py-2.5 flex items-center justify-between gap-3 hover:bg-[#F8FAFD] active:bg-primary-50 text-left transition-colors"
          >
            <span className="flex items-center gap-3 min-w-0">
              <Profile3DIcon src="/v3/3d-target.png" />
              <span className="text-sm font-semibold text-primary-900 truncate">
                Kebijakan Privasi &amp; Syarat
              </span>
            </span>
            <ChevronRight className="w-4 h-4 text-[#8FA0B5] shrink-0" aria-hidden="true" />
          </button>

          {canInstall && (
            <button
              type="button"
              onClick={() => {
                promptInstall().catch(() => {})
              }}
              className="w-full min-h-[54px] px-3.5 py-2.5 flex items-center justify-between gap-3 hover:bg-[#F8FAFD] active:bg-primary-50 text-left transition-colors"
            >
              <span className="flex items-center gap-3 min-w-0">
                <Profile3DIcon src="/v3/3d-pemasukan.png" />
                <span className="text-sm font-semibold text-primary-900 truncate">
                  Pasang Aplikasi di Layar Utama
                </span>
              </span>
              <span className="flex items-center gap-1 shrink-0">
                <span className="text-xs font-semibold text-primary-700">Instal</span>
                <ChevronRight className="w-4 h-4 text-[#8FA0B5]" aria-hidden="true" />
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={() => openSheet('about')}
            className="w-full min-h-[54px] px-3.5 py-2.5 flex items-center justify-between gap-3 hover:bg-[#F8FAFD] active:bg-primary-50 text-left transition-colors"
          >
            <span className="flex items-center gap-3 min-w-0">
              <RuperaBrandBadge size="sm" />
              <span className="text-sm font-semibold text-primary-900 truncate">
                Tentang Rupera
              </span>
            </span>
            <span className="flex items-center gap-1 shrink-0">
              <span className="font-num text-xs font-semibold text-primary-700">v3.0</span>
              <ChevronRight className="w-4 h-4 text-[#8FA0B5]" aria-hidden="true" />
            </span>
          </button>
        </div>
      </section>

      {/* STANDALONE SOFT ROSE LOGOUT BUTTON matching 13 - Profil v2 */}
      <section className="pt-1">
        <button
          type="button"
          onClick={() => openSheet('logout')}
          className="w-full h-[50px] rounded-2xl bg-[#FEE2E2]/80 hover:bg-[#FEE2E2] active:bg-[#FECACA] text-cashly-expense font-heading font-semibold text-sm flex items-center justify-center gap-2 transition-colors"
        >
          <LogOut className="w-4 h-4" aria-hidden="true" />
          <span>Keluar</span>
        </button>
      </section>

      {/* ==================== MODALS ==================== */}

      {/* 1. Ubah Nama */}
      <Modal open={sheet === 'name'} title="Ubah Nama Panggilan" onClose={closeSheet}>
        <form onSubmit={handleSaveName} className="space-y-4">
          <div>
            <label htmlFor="sheet-nama" className="block text-xs font-semibold text-cashly-muted mb-1">
              Nama panggilan
            </label>
            <input
              id="sheet-nama"
              type="text"
              required
              autoFocus
              value={namaInput}
              onChange={(e) => setNamaInput(e.target.value)}
              placeholder="Contoh: Kevin"
              className="w-full h-[44px] px-3.5 rounded-xl border border-cashly-border bg-cashly-bg text-sm focus:border-primary-500 focus:bg-white"
            />
          </div>
          {sheetError && (
            <div role="alert" className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-semibold text-cashly-expense">
              {sheetError}
            </div>
          )}
          <button
            type="submit"
            disabled={saving}
            className="w-full min-h-[46px] rounded-xl bg-primary-500 hover:bg-primary-600 text-white text-sm font-semibold disabled:opacity-50"
          >
            {saving ? 'Menyimpan...' : 'Simpan Nama'}
          </button>
        </form>
      </Modal>

      {/* 2. Awal Periode */}
      <Modal open={sheet === 'period'} title="Awal Periode Keuangan" onClose={closeSheet}>
        <form onSubmit={handleSavePeriod} className="space-y-4">
          <div>
            <label htmlFor="sheet-period" className="block text-xs font-semibold text-cashly-muted mb-1">
              Tanggal mulai periode setiap bulan (1 sampai 28)
            </label>
            <input
              id="sheet-period"
              type="text"
              inputMode="numeric"
              pattern="[0-9]*"
              maxLength={2}
              autoComplete="off"
              placeholder="1 - 28"
              value={periodeInput}
              onChange={(e) => {
                const digits = e.target.value.replace(/\D/g, '').slice(0, 2)
                setPeriodeInput(digits)
                if (sheetError) setSheetError('')
              }}
              className="w-full h-[44px] px-3.5 rounded-xl border border-cashly-border bg-cashly-bg font-num text-sm font-bold focus:border-primary-500 focus:bg-white"
            />
            <p className="text-[11px] text-cashly-muted mt-1.5">
              Sesuaikan dengan tanggal gajian agar hitungan budget harian dan laporan bulanan tepat.
            </p>
          </div>
          {sheetError && (
            <div role="alert" className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-semibold text-cashly-expense">
              {sheetError}
            </div>
          )}
          <button
            type="submit"
            disabled={saving}
            className="w-full min-h-[46px] rounded-xl bg-primary-500 hover:bg-primary-600 text-white text-sm font-semibold disabled:opacity-50"
          >
            {saving ? 'Menyimpan...' : 'Simpan Periode'}
          </button>
        </form>
      </Modal>

      {/* 3. Kelola Kategori */}
      <Modal open={sheet === 'categories'} title="Kelola Kategori" onClose={closeSheet}>
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-cashly-bg border border-cashly-border">
            {(['keluar', 'masuk'] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => {
                  setCatTab(t)
                  setSheetError('')
                }}
                className={`min-h-[40px] rounded-lg text-xs font-semibold transition-colors ${
                  catTab === t ? 'bg-primary-900 text-white' : 'text-cashly-muted'
                }`}
              >
                {t === 'keluar' ? 'Pengeluaran' : 'Pemasukan'}
              </button>
            ))}
          </div>

          <form onSubmit={handleAddCategory} className="space-y-2.5 p-3 rounded-xl bg-cashly-bg border border-cashly-border">
            <div className="grid grid-cols-4 gap-2">
              <input
                aria-label="Simbol kategori"
                type="text"
                value={newCatIkon}
                onChange={(e) => setNewCatIkon(e.target.value)}
                className="h-[44px] px-2 rounded-xl border border-cashly-border bg-white text-center text-base"
              />
              <input
                aria-label="Nama kategori baru"
                type="text"
                value={newCatNama}
                onChange={(e) => setNewCatNama(e.target.value)}
                placeholder="Nama kategori baru"
                className="col-span-3 h-[44px] px-3 rounded-xl border border-cashly-border bg-white text-sm"
              />
            </div>
            {catTab === 'keluar' && (
              <select
                aria-label="Kelompok budget kategori"
                value={newCatGroup}
                onChange={(e) => setNewCatGroup(e.target.value as Exclude<CategoryGroup, 'pemasukan'>)}
                className="w-full h-[44px] px-3 rounded-xl border border-cashly-border bg-white text-sm"
              >
                <option value="kebutuhan">Kelompok: Kebutuhan</option>
                <option value="keinginan">Kelompok: Keinginan</option>
                <option value="tabungan">Kelompok: Tabungan</option>
              </select>
            )}
            <button
              type="submit"
              disabled={saving}
              className="w-full min-h-[44px] rounded-xl bg-primary-500 hover:bg-primary-600 text-white text-xs font-semibold flex items-center justify-center gap-1.5 disabled:opacity-50"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              Tambah Kategori
            </button>
          </form>

          {sheetError && (
            <div role="alert" className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-semibold text-cashly-expense">
              {sheetError}
            </div>
          )}

          <div className="max-h-60 overflow-y-auto divide-y divide-cashly-border border border-cashly-border rounded-xl">
            {filteredCats.map((c) => (
              <div key={c.id} className="px-3 py-2 flex items-center justify-between gap-2 bg-white">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="text-base" aria-hidden="true">{c.ikon}</span>
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-primary-900 truncate">{c.nama}</div>
                    <div className="text-[11px] text-cashly-muted capitalize">{c.kelompok}</div>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => handleDeleteCategory(c.id, c.nama)}
                  aria-label={`Hapus kategori ${c.nama}`}
                  className="min-w-[40px] min-h-[40px] rounded-lg text-cashly-muted hover:text-cashly-expense hover:bg-red-50 flex items-center justify-center"
                >
                  <Trash2 className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            ))}
          </div>
        </div>
      </Modal>

      {/* 4. Dompet Default AI */}
      <Modal open={sheet === 'wallet'} title="Dompet Default Chat AI" onClose={closeSheet}>
        <div className="space-y-2">
          <p className="text-xs text-cashly-muted mb-2">
            Dipakai otomatis ketika kamu mencatat transaksi lewat Chat AI tanpa menyebut nama dompet.
          </p>
          <button
            type="button"
            disabled={saving}
            onClick={() => handleSelectWallet(null)}
            className={`w-full min-h-[48px] px-3.5 rounded-xl border text-left flex items-center justify-between text-sm font-semibold ${
              !profile.dompet_default_id
                ? 'bg-primary-50 border-primary-300 text-primary-700'
                : 'bg-cashly-bg border-cashly-border text-primary-900'
            }`}
          >
            <span>Otomatis (dompet pertama)</span>
            {!profile.dompet_default_id && <span className="text-xs">Aktif</span>}
          </button>
          {wallets.map((w) => {
            const active = profile.dompet_default_id === w.id
            return (
              <button
                key={w.id}
                type="button"
                disabled={saving}
                onClick={() => handleSelectWallet(w.id)}
                className={`w-full min-h-[48px] px-3.5 rounded-xl border text-left flex items-center justify-between text-sm font-semibold ${
                  active
                    ? 'bg-primary-50 border-primary-300 text-primary-700'
                    : 'bg-cashly-bg border-cashly-border text-primary-900'
                }`}
              >
                <span className="truncate">{w.nama}</span>
                {active && <span className="text-xs">Aktif</span>}
              </button>
            )
          })}
          {sheetError && (
            <div role="alert" className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-semibold text-cashly-expense">
              {sheetError}
            </div>
          )}
        </div>
      </Modal>

      {/* 5. Alias & Singkatan AI */}
      <Modal open={sheet === 'aliases'} title="Alias & Singkatan Chat AI" onClose={closeSheet}>
        <div className="space-y-4">
          <p className="text-xs text-cashly-muted leading-relaxed">
            Ajari AI memahami singkatan kebiasaanmu, misalnya <b>gp</b> untuk <b>GoPay</b> atau <b>mkn</b> untuk <b>Makan &amp; Minum</b>.
          </p>
          <form onSubmit={handleAddAlias} className="space-y-2.5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <input
                aria-label="Singkatan"
                type="text"
                value={aliasShort}
                onChange={(e) => setAliasShort(e.target.value)}
                placeholder="Singkatan (mis. gp)"
                className="w-full h-[44px] px-3 rounded-xl border border-cashly-border bg-cashly-bg text-sm"
              />
              <input
                aria-label="Arti singkatan"
                type="text"
                value={aliasMeaning}
                onChange={(e) => setAliasMeaning(e.target.value)}
                placeholder="Arti (mis. GoPay)"
                className="w-full h-[44px] px-3 rounded-xl border border-cashly-border bg-cashly-bg text-sm"
              />
            </div>
            <button
              type="submit"
              disabled={saving}
              className="w-full min-h-[44px] rounded-xl bg-primary-500 hover:bg-primary-600 text-white text-xs font-semibold disabled:opacity-50"
            >
              Tambah Alias
            </button>
          </form>

          {sheetError && (
            <div role="alert" className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-semibold text-cashly-expense">
              {sheetError}
            </div>
          )}

          {aiAliases.length === 0 ? (
            <p className="text-xs text-cashly-muted text-center py-4 bg-cashly-bg rounded-xl border border-cashly-border">
              Belum ada alias tersimpan.
            </p>
          ) : (
            <div className="max-h-52 overflow-y-auto divide-y divide-cashly-border border border-cashly-border rounded-xl">
              {aiAliases.map((a) => (
                <div key={a.id} className="px-3 py-2 flex items-center justify-between gap-2 bg-white">
                  <div className="text-xs min-w-0">
                    <span className="font-bold text-primary-700 bg-primary-50 px-2 py-0.5 rounded-md">
                      {a.singkatan}
                    </span>
                    <span className="text-cashly-muted mx-1.5">=</span>
                    <span className="font-semibold text-primary-900">{a.arti}</span>
                  </div>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => handleRemoveAlias(a.id)}
                    aria-label={`Hapus alias ${a.singkatan}`}
                    className="min-w-[40px] min-h-[40px] rounded-lg text-cashly-muted hover:text-cashly-expense hover:bg-red-50 flex items-center justify-center"
                  >
                    <Trash2 className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </Modal>

      {/* 6. Notifikasi */}
      <Modal open={sheet === 'notifications'} title="Notifikasi Push (iPhone & Android)" onClose={closeSheet}>
        <div className="space-y-3.5">
          {/* Status perangkat & panduan iOS */}
          <div className="p-3 rounded-xl bg-cashly-bg border border-cashly-border flex items-center justify-between gap-2">
            <div>
              <div className="text-xs font-bold text-primary-900">Status Perangkat Ini</div>
              <div className="text-[11px] text-cashly-muted mt-0.5">
                {pushSubscribed
                  ? 'Terdaftar menerima push Lock Screen & suara sistem.'
                  : 'Belum terdaftar untuk notifikasi saat aplikasi tertutup.'}
              </div>
            </div>
            <span
              className={`px-2 py-1 rounded-md text-[11px] font-semibold shrink-0 border ${
                pushSubscribed
                  ? 'bg-emerald-50 border-emerald-200 text-cashly-income'
                  : 'bg-white border-cashly-border text-cashly-muted'
              }`}
            >
              {pushSubscribed ? 'Aktif' : 'Off'}
            </span>
          </div>

          {isIOSDevice() && !isStandalonePWA() && (
            <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-cashly-warning leading-relaxed">
              <b>Khusus iPhone:</b> Agar notifikasi Lock Screen &amp; suara bisa aktif, buka Rupera di Safari lalu pilih <b>Share &rarr; Add to Home Screen</b>, kemudian buka dari ikon Home Screen.
            </div>
          )}

          <label className="flex items-center justify-between gap-3 p-3 rounded-xl bg-cashly-bg border border-cashly-border">
            <div>
              <div className="text-sm font-semibold text-primary-900">Pengingat Catat Harian</div>
              <div className="text-xs text-cashly-muted">Kirim pengingat harian sesuai jam WIB</div>
            </div>
            <input
              type="checkbox"
              checked={notificationPrefs.pengingatHarian}
              onChange={(e) => {
                saveNotificationPrefs({
                  ...notificationPrefs,
                  pengingatHarian: e.target.checked,
                }).catch(() => {})
              }}
              className="w-5 h-5 accent-primary-500"
            />
          </label>

          {notificationPrefs.pengingatHarian && (
            <div className="min-w-0">
              <label htmlFor="notif-jam" className="block text-xs font-semibold text-cashly-muted mb-1">
                Jam pengingat harian (WIB)
              </label>
              <div className="relative w-full min-w-0 overflow-hidden rounded-xl">
                <input
                  id="notif-jam"
                  type="time"
                  value={notificationPrefs.jamPengingat}
                  onChange={(e) => {
                    saveNotificationPrefs({
                      ...notificationPrefs,
                      jamPengingat: e.target.value,
                    }).catch(() => {})
                  }}
                  className="date-input-field pl-3.5 pr-10 rounded-xl border border-cashly-border bg-cashly-bg text-sm text-primary-900 focus:border-primary-500 focus:bg-white"
                />
                <Clock
                  className="w-4 h-4 text-cashly-muted absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
              </div>
            </div>
          )}

          <label className="flex items-center justify-between gap-3 p-3 rounded-xl bg-cashly-bg border border-cashly-border">
            <div>
              <div className="text-sm font-semibold text-primary-900">Jatuh Tempo Utang</div>
              <div className="text-xs text-cashly-muted">Pengingat tagihan H-1 dan hari H (08:00 WIB)</div>
            </div>
            <input
              type="checkbox"
              checked={notificationPrefs.pengingatUtang}
              onChange={(e) => {
                saveNotificationPrefs({
                  ...notificationPrefs,
                  pengingatUtang: e.target.checked,
                }).catch(() => {})
              }}
              className="w-5 h-5 accent-primary-500"
            />
          </label>

          <label className="flex items-center justify-between gap-3 p-3 rounded-xl bg-cashly-bg border border-cashly-border">
            <div>
              <div className="text-sm font-semibold text-primary-900">Jadwal Automasi</div>
              <div className="text-xs text-cashly-muted">Pengingat transaksi rutin pada hari jadwal</div>
            </div>
            <input
              type="checkbox"
              checked={notificationPrefs.pengingatAutomasi}
              onChange={(e) => {
                saveNotificationPrefs({
                  ...notificationPrefs,
                  pengingatAutomasi: e.target.checked,
                }).catch(() => {})
              }}
              className="w-5 h-5 accent-primary-500"
            />
          </label>

          {sheetError && (
            <div role="alert" className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-semibold text-cashly-expense">
              {sheetError}
            </div>
          )}

          {!pushSubscribed ? (
            <button
              type="button"
              disabled={saving}
              onClick={handleEnableWebPush}
              className="w-full min-h-[46px] rounded-xl bg-primary-500 hover:bg-primary-600 text-white text-xs font-semibold disabled:opacity-50"
            >
              {saving ? 'Mendaftarkan Perangkat...' : 'Aktifkan Notifikasi Push di Perangkat Ini'}
            </button>
          ) : (
            <div className="space-y-2">
              <button
                type="button"
                disabled={saving}
                onClick={handleSendTestPush}
                className="w-full min-h-[46px] rounded-xl bg-primary-500 hover:bg-primary-600 text-white text-xs font-semibold disabled:opacity-50"
              >
                {saving ? 'Mengirim Uji Coba...' : 'Kirim Notifikasi Uji (Lock Screen)'}
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={handleDisableWebPush}
                className="w-full min-h-[42px] rounded-xl bg-cashly-bg border border-cashly-border text-cashly-muted hover:text-cashly-expense text-xs font-semibold disabled:opacity-50"
              >
                Nonaktifkan Push di Perangkat Ini
              </button>
            </div>
          )}
        </div>
      </Modal>

      {/* 7. Kunci Aplikasi (PIN) */}
      <Modal open={sheet === 'pin'} title="Kunci Aplikasi (PIN)" onClose={closeSheet}>
        <div className="space-y-4">
          <p className="text-xs text-cashly-muted leading-relaxed">
            {appPinEnabled
              ? 'Kunci PIN sedang aktif di perangkat ini. Kamu bisa mengganti PIN baru atau mematikannya.'
              : 'Tambahkan PIN 4 atau 6 digit untuk menjaga privasi layar saat aplikasi dibuka di perangkat ini.'}
          </p>

          <form onSubmit={handleSavePin} className="space-y-3">
            <div>
              <label htmlFor="pin-new" className="block text-xs font-semibold text-cashly-muted mb-1">
                {appPinEnabled ? 'PIN baru (4 atau 6 angka)' : 'Buat PIN (4 atau 6 angka)'}
              </label>
              <input
                id="pin-new"
                type="password"
                inputMode="numeric"
                maxLength={6}
                value={pinInput}
                onChange={(e) => setPinInput(e.target.value.replace(/\D/g, ''))}
                placeholder="Contoh: 1234"
                className="w-full h-[44px] px-3.5 rounded-xl border border-cashly-border bg-cashly-bg font-num text-sm tracking-widest"
              />
            </div>
            <div>
              <label htmlFor="pin-confirm" className="block text-xs font-semibold text-cashly-muted mb-1">
                Ulangi PIN
              </label>
              <input
                id="pin-confirm"
                type="password"
                inputMode="numeric"
                maxLength={6}
                value={pinConfirm}
                onChange={(e) => setPinConfirm(e.target.value.replace(/\D/g, ''))}
                placeholder="Ketik ulang PIN"
                className="w-full h-[44px] px-3.5 rounded-xl border border-cashly-border bg-cashly-bg font-num text-sm tracking-widest"
              />
            </div>

            {sheetError && (
              <div role="alert" className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-semibold text-cashly-expense">
                {sheetError}
              </div>
            )}

            <button
              type="submit"
              disabled={saving}
              className="w-full min-h-[46px] rounded-xl bg-primary-500 hover:bg-primary-600 text-white text-sm font-semibold disabled:opacity-50"
            >
              {saving ? 'Menyimpan...' : appPinEnabled ? 'Ubah PIN' : 'Aktifkan Kunci PIN'}
            </button>
          </form>

          {appPinEnabled && (
            <button
              type="button"
              onClick={() => {
                disableAppPin()
                setSheet(null)
                showToast('ok', 'Kunci Aplikasi PIN dinonaktifkan.')
              }}
              className="w-full min-h-[44px] rounded-xl bg-red-50 border border-red-200 text-cashly-expense text-xs font-semibold"
            >
              Matikan Kunci PIN
            </button>
          )}
        </div>
      </Modal>

      {/* 8. Perangkat yang Login */}
      <Modal open={sheet === 'devices'} title="Perangkat yang Login" onClose={closeSheet}>
        <div className="space-y-4">
          <div className="p-3.5 rounded-xl bg-cashly-bg border border-cashly-border flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="text-sm font-bold text-primary-900">
                {deviceInfo.os} ({deviceInfo.browser})
              </div>
              <div className="text-xs text-cashly-muted truncate mt-0.5">{profile.email}</div>
            </div>
            <span className="px-2 py-1 rounded-md bg-emerald-50 border border-emerald-200 text-[11px] font-semibold text-cashly-income shrink-0">
              Aktif sekarang
            </span>
          </div>

          <p className="text-xs text-cashly-muted leading-relaxed">
            Jika kamu pernah login di HP atau komputer lain dan lupa keluar, gunakan tombol di bawah untuk memutus semua sesi lain secara aman.
          </p>

          {sheetError && (
            <div role="alert" className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-semibold text-cashly-expense">
              {sheetError}
            </div>
          )}

          {mode === 'supabase' && (
            <button
              type="button"
              disabled={saving}
              onClick={handleSignOutOthers}
              className="w-full min-h-[46px] rounded-xl bg-primary-900 hover:bg-primary-800 text-white text-xs font-semibold disabled:opacity-50"
            >
              {saving ? 'Memproses...' : 'Keluar dari Semua Perangkat Lain'}
            </button>
          )}
        </div>
      </Modal>

      {/* 9. Ubah Password */}
      <Modal open={sheet === 'password'} title="Ubah Password" onClose={closeSheet}>
        <form onSubmit={handleSavePassword} className="space-y-3.5">
          <div>
            <label htmlFor="sheet-pw-new" className="block text-xs font-semibold text-cashly-muted mb-1">
              Password baru
            </label>
            <input
              id="sheet-pw-new"
              type="password"
              required
              placeholder="Minimal 8 karakter"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="w-full h-[44px] px-3.5 rounded-xl border border-cashly-border bg-cashly-bg text-sm focus:border-primary-500 focus:bg-white"
            />
          </div>
          <div>
            <label htmlFor="sheet-pw-confirm" className="block text-xs font-semibold text-cashly-muted mb-1">
              Ulangi password baru
            </label>
            <input
              id="sheet-pw-confirm"
              type="password"
              required
              placeholder="Ketik ulang password baru"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="w-full h-[44px] px-3.5 rounded-xl border border-cashly-border bg-cashly-bg text-sm focus:border-primary-500 focus:bg-white"
            />
          </div>
          {sheetError && (
            <div role="alert" className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-semibold text-cashly-expense">
              {sheetError}
            </div>
          )}
          <button
            type="submit"
            disabled={saving}
            className="w-full min-h-[46px] rounded-xl bg-primary-500 hover:bg-primary-600 text-white text-sm font-semibold disabled:opacity-50"
          >
            {saving ? 'Menyimpan...' : 'Simpan Password Baru'}
          </button>
        </form>
      </Modal>

      {/* 10. Impor Data CSV */}
      <Modal open={sheet === 'import'} title="Impor Data Transaksi (CSV)" onClose={closeSheet}>
        <div className="space-y-4">
          <p className="text-xs text-cashly-muted leading-relaxed">
            Pilih file CSV dengan format kolom ekspor Rupera (Tanggal, Tipe, Judul, Kategori, Dompet, Nominal, Sumber, Catatan).
          </p>
          <input
            ref={csvFileRef}
            type="file"
            accept=".csv,text/csv"
            onChange={handleCsvFileChange}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => csvFileRef.current?.click()}
            className="w-full min-h-[48px] px-4 rounded-xl bg-cashly-bg border border-dashed border-primary-300 text-primary-700 text-xs font-semibold flex items-center justify-center gap-2"
          >
            <Upload className="w-4 h-4" aria-hidden="true" />
            {csvFileName ? `${csvFileName} (${csvPreviewRows} baris)` : 'Pilih File CSV'}
          </button>

          {sheetError && (
            <div role="alert" className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-semibold text-cashly-expense">
              {sheetError}
            </div>
          )}

          <button
            type="button"
            disabled={!csvText || saving}
            onClick={handleConfirmImportCsv}
            className="w-full min-h-[46px] rounded-xl bg-primary-500 hover:bg-primary-600 text-white text-sm font-semibold disabled:opacity-40"
          >
            {saving ? 'Mengimpor...' : 'Mulai Impor Transaksi'}
          </button>
        </div>
      </Modal>

      {/* 11. Backup & Pulihkan JSON */}
      <Modal open={sheet === 'backup'} title="Backup & Pulihkan Data" onClose={closeSheet}>
        <div className="space-y-3.5">
          <p className="text-xs text-cashly-muted leading-relaxed">
            Simpan salinan cadangan penuh data akunmu dalam 1 file JSON, atau pulihkan dompet, alias AI, dan transaksi dari file backup sebelumnya.
          </p>

          <button
            type="button"
            onClick={() => {
              exportBackupJSON()
              showToast('ok', 'File backup JSON berhasil diunduh.')
            }}
            className="w-full min-h-[48px] px-4 rounded-xl bg-primary-500 hover:bg-primary-600 text-white text-xs font-semibold flex items-center justify-center gap-2"
          >
            <Download className="w-4 h-4" aria-hidden="true" />
            Unduh File Backup (.json)
          </button>

          <input
            ref={jsonFileRef}
            type="file"
            accept=".json,application/json"
            onChange={handleRestoreJsonFile}
            className="hidden"
          />
          <button
            type="button"
            disabled={saving}
            onClick={() => jsonFileRef.current?.click()}
            className="w-full min-h-[48px] px-4 rounded-xl bg-cashly-bg border border-cashly-border text-primary-900 text-xs font-semibold flex items-center justify-center gap-2 disabled:opacity-50"
          >
            <Upload className="w-4 h-4" aria-hidden="true" />
            {saving ? 'Memulihkan...' : 'Pulihkan dari File Backup (.json)'}
          </button>

          {sheetError && (
            <div role="alert" className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-semibold text-cashly-expense">
              {sheetError}
            </div>
          )}
        </div>
      </Modal>

      {/* 12. Tempat Sampah 30 Hari */}
      <Modal open={sheet === 'trash'} title="Tempat Sampah (30 Hari)" onClose={closeSheet}>
        <div className="space-y-3.5">
          <p className="text-xs text-cashly-muted">
            Transaksi yang dihapus disimpan sementara hingga 30 hari sebelum dibersihkan permanen.
          </p>

          {sheetError && (
            <div role="alert" className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-semibold text-cashly-expense">
              {sheetError}
            </div>
          )}

          {trashedTransactions.length === 0 ? (
            <p className="text-xs text-cashly-muted text-center py-6 bg-cashly-bg rounded-xl border border-cashly-border">
              Tempat sampah kosong.
            </p>
          ) : (
            <>
              <div className="max-h-64 overflow-y-auto divide-y divide-cashly-border border border-cashly-border rounded-xl">
                {trashedTransactions.map((tx) => {
                  const daysPassed = tx.deleted_at
                    ? Math.floor((Date.now() - new Date(tx.deleted_at).getTime()) / 86_400_000)
                    : 0
                  const daysLeft = Math.max(1, 30 - daysPassed)
                  return (
                    <div key={tx.id} className="p-3 bg-white flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-primary-900 truncate">{tx.judul}</div>
                        <div className="text-[11px] text-cashly-muted">
                          {formatDateReadable(tx.tanggal)} &middot; sisa {daysLeft} hari
                        </div>
                        <div className="font-num text-xs font-semibold text-primary-700 mt-0.5">
                          {formatRupiah(tx.nominal)}
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          disabled={saving}
                          onClick={async () => {
                            setSaving(true)
                            setSheetError('')
                            try {
                              await restoreTransaction(tx.id)
                              showToast('ok', `"${tx.judul}" berhasil dipulihkan.`)
                            } catch (err) {
                              setSheetError(err instanceof Error ? err.message : 'Gagal memulihkan.')
                            } finally {
                              setSaving(false)
                            }
                          }}
                          className="min-h-[36px] px-2.5 rounded-lg bg-primary-50 text-primary-700 text-xs font-semibold"
                        >
                          Pulihkan
                        </button>
                        <button
                          type="button"
                          disabled={saving}
                          onClick={async () => {
                            setSaving(true)
                            setSheetError('')
                            try {
                              await permanentlyDeleteTransaction(tx.id)
                            } catch (err) {
                              setSheetError(err instanceof Error ? err.message : 'Gagal menghapus.')
                            } finally {
                              setSaving(false)
                            }
                          }}
                          aria-label={`Hapus permanen ${tx.judul}`}
                          className="min-w-[36px] min-h-[36px] rounded-lg text-cashly-muted hover:text-cashly-expense hover:bg-red-50 flex items-center justify-center"
                        >
                          <Trash2 className="w-4 h-4" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  )
                })}
              </div>

              <button
                type="button"
                disabled={saving}
                onClick={async () => {
                  setSaving(true)
                  setSheetError('')
                  try {
                    await emptyTrash()
                    showToast('ok', 'Tempat sampah dikosongkan permanen.')
                  } catch (err) {
                    setSheetError(err instanceof Error ? err.message : 'Gagal mengosongkan.')
                  } finally {
                    setSaving(false)
                  }
                }}
                className="w-full min-h-[44px] rounded-xl bg-red-50 border border-red-200 text-cashly-expense text-xs font-semibold"
              >
                Kosongkan Tempat Sampah
              </button>
            </>
          )}
        </div>
      </Modal>

      {/* 13. Hapus Akun Permanen */}
      <Modal open={sheet === 'delete_account'} title="Hapus Akun Permanen?" onClose={closeSheet}>
        <form onSubmit={handleDeleteAccount} className="space-y-4">
          <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-cashly-expense leading-relaxed">
            Tindakan ini permanen dan tidak bisa dibatalkan. Seluruh dompet, transaksi, budget, goals, aset, dan akunmu akan terhapus selamanya.
          </div>
          <div>
            <label htmlFor="del-acc-confirm" className="block text-xs font-semibold text-cashly-muted mb-1">
              Ketik <b>HAPUS</b> untuk konfirmasi
            </label>
            <input
              id="del-acc-confirm"
              type="text"
              required
              value={deleteConfirmText}
              onChange={(e) => setDeleteConfirmText(e.target.value)}
              placeholder="HAPUS"
              className="w-full h-[44px] px-3.5 rounded-xl border border-cashly-border bg-cashly-bg text-sm font-bold uppercase"
            />
          </div>
          {sheetError && (
            <div role="alert" className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-semibold text-cashly-expense">
              {sheetError}
            </div>
          )}
          <button
            type="submit"
            disabled={saving || deleteConfirmText.trim().toUpperCase() !== 'HAPUS'}
            className="w-full min-h-[46px] rounded-xl bg-cashly-expense text-white text-sm font-bold disabled:opacity-40"
          >
            {saving ? 'Menghapus Akun...' : 'Hapus Akun Saya Selamanya'}
          </button>
        </form>
      </Modal>

      {/* 14. Kirim Masukan */}
      <Modal open={sheet === 'feedback'} title="Kirim Masukan" onClose={closeSheet}>
        <form onSubmit={handleSendFeedback} className="space-y-3.5">
          <div>
            <label htmlFor="fb-kat" className="block text-xs font-semibold text-cashly-muted mb-1">
              Jenis masukan
            </label>
            <select
              id="fb-kat"
              value={fbKategori}
              onChange={(e) =>
                setFbKategori(e.target.value as 'saran' | 'bug' | 'pertanyaan' | 'lainnya')
              }
              className="w-full h-[44px] px-3.5 rounded-xl border border-cashly-border bg-cashly-bg text-sm"
            >
              <option value="saran">Saran Fitur</option>
              <option value="bug">Laporkan Bug</option>
              <option value="pertanyaan">Pertanyaan</option>
              <option value="lainnya">Lainnya</option>
            </select>
          </div>
          <div>
            <label htmlFor="fb-msg" className="block text-xs font-semibold text-cashly-muted mb-1">
              Pesanmu
            </label>
            <textarea
              id="fb-msg"
              rows={4}
              required
              value={fbPesan}
              onChange={(e) => setFbPesan(e.target.value)}
              placeholder="Ceritakan saran atau kendala yang kamu temukan..."
              className="w-full p-3.5 rounded-xl border border-cashly-border bg-cashly-bg text-sm focus:border-primary-500 focus:bg-white"
            />
          </div>
          {sheetError && (
            <div role="alert" className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-semibold text-cashly-expense">
              {sheetError}
            </div>
          )}
          <button
            type="submit"
            disabled={saving}
            className="w-full min-h-[46px] rounded-xl bg-primary-500 hover:bg-primary-600 text-white text-sm font-semibold disabled:opacity-50"
          >
            {saving ? 'Mengirim...' : 'Kirim Masukan'}
          </button>
        </form>
      </Modal>

      {/* 15. Kebijakan Privasi & Syarat */}
      <Modal open={sheet === 'privacy_policy'} title="Kebijakan Privasi & Syarat" onClose={closeSheet}>
        <div className="space-y-3 text-xs text-primary-900 leading-relaxed">
          <p>
            <b>1. Kepemilikan Data:</b> Seluruh catatan keuangan, dompet, budget, dan aset adalah milikmu sepenuhnya. Kamu dapat mengekspor (CSV/JSON) atau menghapus akun kapan saja.
          </p>
          <p>
            <b>2. Keamanan &amp; Isolasi:</b> Komunikasi dilindungi enkripsi HTTPS dan data di database diproteksi Row Level Security (RLS) sehingga hanya akunmu yang dapat membaca atau mengubah datamu.
          </p>
          <p>
            <b>3. Privasi AI Assistant:</b> Pesan pencatatan diproses untuk mengekstrak draf transaksi dengan prinsip minimisasi data dan tidak digunakan untuk melatih model AI publik.
          </p>
          <p>
            <b>4. Ketentuan Penggunaan:</b> Rupera adalah alat bantu pencatatan keuangan pribadi dan tidak menggantikan nasihat finansial atau pajak profesional.
          </p>
        </div>
      </Modal>

      {/* 16. Tentang Rupera */}
      <Modal open={sheet === 'about'} title="Tentang Rupera." onClose={closeSheet}>
        <div className="space-y-3 text-xs text-primary-900 leading-relaxed">
          <div className="flex items-center gap-3 p-3 rounded-xl bg-cashly-bg border border-cashly-border">
            <RuperaBrandBadge size="sm" />
            <div>
              <div className="font-bold text-sm text-primary-900">Rupera. v3.0</div>
              <div className="text-cashly-muted">Asisten Pencatatan Keuangan Pribadi (PWA)</div>
            </div>
          </div>
          <p className="text-cashly-muted">
            Dirancang agar pencatatan pengeluaran, pengelolaan dompet, budget 50/30/20, goals, aset, dan laporan arus kas semudah mengirim chat sehari-hari.
          </p>
        </div>
      </Modal>

      {/* 17. Konfirmasi Keluar Akun */}
      <Modal open={sheet === 'logout'} title="Keluar dari Akun?" onClose={closeSheet}>
        <div className="space-y-4">
          <p className="text-sm text-primary-900 leading-relaxed">
            Kamu akan keluar dari akun <span className="font-semibold">{profile.email}</span>. Data keuanganmu tetap aman tersimpan di akunmu.
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={saving}
              onClick={closeSheet}
              className="flex-1 min-h-[44px] rounded-xl bg-cashly-bg border border-cashly-border text-sm font-semibold text-primary-900 disabled:opacity-50"
            >
              Batal
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={handleLogout}
              className="flex-1 min-h-[44px] rounded-xl bg-cashly-expense text-white text-sm font-bold disabled:opacity-50"
            >
              {saving ? 'Keluar...' : 'Ya, Keluar'}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  )
}
