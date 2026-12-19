import React, { useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { ArrowLeft, Download, Eye, EyeOff, Lock, Mail, User as UserIcon } from 'lucide-react'
import { useCashly } from '../context/CashlyContext'
import { CashlyLeafBadge } from '../components/BrandMark'
import { usePwaInstall } from '../lib/pwaInstall'
import { SMOOTH_EASE, TAP_ICON, TAP_SUBTLE } from '../lib/motion'

type AuthStep = 'onboarding' | 'login' | 'register' | 'forgot'

export const AuthPage: React.FC = () => {
  const {
    mode,
    passwordRecovery,
    signIn,
    signUp,
    resetPassword,
    updatePassword,
  } = useCashly()
  const { canInstall, promptInstall } = usePwaInstall()

  const [step, setStep] = useState<AuthStep>('onboarding')
  const [nama, setNama] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState('')
  const [info, setInfo] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const activeStep: AuthStep = passwordRecovery ? 'login' : step
  const isOnboarding = !passwordRecovery && activeStep === 'onboarding'
  const isRegister = !passwordRecovery && activeStep === 'register'

  const goTo = (next: AuthStep) => {
    setStep(next)
    setError('')
    setInfo('')
  }

  const handleBack = () => {
    if (activeStep === 'forgot') {
      goTo('login')
    } else {
      goTo('onboarding')
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setInfo('')

    if (passwordRecovery) {
      if (password.length < 8) {
        setError('Kata sandi baru minimal 8 karakter.')
        return
      }
      if (password !== confirmPassword) {
        setError('Konfirmasi kata sandi tidak cocok.')
        return
      }
      setSubmitting(true)
      try {
        const res = await updatePassword(password)
        if (res.error) setError(res.error)
      } finally {
        setSubmitting(false)
      }
      return
    }

    if (activeStep === 'register' && !nama.trim()) {
      setError('Masukkan nama panggilanmu terlebih dahulu.')
      return
    }

    if (!email.trim()) {
      setError('Masukkan alamat email terlebih dahulu.')
      return
    }

    if (activeStep === 'forgot') {
      setSubmitting(true)
      try {
        const res = await resetPassword(email.trim())
        if (res.error) {
          setError(res.error)
        } else {
          setInfo('Link reset kata sandi sudah dikirim. Cek kotak masuk atau folder spam emailmu.')
        }
      } finally {
        setSubmitting(false)
      }
      return
    }

    const minLength = activeStep === 'register' ? 8 : 6
    if (password.length < minLength) {
      setError(`Kata sandi minimal ${minLength} karakter.`)
      return
    }

    setSubmitting(true)
    try {
      if (activeStep === 'login') {
        const res = await signIn(email.trim(), password)
        if (res.error) setError(res.error)
      } else {
        const res = await signUp(email.trim(), password, nama.trim() || 'Pengguna')
        if (res.error) {
          setError(res.error)
        } else if (mode === 'supabase') {
          setInfo('Pendaftaran berhasil. Cek email kamu untuk verifikasi lalu masuk.')
        }
      }
    } finally {
      setSubmitting(false)
    }
  }

  const inputClass =
    'w-full h-[52px] pl-[46px] pr-4 rounded-[16px] border border-[#C5CCC4] bg-[#F4F9F3] text-[14.5px] text-[#043D32] placeholder:text-[#7A8681] focus:border-[#00463B] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#00463B]/15 transition-colors'

  const sheetTitle = passwordRecovery
    ? 'Atur kata sandi'
    : activeStep === 'register'
      ? 'Buat akun'
      : activeStep === 'forgot'
        ? 'Lupa kata sandi'
        : 'Rupera'

  const sheetSubtitle = passwordRecovery
    ? 'Buat kata sandi baru untuk akunmu.'
    : activeStep === 'register'
      ? 'Mulai kelola uang lebih tenang.'
      : activeStep === 'forgot'
        ? 'Kami akan kirim tautan reset ke emailmu.'
        : 'Senang kamu kembali.'

  const heroHeightClass = isOnboarding
    ? 'h-[62dvh] min-h-[380px] max-h-[540px]'
    : isRegister
      ? 'h-[31dvh] min-h-[215px] max-h-[275px]'
      : 'h-[39dvh] min-h-[265px] max-h-[345px]'

  return (
    <main className="min-h-[100dvh] w-full bg-[#013A31] sm:bg-[#022620] sm:flex sm:items-center sm:justify-center sm:py-6 sm:px-4">
      <div
        className="relative w-full min-h-[100dvh] sm:min-h-[820px] sm:max-h-[900px] sm:max-w-[420px] sm:rounded-[38px] sm:shadow-[0_24px_70px_rgba(0,14,12,0.55)] overflow-hidden flex flex-col bg-[#013A31]"
      >
        {/* Shared warm lifestyle hero photo header */}
        <div
          className={`relative w-full shrink-0 overflow-hidden transition-[height,min-height,max-height] duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] ${heroHeightClass}`}
        >
          <img
            src="/v3/auth-hero.jpg"
            alt=""
            aria-hidden="true"
            className={`w-full h-full object-cover transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] ${
              isOnboarding ? 'object-top scale-100' : 'object-[50%_18%] scale-[1.03]'
            }`}
          />

          {/* Seamless Deep Forest Emerald atmospheric fade on Onboarding */}
          <div
            aria-hidden="true"
            className={`pointer-events-none absolute inset-x-0 bottom-0 h-[58%] transition-opacity duration-300 ${
              isOnboarding ? 'opacity-100' : 'opacity-0'
            }`}
            style={{
              background:
                'linear-gradient(180deg, rgba(1,61,51,0) 0%, rgba(1,61,51,0.28) 28%, rgba(1,61,51,0.72) 60%, rgba(1,61,51,0.96) 86%, #013D33 100%)',
            }}
          />

          {/* Subtle top vignette on form screens so back button stays crisp */}
          {!isOnboarding && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-black/25 to-transparent"
            />
          )}

          {/* Top-left frosted circular back button */}
          <AnimatePresence>
            {!isOnboarding && !passwordRecovery && (
              <motion.button
                key="auth-back-btn"
                type="button"
                onClick={handleBack}
                initial={{ opacity: 0, scale: 0.88 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.88 }}
                transition={SMOOTH_EASE}
                whileTap={TAP_ICON}
                aria-label="Kembali"
                style={{ top: 'calc(env(safe-area-inset-top, 0px) + 18px)' }}
                className="absolute left-5 z-20 w-10 h-10 rounded-full bg-[#4E5E44]/55 hover:bg-[#4E5E44]/75 backdrop-blur-md border border-white/55 text-white flex items-center justify-center shadow-[0_3px_10px_rgba(0,0,0,0.18)] transition-colors"
              >
                <ArrowLeft className="w-[18px] h-[18px]" strokeWidth={2.1} aria-hidden="true" />
              </motion.button>
            )}
          </AnimatePresence>
        </div>

        <div className="relative flex-1 flex flex-col bg-[#013A31]">
          <AnimatePresence initial={false} mode="popLayout">
            {isOnboarding ? (
              <motion.section
                key="onboarding"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, transition: { duration: 0.14, ease: 'easeOut' } }}
                transition={{ duration: 0.34, ease: [0.16, 1, 0.3, 1] }}
                className="relative z-10 flex-1 flex flex-col justify-between bg-gradient-to-b from-[#013D33] to-[#013A31] px-6 pt-3 text-center"
                style={{
                  paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 28px)',
                }}
              >
              <div className="pt-2">
                <h1 className="font-heading text-[30px] leading-[1.22] font-bold tracking-[-0.02em] text-white">
                  Lebih tenang
                  <br />
                  mengelola uang.
                </h1>
                <p className="text-[14.5px] leading-relaxed text-[#D3E7E1] mt-3.5">
                  Mulai kebiasaan baikmu hari ini.
                </p>
              </div>

              <div className="pt-8 space-y-5">
                <motion.button
                  type="button"
                  whileTap={TAP_SUBTLE}
                  onClick={() => goTo('register')}
                  className="w-full h-[52px] rounded-full bg-[#F5EEDE] hover:bg-[#EFE5D0] text-[#044439] font-heading font-bold text-[15.5px] tracking-[-0.01em] shadow-[0_10px_24px_rgba(0,22,18,0.34)] transition-colors"
                >
                  Mulai sekarang
                </motion.button>

                <p className="text-[13.5px] text-[#C8E1DA]">
                  Sudah punya akun?{' '}
                  <button
                    type="button"
                    onClick={() => goTo('login')}
                    className="font-bold text-white hover:underline py-1"
                  >
                    Masuk
                  </button>
                </p>

                {canInstall && (
                  <button
                    type="button"
                    onClick={() => {
                      promptInstall().catch(() => {})
                    }}
                    className="w-full h-[44px] rounded-full bg-white/10 hover:bg-white/15 border border-white/20 text-[#E6FFF5] font-heading font-semibold text-[13px] inline-flex items-center justify-center gap-2 transition-colors"
                  >
                    <Download className="w-4 h-4" aria-hidden="true" />
                    <span>Pasang Aplikasi Rupera di HP</span>
                  </button>
                )}

                {mode === 'local' && (
                  <button
                    type="button"
                    onClick={() => signIn('kevin@rupera.app', 'preview')}
                    className="w-full h-[42px] rounded-full bg-white/10 hover:bg-white/15 border border-[#A7F3D0]/30 text-[#D1FAE5] font-heading font-semibold text-xs transition-colors"
                  >
                    Buka Mode Lokal (dengan Data Contoh)
                  </button>
                )}
              </div>
            </motion.section>
            ) : (
              <motion.section
                key="auth-sheet"
                initial={{ opacity: 0, y: 40 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 28, transition: { duration: 0.16, ease: 'easeIn' } }}
                transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
                className="relative z-20 -mt-7 flex-1 rounded-t-[30px] bg-[#F9F8F3] px-6 pt-0 shadow-[0_-10px_28px_rgba(1,36,30,0.16)] flex flex-col"
                style={{
                  paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 28px)',
                }}
              >
                {/* Floating official Rupera C3 Logo (no white outer border) */}
                <div className="-mt-[32px] mb-4 flex justify-center">
                  <CashlyLeafBadge
                    size="lg"
                    className="shadow-[0_10px_24px_rgba(1,36,30,0.28)]"
                  />
                </div>

                <motion.div
                  key={passwordRecovery ? 'recovery' : activeStep}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                >
                  <header className="text-center mb-6">
                    <h1 className="font-heading text-[27px] leading-tight font-bold tracking-[-0.02em] text-[#043D32]">
                      {sheetTitle}
                    </h1>
                    <p className="text-[14.5px] text-[#66726D] mt-2">{sheetSubtitle}</p>
                  </header>

                  <form onSubmit={handleSubmit} className="space-y-3.5" noValidate>
                {passwordRecovery ? (
                  <>
                    <div className="relative">
                      <label htmlFor="auth-new-password" className="sr-only">
                        Kata sandi baru
                      </label>
                      <Lock
                        className="w-[18px] h-[18px] text-[#5E6A65] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none"
                        aria-hidden="true"
                      />
                      <input
                        id="auth-new-password"
                        type={showPassword ? 'text' : 'password'}
                        autoComplete="new-password"
                        required
                        placeholder="Kata sandi baru (min. 8 karakter)"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        className={`${inputClass} pr-12`}
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((v) => !v)}
                        className="absolute right-2 top-1/2 -translate-y-1/2 w-10 h-10 rounded-lg flex items-center justify-center text-[#5E6A65] hover:text-[#043D32]"
                        aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                      >
                        {showPassword ? <EyeOff className="w-[18px] h-[18px]" /> : <Eye className="w-[18px] h-[18px]" />}
                      </button>
                    </div>
                    <div className="relative">
                      <label htmlFor="auth-confirm-password" className="sr-only">
                        Ulangi kata sandi baru
                      </label>
                      <Lock
                        className="w-[18px] h-[18px] text-[#5E6A65] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none"
                        aria-hidden="true"
                      />
                      <input
                        id="auth-confirm-password"
                        type={showPassword ? 'text' : 'password'}
                        autoComplete="new-password"
                        required
                        placeholder="Ulangi kata sandi baru"
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        className={inputClass}
                      />
                    </div>
                  </>
                ) : (
                  <>
                    {isRegister && (
                      <div className="relative">
                        <label htmlFor="auth-nama" className="sr-only">
                          Nama panggilanmu
                        </label>
                        <UserIcon
                          className="w-[18px] h-[18px] text-[#5E6A65] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none"
                          aria-hidden="true"
                        />
                        <input
                          id="auth-nama"
                          type="text"
                          autoComplete="name"
                          required
                          placeholder="Nama panggilanmu"
                          value={nama}
                          onChange={(e) => setNama(e.target.value)}
                          className={inputClass}
                        />
                      </div>
                    )}

                    <div className="relative">
                      <label htmlFor="auth-email" className="sr-only">
                        Email
                      </label>
                      <Mail
                        className="w-[18px] h-[18px] text-[#5E6A65] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none"
                        aria-hidden="true"
                      />
                      <input
                        id="auth-email"
                        type="email"
                        autoComplete="email"
                        required
                        placeholder="Email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        className={inputClass}
                      />
                    </div>

                    {activeStep !== 'forgot' && (
                      <div>
                        <div className="relative">
                          <label htmlFor="auth-password" className="sr-only">
                            Kata sandi
                          </label>
                          <Lock
                            className="w-[18px] h-[18px] text-[#5E6A65] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none"
                            aria-hidden="true"
                          />
                          <input
                            id="auth-password"
                            type={showPassword ? 'text' : 'password'}
                            autoComplete={isRegister ? 'new-password' : 'current-password'}
                            required
                            placeholder="Kata sandi"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            className={`${inputClass} pr-12`}
                          />
                          <button
                            type="button"
                            onClick={() => setShowPassword((v) => !v)}
                            className="absolute right-2 top-1/2 -translate-y-1/2 w-10 h-10 rounded-lg flex items-center justify-center text-[#5E6A65] hover:text-[#043D32]"
                            aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                          >
                            {showPassword ? (
                              <EyeOff className="w-[18px] h-[18px]" />
                            ) : (
                              <Eye className="w-[18px] h-[18px]" />
                            )}
                          </button>
                        </div>

                        {isRegister && (
                          <p className="text-[12.5px] text-[#6D7873] mt-2 pl-0.5">
                            Minimal 8 karakter.
                          </p>
                        )}

                        {activeStep === 'login' && mode === 'supabase' && (
                          <div className="flex justify-end mt-2">
                            <button
                              type="button"
                              onClick={() => goTo('forgot')}
                              className="text-[13px] font-semibold text-[#055849] hover:text-[#00463B] hover:underline py-1"
                            >
                              Lupa kata sandi?
                            </button>
                          </div>
                        )}
                      </div>
                    )}
                  </>
                )}

                {error && (
                  <div
                    role="alert"
                    className="p-3 rounded-[14px] bg-red-50 border border-red-200 text-xs text-cashly-expense font-semibold"
                  >
                    {error}
                  </div>
                )}
                {info && (
                  <div
                    role="status"
                    className="p-3 rounded-[14px] bg-[#E8F7F1] border border-[#BDE5D5] text-xs text-[#044E40] font-semibold"
                  >
                    {info}
                  </div>
                )}

                <div className="pt-2.5">
                  <motion.button
                    type="submit"
                    disabled={submitting}
                    whileTap={TAP_SUBTLE}
                    className="w-full h-[52px] rounded-[17px] bg-gradient-to-r from-[#00463B] to-[#005C4A] hover:from-[#003B31] hover:to-[#004F40] text-white font-heading font-semibold text-[15.5px] tracking-[-0.01em] shadow-[0_8px_18px_rgba(0,70,59,0.24)] transition-all disabled:opacity-50"
                  >
                    {submitting
                      ? 'Memproses...'
                      : passwordRecovery
                        ? 'Simpan Kata Sandi Baru'
                        : activeStep === 'login'
                          ? 'Masuk'
                          : activeStep === 'register'
                            ? 'Daftar'
                            : 'Kirim Link Reset'}
                  </motion.button>
                </div>
              </form>

              {!passwordRecovery && (
                <div className="mt-6 text-center text-[13px]">
                  {activeStep === 'login' ? (
                    <p className="text-[#6D7873]">
                      Belum punya akun?{' '}
                      <button
                        type="button"
                        onClick={() => goTo('register')}
                        className="font-bold text-[#044E40] hover:underline py-1"
                      >
                        Daftar
                      </button>
                    </p>
                  ) : (
                    <p className="text-[#6D7873]">
                      Sudah punya akun?{' '}
                      <button
                        type="button"
                        onClick={() => goTo('login')}
                        className="font-bold text-[#044E40] hover:underline py-1"
                      >
                        Masuk
                      </button>
                    </p>
                  )}
                </div>
              )}

              {canInstall && !passwordRecovery && (
                <div className="mt-4">
                  <button
                    type="button"
                    onClick={() => {
                      promptInstall().catch(() => {})
                    }}
                    className="w-full h-[46px] rounded-[14px] bg-[#EEF5F1] hover:bg-[#E2EFE9] border border-[#CFDCD6] text-[#044E40] font-heading font-semibold text-[13px] inline-flex items-center justify-center gap-2 transition-colors"
                  >
                    <Download className="w-4 h-4 text-[#055849]" aria-hidden="true" />
                    <span>Pasang Aplikasi Rupera di HP</span>
                  </button>
                </div>
              )}

              {mode === 'local' && !passwordRecovery && (
                <div className="mt-6 pt-4 border-t border-[#E4E9E3]">
                  <button
                    type="button"
                    onClick={() => signIn('kevin@rupera.app', 'preview')}
                    className="w-full min-h-[44px] rounded-[14px] bg-[#E6F4EE] hover:bg-[#D5ECE2] text-[#044E40] font-heading font-semibold text-xs transition-colors"
                  >
                    Buka Mode Lokal (dengan Data Contoh)
                  </button>
                  <p className="text-[11px] text-[#6D7873] text-center mt-1.5">
                    Supabase belum terhubung. Kamu bisa langsung melihat seluruh tampilan secara lokal.
                  </p>
                </div>
              )}
              </motion.div>
            </motion.section>
            )}
          </AnimatePresence>
        </div>
      </div>
    </main>
  )
}
