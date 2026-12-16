import React, { useEffect, useState } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { AnimatePresence, motion } from 'motion/react'
import {
  BookOpen,
  Info,
  MessageSquareText,
  PenLine,
  X,
} from 'lucide-react'
import { useCashly } from '../context/CashlyContext'
import { ManualTxModal } from './ManualTxModal'
import { ReceiptScanModal } from './ReceiptScanModal'
import { GuideModal } from './GuideModal'
import { CashlyLeafBadge } from './BrandMark'
import { registerOverlay, unregisterOverlay } from '../lib/systemBar'
import { TransactionType } from '../types'
import { CALM_SPRING, FADE_FAST, PAGE_TRANSITION, SHEET_SPRING, TAB_SPRING, TAP_ICON, TAP_PRESS } from '../lib/motion'

const NAV_TABS = [
  { to: '/', label: 'Beranda', icon: '/v3/nav-home.png', isHome: true, end: true },
  { to: '/dompet', label: 'Dompet', icon: '/v3/nav-wallet.png', isHome: false, end: false },
  { to: '/laporan', label: 'Laporan', icon: '/v3/nav-chart.png', isHome: false, end: false },
  { to: '/profil', label: 'Profil', icon: '/v3/nav-user.png', isHome: false, end: false },
] as const

export const Layout: React.FC = () => {
  const navigate = useNavigate()
  const location = useLocation()
  const { mode, clearToEmptyLocal } = useCashly()
  const [fabOpen, setFabOpen] = useState(false)
  const [guideOpen, setGuideOpen] = useState(false)
  const [infoOpen, setInfoOpen] = useState(false)
  const [manualOpen, setManualOpen] = useState(false)
  const [manualType, setManualType] = useState<TransactionType>('keluar')
  const [receiptOpen, setReceiptOpen] = useState(false)
  const [keyboardOpen, setKeyboardOpen] = useState(false)

  const isDashboard = location.pathname === '/'
  const isAiPage = location.pathname === '/ai'

  // Reset scroll & transient overlays cleanly on every route switch for instant iOS/mobile tap response
  useEffect(() => {
    setFabOpen(false)
    setInfoOpen(false)
    window.scrollTo(0, 0)
  }, [location.pathname])

  // Track mobile virtual keyboard via visualViewport so iOS keyboard never pushes bottom nav or leaves dark gap
  useEffect(() => {
    if (typeof window === 'undefined') return
    const root = document.documentElement

    const updateViewport = () => {
      const vv = window.visualViewport
      const activeEl = document.activeElement as HTMLElement | null
      const isTextInputFocused =
        activeEl != null &&
        (activeEl.tagName === 'INPUT' ||
          activeEl.tagName === 'TEXTAREA' ||
          activeEl.isContentEditable)
      const isMobileWidth = window.innerWidth < 768

      if (vv) {
        const heightDelta = window.innerHeight - vv.height
        const open = isMobileWidth && (heightDelta > 110 || (isAiPage && isTextInputFocused))
        setKeyboardOpen(open)
        if (open) {
          root.style.setProperty('--vvh', `${Math.round(vv.height)}px`)
          root.setAttribute('data-keyboard-open', 'true')
          if (isAiPage && window.scrollY > 0) {
            window.scrollTo(0, 0)
          }
        } else {
          root.style.removeProperty('--vvh')
          root.removeAttribute('data-keyboard-open')
        }
      } else {
        const open = isMobileWidth && isAiPage && isTextInputFocused
        setKeyboardOpen(open)
        if (open) root.setAttribute('data-keyboard-open', 'true')
        else root.removeAttribute('data-keyboard-open')
      }
    }

    const onFocusOut = () => {
      window.setTimeout(updateViewport, 120)
    }

    updateViewport()
    window.visualViewport?.addEventListener('resize', updateViewport)
    window.visualViewport?.addEventListener('scroll', updateViewport)
    window.addEventListener('focusin', updateViewport)
    window.addEventListener('focusout', onFocusOut)

    return () => {
      window.visualViewport?.removeEventListener('resize', updateViewport)
      window.visualViewport?.removeEventListener('scroll', updateViewport)
      window.removeEventListener('focusin', updateViewport)
      window.removeEventListener('focusout', onFocusOut)
      root.style.removeProperty('--vvh')
      root.removeAttribute('data-keyboard-open')
    }
  }, [isAiPage])

  useEffect(() => {
    if (!fabOpen) return
    registerOverlay()
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setFabOpen(false)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      unregisterOverlay()
    }
  }, [fabOpen])

  const openManual = (type: TransactionType) => {
    setFabOpen(false)
    setManualType(type)
    setManualOpen(true)
  }

  return (
    <div className="min-h-screen min-h-[100dvh] bg-[#EAF7F2] flex flex-col items-center">
      <div
        className={`w-full max-w-md lg:max-w-3xl flex flex-col relative overflow-x-clip shadow-[0_0_50px_rgba(2,59,49,0.08)] ${
          isAiPage && keyboardOpen ? 'min-h-[var(--vvh,100dvh)] pb-2' : 'min-h-[100dvh] safe-pb-main'
        } ${isDashboard ? 'v3-bg-beranda' : 'v3-bg-subpage'}`}
      >
        {/* Subtle GPU-composited breathing glow behind upper-right celah awan */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-12 -right-10 w-64 h-64 rounded-full v3-cloud-breath"
          style={{
            background: isDashboard
              ? 'radial-gradient(circle, rgba(167,243,208,0.42) 0%, rgba(16,185,129,0.12) 45%, transparent 72%)'
              : 'radial-gradient(circle, rgba(167,243,208,0.26) 0%, rgba(16,185,129,0.06) 45%, transparent 72%)',
          }}
        />

        {/* v3 Transparent Deep-Emerald Top App Bar */}
        <header className="relative z-30 px-4 pb-2 safe-pt-header flex items-center justify-between">
          <NavLink
            to="/"
            className="flex items-center gap-2.5 min-h-[42px] pr-2 rounded-xl"
            aria-label="Ke halaman Beranda Rupera"
          >
            <CashlyLeafBadge size="sm" />
            <span className="font-heading text-[20px] font-bold tracking-tight text-white drop-shadow-[0_1px_6px_rgba(0,0,0,0.2)]">
              Rupera
            </span>
            {mode === 'local' && !isDashboard && (
              <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-white/15 backdrop-blur-md border border-white/25 text-white/95">
                Lokal
              </span>
            )}
          </NavLink>

          <div className="flex items-center gap-2">
            {isDashboard ? (
              <>
                <motion.button
                  type="button"
                  whileTap={TAP_ICON}
                  transition={CALM_SPRING}
                  onClick={() => setGuideOpen(true)}
                  className="w-9 h-9 rounded-full bg-white/15 backdrop-blur-md border border-white/25 flex items-center justify-center text-white hover:bg-white/25"
                  aria-label="Buka panduan penggunaan"
                >
                  <BookOpen className="w-4 h-4" aria-hidden="true" />
                </motion.button>
                <motion.button
                  type="button"
                  whileTap={TAP_ICON}
                  transition={CALM_SPRING}
                  onClick={() => setInfoOpen((v) => !v)}
                  aria-expanded={infoOpen}
                  className="relative w-10 h-10 rounded-full flex items-center justify-center"
                  aria-label="Pengingat dan info status aplikasi"
                >
                  <img
                    src="/v3/3d-glass-bell.png"
                    alt=""
                    className="w-10 h-10 object-contain drop-shadow-[0_4px_10px_rgba(2,59,49,0.28)]"
                    draggable={false}
                  />
                </motion.button>
              </>
            ) : (
              <>
                <motion.button
                  type="button"
                  whileTap={TAP_ICON}
                  transition={CALM_SPRING}
                  onClick={() => setGuideOpen(true)}
                  className="w-9 h-9 rounded-full bg-white/15 backdrop-blur-md border border-white/25 flex items-center justify-center text-white hover:bg-white/25"
                  aria-label="Buka panduan penggunaan"
                >
                  <BookOpen className="w-4 h-4" aria-hidden="true" />
                </motion.button>
                <motion.button
                  type="button"
                  whileTap={TAP_ICON}
                  transition={CALM_SPRING}
                  onClick={() => setInfoOpen((v) => !v)}
                  aria-expanded={infoOpen}
                  className={`w-9 h-9 rounded-full backdrop-blur-md border flex items-center justify-center transition-colors ${
                    infoOpen
                      ? 'bg-white text-[#045243] border-white'
                      : 'bg-white/15 border-white/25 text-white hover:bg-white/25'
                  }`}
                  aria-label="Info status aplikasi"
                >
                  <Info className="w-4 h-4" aria-hidden="true" />
                </motion.button>
              </>
            )}
          </div>
        </header>

        {/* Animated Status / Reminder Glass Banner */}
        <AnimatePresence initial={false}>
          {infoOpen && (
            <motion.div
              key="info-banner"
              initial={{ opacity: 0, y: -10, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -8, scale: 0.98 }}
              transition={CALM_SPRING}
              className="relative z-30 mx-4 mt-1 mb-2 p-4 v3-glass-card text-xs text-cashly-ink flex items-start justify-between gap-3"
            >
              <div className="space-y-1.5">
                <p className="font-heading font-semibold text-sm">
                  {mode === 'local' ? 'Mode Lokal dengan Data Contoh' : 'Sinkronisasi Akun Aktif'}
                </p>
                <p className="text-cashly-muted leading-relaxed">
                  {mode === 'local'
                    ? 'Angka awal adalah data contoh agar kamu bisa langsung menguji fitur, atau bersihkan data contoh untuk mulai dari nol.'
                    : 'Catatan keuanganmu tersimpan aman di akun pribadi dengan enkripsi dan privasi penuh.'}
                </p>
                {mode === 'local' && (
                  <button
                    type="button"
                    onClick={() => {
                      clearToEmptyLocal()
                      setInfoOpen(false)
                    }}
                    className="text-xs font-semibold text-primary-700 underline hover:text-primary-900"
                  >
                    Hapus data contoh dan mulai dari kosong
                  </button>
                )}
              </div>
              <button
                type="button"
                onClick={() => setInfoOpen(false)}
                className="w-8 h-8 rounded-full hover:bg-cashly-bg flex items-center justify-center text-cashly-muted shrink-0"
                aria-label="Tutup informasi"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Smooth Crossfade Main Content (320ms calm glide without competing Y-spring) */}
        <main className="relative z-10 flex-1 px-4 pt-2">
          <motion.div
            key={location.pathname}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={PAGE_TRANSITION}
          >
            <Outlet />
          </motion.div>
        </main>
      </div>

      {/* Swipeable Animated FAB Quick Action Sheet (mounted outside overflow-x-clip for reliable iOS fixed positioning) */}
      <AnimatePresence>
        {fabOpen && (
          <motion.div
            key="fab-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={FADE_FAST}
            className="fixed inset-0 z-40 bg-[#031E18]/50 backdrop-blur-[2px] flex items-end justify-center pb-[calc(5.75rem+env(safe-area-inset-bottom,0px))] px-4"
            onClick={() => setFabOpen(false)}
            role="presentation"
          >
            <motion.div
              key="fab-sheet"
              role="dialog"
              aria-modal="true"
              aria-label="Pilih cara mencatat transaksi"
              initial={{ opacity: 0, y: 32, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 24, scale: 0.97 }}
              transition={SHEET_SPRING}
              drag="y"
              dragConstraints={{ top: 0, bottom: 140 }}
              dragElastic={0.18}
              onDragEnd={(_, info) => {
                if (info.offset.y > 55 || info.velocity.y > 350) setFabOpen(false)
              }}
              className="w-full max-w-sm bg-[#F9FDFA] rounded-[26px] shadow-[0_20px_50px_rgba(2,44,34,0.26)] p-4 space-y-3 border border-[#D6EBE3]"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="w-10 h-1 rounded-full bg-[#CBD5E1] mx-auto mb-1" aria-hidden="true" />
              <div className="flex items-center justify-between px-0.5">
                <span className="font-heading text-[14.5px] font-bold text-[#0F1B24]">
                  Catat Aktivitas Baru
                </span>
                <button
                  type="button"
                  onClick={() => setFabOpen(false)}
                  className="w-8 h-8 rounded-full bg-[#ECF7F3] hover:bg-[#DFF3EB] flex items-center justify-center text-[#334155] transition-colors"
                  aria-label="Tutup menu tambah"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>

              <motion.button
                type="button"
                whileTap={TAP_PRESS}
                transition={CALM_SPRING}
                onClick={() => {
                  setFabOpen(false)
                  navigate('/ai')
                }}
                className="w-full min-h-[66px] flex items-center gap-3 p-3 rounded-[18px] v3-btn-emerald text-white text-left"
              >
                <img
                  src="/v3/3d-rupera-ai-mascot.png"
                  alt=""
                  draggable={false}
                  className="w-11 h-11 object-contain shrink-0 drop-shadow-[0_4px_8px_rgba(0,0,0,0.22)] select-none"
                />
                <div className="min-w-0">
                  <div className="font-heading font-bold text-[13.5px] leading-snug">
                    Catat Lewat Rupera AI
                  </div>
                  <div className="text-[11px] text-[#CBECE2] mt-0.5">
                    Ketik pesan singkat, cek sebelum tersimpan
                  </div>
                </div>
              </motion.button>

              <div className="grid grid-cols-3 gap-2.5">
                <motion.button
                  type="button"
                  whileTap={TAP_PRESS}
                  transition={CALM_SPRING}
                  onClick={() => openManual('keluar')}
                  className="min-h-[82px] flex flex-col items-center justify-center gap-1.5 p-2.5 rounded-[16px] bg-white hover:bg-[#F4FBF8] border border-[#E2EFEA] shadow-[0_3px_10px_rgba(3,71,56,0.05)] text-center"
                >
                  <span className="w-10 h-10 rounded-[14px] bg-gradient-to-br from-[#EFFDF7] to-[#CBEFE2] border border-[#B4E6D4] shadow-[0_3px_8px_rgba(6,122,92,0.12)] text-[#057A5C] flex items-center justify-center shrink-0">
                    <PenLine className="w-[18px] h-[18px]" aria-hidden="true" />
                  </span>
                  <div className="font-heading font-semibold text-[11.5px] text-[#0F1B24] leading-tight">
                    Manual
                  </div>
                </motion.button>

                <motion.button
                  type="button"
                  whileTap={TAP_PRESS}
                  transition={CALM_SPRING}
                  onClick={() => {
                    setFabOpen(false)
                    setReceiptOpen(true)
                  }}
                  className="min-h-[82px] flex flex-col items-center justify-center gap-1.5 p-2.5 rounded-[16px] bg-white hover:bg-[#F4FBF8] border border-[#E2EFEA] shadow-[0_3px_10px_rgba(3,71,56,0.05)] text-center"
                >
                  <img
                    src="/v3/3d-scan-struk.png"
                    alt=""
                    draggable={false}
                    className="w-10 h-10 object-contain drop-shadow-[0_3px_8px_rgba(5,99,80,0.14)] select-none"
                  />
                  <div className="font-heading font-semibold text-[11.5px] text-[#0F1B24] leading-tight">
                    Foto Struk
                  </div>
                </motion.button>

                <motion.button
                  type="button"
                  whileTap={TAP_PRESS}
                  transition={CALM_SPRING}
                  onClick={() => openManual('transfer')}
                  className="min-h-[82px] flex flex-col items-center justify-center gap-1.5 p-2.5 rounded-[16px] bg-white hover:bg-[#F4FBF8] border border-[#E2EFEA] shadow-[0_3px_10px_rgba(3,71,56,0.05)] text-center"
                >
                  <img
                    src="/v3/3d-transfer.png"
                    alt=""
                    draggable={false}
                    className="w-10 h-10 object-contain drop-shadow-[0_3px_8px_rgba(5,99,80,0.14)] select-none"
                  />
                  <div className="font-heading font-semibold text-[11.5px] text-[#0F1B24] leading-tight">
                    Transfer
                  </div>
                </motion.button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Bottom Navigation Bar mounted OUTSIDE overflow-x-clip for 100% reliable instant iOS WebKit hit-testing; hidden cleanly while virtual keyboard is open */}
      {!keyboardOpen && (
        <nav
          aria-label="Navigasi utama"
          className="fixed bottom-0 inset-x-0 z-50 bg-white/95 backdrop-blur-xl border-t border-[#E6F4EE] shadow-[0_-6px_22px_rgba(5,150,105,0.08)] safe-pb-dock"
        >
          <div className="w-full max-w-md lg:max-w-3xl mx-auto px-2.5 pt-2 grid grid-cols-5 items-center">
            {NAV_TABS.slice(0, 2).map((tab) => (
              <NavLink
                key={tab.to}
                to={tab.to}
                end={tab.end}
                onClick={() => {
                  setFabOpen(false)
                  setInfoOpen(false)
                }}
                className="relative flex flex-col items-center justify-center min-h-[54px] rounded-[18px] px-1 touch-manipulation select-none active:opacity-75"
              >
                {({ isActive }) => (
                  <>
                    {isActive && (
                      <motion.span
                        layoutId="v3-bottom-nav-pill"
                        transition={TAB_SPRING}
                        className="pointer-events-none absolute inset-x-1 inset-y-0 rounded-[18px] bg-[#DFF7EC]"
                      />
                    )}
                    <motion.img
                      src={tab.icon}
                      alt=""
                      draggable={false}
                      animate={{ scale: isActive ? 1.07 : 1, y: isActive ? -1 : 0 }}
                      transition={CALM_SPRING}
                      className={`pointer-events-none relative z-10 w-[26px] h-[26px] object-contain mb-0.5 select-none ${
                        isActive
                          ? tab.isHome
                            ? 'drop-shadow-[0_3px_6px_rgba(5,150,105,0.2)]'
                            : 'v3-nav-icon-emerald drop-shadow-[0_3px_6px_rgba(5,150,105,0.2)]'
                          : tab.isHome
                          ? 'v3-nav-home-inactive drop-shadow-[0_2px_5px_rgba(15,23,42,0.1)]'
                          : 'drop-shadow-[0_2px_5px_rgba(15,23,42,0.1)]'
                      }`}
                    />
                    <span
                      className={`pointer-events-none relative z-10 text-[11px] leading-tight ${
                        isActive ? 'text-[#047857] font-semibold' : 'text-[#475569] font-medium'
                      }`}
                    >
                      {tab.label}
                    </span>
                  </>
                )}
              </NavLink>
            ))}

            {/* Center 3D Emerald Glass FAB */}
            <div className="flex justify-center -mt-3">
              <motion.button
                type="button"
                whileTap={{ scale: 0.91 }}
                transition={CALM_SPRING}
                onClick={() => setFabOpen((v) => !v)}
                aria-expanded={fabOpen}
                className="relative w-[58px] h-[58px] rounded-full flex items-center justify-center focus:outline-none touch-manipulation select-none"
                aria-label={fabOpen ? 'Tutup menu tambah' : 'Tambah transaksi atau buka Rupera AI'}
              >
                {isAiPage && !fabOpen ? (
                  <span className="pointer-events-none w-[56px] h-[56px] rounded-full bg-gradient-to-b from-[#2AD2A5] via-[#088667] to-[#01493B] border-2 border-white/60 shadow-[0_8px_18px_rgba(5,150,105,0.34)] flex items-center justify-center text-white">
                    <MessageSquareText className="w-6 h-6 stroke-[2.2]" aria-hidden="true" />
                  </span>
                ) : (
                  <motion.img
                    src="/v3/fab-plus.png"
                    alt=""
                    draggable={false}
                    animate={{ rotate: fabOpen ? 45 : 0 }}
                    transition={CALM_SPRING}
                    className="pointer-events-none w-[58px] h-[58px] object-contain drop-shadow-[0_8px_16px_rgba(5,150,105,0.32)] select-none"
                  />
                )}
              </motion.button>
            </div>

            {NAV_TABS.slice(2, 4).map((tab) => (
              <NavLink
                key={tab.to}
                to={tab.to}
                end={tab.end}
                onClick={() => {
                  setFabOpen(false)
                  setInfoOpen(false)
                }}
                className="relative flex flex-col items-center justify-center min-h-[54px] rounded-[18px] px-1 touch-manipulation select-none active:opacity-75"
              >
                {({ isActive }) => (
                  <>
                    {isActive && (
                      <motion.span
                        layoutId="v3-bottom-nav-pill"
                        transition={TAB_SPRING}
                        className="pointer-events-none absolute inset-x-1 inset-y-0 rounded-[18px] bg-[#DFF7EC]"
                      />
                    )}
                    <motion.img
                      src={tab.icon}
                      alt=""
                      draggable={false}
                      animate={{ scale: isActive ? 1.07 : 1, y: isActive ? -1 : 0 }}
                      transition={CALM_SPRING}
                      className={`pointer-events-none relative z-10 w-[26px] h-[26px] object-contain mb-0.5 select-none ${
                        isActive
                          ? 'v3-nav-icon-emerald drop-shadow-[0_3px_6px_rgba(5,150,105,0.2)]'
                          : 'drop-shadow-[0_2px_5px_rgba(15,23,42,0.1)]'
                      }`}
                    />
                    <span
                      className={`pointer-events-none relative z-10 text-[11px] leading-tight ${
                        isActive ? 'text-[#047857] font-semibold' : 'text-[#475569] font-medium'
                      }`}
                    >
                      {tab.label}
                    </span>
                  </>
                )}
              </NavLink>
            ))}
          </div>
        </nav>
      )}

      <ManualTxModal
        open={manualOpen}
        initialType={manualType}
        onClose={() => setManualOpen(false)}
      />
      <ReceiptScanModal open={receiptOpen} onClose={() => setReceiptOpen(false)} />
      <GuideModal open={guideOpen} onClose={() => setGuideOpen(false)} />
    </div>
  )
}
