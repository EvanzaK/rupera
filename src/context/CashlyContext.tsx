import React, { createContext, useContext, useEffect, useMemo, useState } from 'react'
import {
  AIAlias,
  AIMessage,
  AssetItem,
  BudgetItem,
  BudgetPlanDraft,
  BudgetPlanItem,
  Category,
  DebtItem,
  DraftTransaction,
  Goal,
  NotificationPrefs,
  RecurringRule,
  ReportRangeOption,
  TextSizeOption,
  Transaction,
  UserProfile,
  Wallet,
} from '../types'
import { isSupabaseConfigured, supabase } from '../lib/supabase'
import { createSeedData } from '../lib/seedData'
import { parseMessageLocally } from '../lib/localAiParser'
import { buildCategoryBudgetAllocation } from '../lib/salaryAllocator'
import { ReceiptScanResult } from '../lib/receiptOcr'
import {
  formatRupiah,
  getCurrentPeriodYM,
  getPeriodProgress,
  getTodayISO,
  isDateInPeriod,
} from '../lib/format'
import {
  computeWalletBalances,
  normalizeNominal,
  normalizeSignedAmount,
  normalizeTxType,
} from '../lib/balance'
import { generateId } from '../lib/id'
import {
  getActivePushSubscription,
  isWebPushSupported,
  SerializedPushSub,
  serializePushSubscription,
  subscribeDeviceToPush,
  unsubscribeDeviceFromPush,
} from '../lib/push'

const STORAGE_KEY = 'cashly_local_state_v1'
const AUTH_KEY = 'cashly_local_auth_v1'
const REPORT_RANGE_KEY = 'cashly_report_range_v1'
const AI_ALIASES_KEY = 'cashly_ai_aliases_v1'
const NOTIF_PREFS_KEY = 'cashly_notif_prefs_v1'
const PIN_HASH_KEY = 'cashly_pin_hash_v1'
const ANTI_BONCOS_KEY = 'rupera_anti_boncos_v1'

function loadAntiBoncosEnabled(): boolean {
  try {
    const raw = localStorage.getItem(ANTI_BONCOS_KEY)
    if (raw === '0' || raw === 'false') return false
  } catch {
    // ignore
  }
  return true
}

const DEFAULT_NOTIF_PREFS: NotificationPrefs = {
  pengingatHarian: false,
  jamPengingat: '20:00',
  pengingatUtang: true,
  pengingatAutomasi: true,
}

function loadReportRange(): ReportRangeOption {
  try {
    const saved = localStorage.getItem(REPORT_RANGE_KEY)
    if (saved === 'mingguan' || saved === 'bulanan' || saved === 'tahunan') {
      return saved
    }
  } catch {
    // ignore storage read errors
  }
  return 'bulanan'
}

function loadLocalAliases(): AIAlias[] {
  try {
    const raw = localStorage.getItem(AI_ALIASES_KEY)
    if (raw) {
      const parsed = JSON.parse(raw)
      if (Array.isArray(parsed)) return parsed as AIAlias[]
    }
  } catch {
    // ignore
  }
  return []
}

function loadNotifPrefs(): NotificationPrefs {
  try {
    const raw = localStorage.getItem(NOTIF_PREFS_KEY)
    if (raw) {
      return { ...DEFAULT_NOTIF_PREFS, ...(JSON.parse(raw) as Partial<NotificationPrefs>) }
    }
  } catch {
    // ignore
  }
  return DEFAULT_NOTIF_PREFS
}

function hasStoredPin(): boolean {
  try {
    return Boolean(localStorage.getItem(PIN_HASH_KEY))
  } catch {
    return false
  }
}

async function computePinHash(pin: string): Promise<string> {
  const salted = `cashly_pin_salt_v1::${pin}`
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const data = new TextEncoder().encode(salted)
    const digest = await crypto.subtle.digest('SHA-256', data)
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('')
  }
  // Fallback deterministik untuk origin HTTP LAN (non-HTTPS)
  let h1 = 0xdeadbeef
  let h2 = 0x41c6ce57
  for (let i = 0; i < salted.length; i++) {
    const ch = salted.charCodeAt(i)
    h1 = Math.imul(h1 ^ ch, 2654435761)
    h2 = Math.imul(h2 ^ ch, 1597334677)
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909)
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909)
  return `fb_${(h2 >>> 0).toString(16).padStart(8, '0')}${(h1 >>> 0).toString(16).padStart(8, '0')}`
}

interface StoredState {
  profile: UserProfile
  wallets: Wallet[]
  categories: Category[]
  budgets: BudgetItem[]
  goals: Goal[]
  assets: AssetItem[]
  debts: DebtItem[]
  recurringRules: RecurringRule[]
  transactions: Transaction[]
  aiMessages: AIMessage[]
  aiDailyCount: { date: string; count: number }
}

interface CashlyContextValue {
  mode: 'supabase' | 'local'
  loading: boolean
  isAuthenticated: boolean
  privacyMode: boolean
  privacyWaveActive: boolean
  togglePrivacyMode: () => void
  reportRange: ReportRangeOption
  setReportRange: (range: ReportRangeOption) => void
  profile: UserProfile
  wallets: Wallet[]
  walletBalances: Record<string, number>
  categories: Category[]
  budgets: BudgetItem[]
  goals: Goal[]
  assets: AssetItem[]
  debts: DebtItem[]
  recurringRules: RecurringRule[]
  transactions: Transaction[]
  trashedTransactions: Transaction[]
  aiMessages: AIMessage[]
  aiSending: boolean
  aiDailyUsed: number
  aiDailyLimit: number
  aiAliases: AIAlias[]
  notificationPrefs: NotificationPrefs
  pushSupported: boolean
  pushSubscribed: boolean
  appPinEnabled: boolean
  pinUnlocked: boolean
  antiBoncosEnabled: boolean
  setAntiBoncosEnabled: (enabled: boolean) => void
  pendingSalaryOffer: number | null
  dismissSalaryOffer: () => void

  // Auth & Profile
  passwordRecovery: boolean
  signIn: (email: string, password: string) => Promise<{ error?: string }>
  signUp: (email: string, password: string, nama: string) => Promise<{ error?: string }>
  resetPassword: (email: string) => Promise<{ error?: string }>
  updatePassword: (newPassword: string) => Promise<{ error?: string }>
  signOut: () => Promise<void>
  signOutOtherDevices: () => Promise<void>
  deleteAccount: (confirmText: string) => Promise<void>
  updateProfile: (patch: Partial<UserProfile>) => Promise<void>
  setTextSize: (size: TextSizeOption) => Promise<void>
  saveAIAliases: (aliases: AIAlias[]) => Promise<void>
  saveNotificationPrefs: (prefs: NotificationPrefs) => Promise<void>
  enableWebPush: () => Promise<void>
  disableWebPush: () => Promise<void>
  sendTestPush: () => Promise<{ sent: number; failed: number }>
  enableAppPin: (pin: string) => Promise<void>
  verifyAppPin: (pin: string) => Promise<boolean>
  disableAppPin: () => void

  // Transactions
  addTransaction: (tx: Omit<Transaction, 'id' | 'created_at'>) => Promise<void>
  updateTransaction: (id: string, patch: Partial<Transaction>) => Promise<void>
  deleteTransaction: (id: string) => Promise<void>
  restoreTransaction: (id: string) => Promise<void>
  permanentlyDeleteTransaction: (id: string) => Promise<void>
  emptyTrash: () => Promise<void>

  // Wallets
  addWallet: (wallet: Omit<Wallet, 'id'>) => Promise<void>
  updateWallet: (id: string, patch: Partial<Wallet>) => Promise<void>
  deleteWallet: (id: string) => Promise<void>

  // Budgets & Categories
  upsertBudget: (categoryId: string, batas: number, periode?: string) => Promise<void>
  applyBudgetPlan: (plan: BudgetPlanDraft) => Promise<void>
  addCategory: (cat: Omit<Category, 'id'>) => Promise<void>
  deleteCategory: (id: string) => Promise<void>

  // Goals, Assets, Debts, Recurring
  addGoal: (goal: Omit<Goal, 'id'>) => Promise<void>
  updateGoal: (id: string, patch: Partial<Goal>) => Promise<void>
  deleteGoal: (id: string) => Promise<void>

  addAsset: (asset: Omit<AssetItem, 'id'>) => Promise<void>
  updateAsset: (id: string, patch: Partial<AssetItem>) => Promise<void>
  deleteAsset: (id: string) => Promise<void>

  addDebt: (debt: Omit<DebtItem, 'id'>) => Promise<void>
  payDebt: (id: string, amount: number, walletId: string) => Promise<void>
  deleteDebt: (id: string) => Promise<void>

  addRecurring: (rule: Omit<RecurringRule, 'id'>) => Promise<void>
  toggleRecurring: (id: string) => Promise<void>
  runRecurringNow: (id: string) => Promise<void>
  deleteRecurring: (id: string) => Promise<void>

  // AI Assistant
  sendAIMessage: (text: string) => Promise<void>
  confirmAIDrafts: (messageId: string, drafts: DraftTransaction[]) => Promise<void>
  confirmAIBudgetPlan: (messageId: string, plan: BudgetPlanDraft) => Promise<void>
  scanReceiptPhoto: (dataUrl: string) => Promise<ReceiptScanResult>
  cancelAIDraft: (messageId: string) => void
  clearAIChat: () => void

  // Utilities
  exportTransactionsCSV: () => void
  importTransactionsCSV: (csvText: string) => Promise<{ imported: number; skipped: number }>
  exportBackupJSON: () => void
  restoreBackupJSON: (jsonText: string) => Promise<{ wallets: number; transactions: number }>
  submitFeedback: (kategori: 'saran' | 'bug' | 'pertanyaan' | 'lainnya', pesan: string) => Promise<void>
  resetLocalData: () => void
  clearToEmptyLocal: () => void
}

const CashlyContext = createContext<CashlyContextValue | null>(null)

function createWelcomeMessages(): AIMessage[] {
  return [
    {
      id: 'welcome-ai',
      role: 'assistant',
      isi: 'Halo, saya **Rupera AI**, asisten keuangan pribadimu.\nSaya bisa membantu:\n- **Catat transaksi**: *"kopi 18rb pakai gopay"*, *"gajian 5jt masuk bca"*\n- **Atur anggaran bulanan otomatis**: *"atur anggaran dari gaji 5jt"* atau *"bagi gaji 6jt rasio 60/20/20"*\n- **Saran & evaluasi keuangan**: *"bagaimana cara mengatur keuanganku?"* atau *"aku boros di mana bulan ini?"*\n\nSemua perubahan selalu menunggu **konfirmasi** darimu sebelum disimpan.',
      status: 'info',
      provider: isSupabaseConfigured ? 'cloudflare' : 'lokal',
      created_at: new Date().toISOString(),
    },
  ]
}

function createEmptyCloudState(): StoredState {
  return {
    profile: {
      id: '',
      email: '',
      nama: 'Pengguna',
      awal_periode: 1,
      dompet_default_id: null,
      persen_kebutuhan: 50,
      persen_keinginan: 30,
      persen_tabungan: 20,
      ukuran_teks: 'normal',
      onboarding_selesai: true,
    },
    wallets: [],
    categories: [],
    budgets: [],
    goals: [],
    assets: [],
    debts: [],
    recurringRules: [],
    transactions: [],
    aiMessages: createWelcomeMessages(),
    aiDailyCount: { date: getTodayISO(), count: 0 },
  }
}

function createInitialState(email = 'kevin@rupera.app', nama = 'Kevin'): StoredState {
  const seed = createSeedData(email, nama)
  return {
    ...seed,
    aiMessages: createWelcomeMessages(),
    aiDailyCount: { date: getTodayISO(), count: 0 },
  }
}

function loadLocalState(): StoredState {
  if (isSupabaseConfigured) {
    return createEmptyCloudState()
  }
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as StoredState
      if (
        Array.isArray(parsed.categories) &&
        !parsed.categories.some((c) => c.tipe === 'keluar' && /lain/i.test(c.nama))
      ) {
        parsed.categories = [
          ...parsed.categories,
          {
            id: 'c-lain-keluar',
            nama: 'Pengeluaran Lain-lain',
            ikon: '📦',
            tipe: 'keluar',
            kelompok: 'keinginan',
          },
        ]
      }
      return parsed
    }
  } catch {
    // ignore parse errors
  }
  return createInitialState()
}

export const CashlyProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const mode: 'supabase' | 'local' = isSupabaseConfigured ? 'supabase' : 'local'
  const [loading, setLoading] = useState(true)
  const [isAuthenticated, setIsAuthenticated] = useState(false)
  const [passwordRecovery, setPasswordRecovery] = useState(false)
  const [privacyMode, setPrivacyMode] = useState(true)
  const [privacyWaveActive, setPrivacyWaveActive] = useState(true)
  const [reportRange, setReportRangeState] = useState<ReportRangeOption>(() => loadReportRange())
  const [aiAliases, setAiAliases] = useState<AIAlias[]>(() => loadLocalAliases())
  const [notificationPrefs, setNotificationPrefs] = useState<NotificationPrefs>(() => loadNotifPrefs())
  const pushSupported = isWebPushSupported()
  const [pushSubscribed, setPushSubscribed] = useState(false)
  const [appPinEnabled, setAppPinEnabled] = useState<boolean>(() => hasStoredPin())
  const [pinUnlocked, setPinUnlocked] = useState<boolean>(() => !hasStoredPin())
  const [antiBoncosEnabled, setAntiBoncosEnabledState] = useState<boolean>(() => loadAntiBoncosEnabled())
  const [pendingSalaryOffer, setPendingSalaryOffer] = useState<number | null>(null)
  const [state, setState] = useState<StoredState>(() => loadLocalState())
  const [aiSending, setAiSending] = useState(false)
  const aiDailyLimit = 50

  const setAntiBoncosEnabled = (enabled: boolean) => {
    setAntiBoncosEnabledState(enabled)
    try {
      localStorage.setItem(ANTI_BONCOS_KEY, enabled ? '1' : '0')
    } catch {
      // ignore
    }
  }

  const dismissSalaryOffer = () => setPendingSalaryOffer(null)

  useEffect(() => {
    let active = true
    async function syncExistingPush() {
      const sub = await getActivePushSubscription()
      if (!active) return
      if (!sub) {
        setPushSubscribed(false)
        return
      }
      if (mode === 'supabase' && supabase && isAuthenticated) {
        const serialized = serializePushSubscription(sub)
        if (!serialized) {
          setPushSubscribed(false)
          return
        }
        const uid = await getSupabaseUserId()
        if (!uid) {
          setPushSubscribed(false)
          return
        }
        const { error } = await supabase.from('push_subscriptions').upsert(
          {
            user_id: uid,
            endpoint: serialized.endpoint,
            p256dh: serialized.p256dh,
            auth: serialized.auth,
            device_label: serialized.deviceLabel,
          },
          { onConflict: 'endpoint' }
        )
        if (!active) return
        setPushSubscribed(!error)
      } else {
        setPushSubscribed(true)
      }
    }
    syncExistingPush()
    return () => {
      active = false
    }
  }, [isAuthenticated, mode])

  // One-shot privacy bubble wave: runs once per open app session, then stays static
  useEffect(() => {
    if (!privacyWaveActive || !privacyMode || loading || !isAuthenticated || !pinUnlocked) return
    const timer = window.setTimeout(() => {
      setPrivacyWaveActive(false)
    }, 2300)
    return () => window.clearTimeout(timer)
  }, [privacyWaveActive, privacyMode, loading, isAuthenticated, pinUnlocked])

  // Sync text size class to <html>
  useEffect(() => {
    const root = document.documentElement
    root.classList.remove('text-scale-kecil', 'text-scale-normal', 'text-scale-besar')
    root.classList.add(`text-scale-${state.profile.ukuran_teks || 'normal'}`)
  }, [state.profile.ukuran_teks])

  // Persist local state in local mode
  useEffect(() => {
    if (mode === 'local') {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
      } catch {
        // ignore quota errors
      }
    }
  }, [state, mode])

  // Bootstrap auth & data
  useEffect(() => {
    let mounted = true
    let unsubscribe: (() => void) | undefined
    let loadedUserId: string | null = null

    async function init() {
      if (mode === 'local') {
        const savedAuth = localStorage.getItem(AUTH_KEY)
        if (mounted) {
          setIsAuthenticated(savedAuth === '1')
          setLoading(false)
        }
        return
      }

      if (!supabase) return
      const { data } = await supabase.auth.getSession()
      if (mounted) {
        if (data.session?.user) {
          loadedUserId = data.session.user.id
          setIsAuthenticated(true)
          await fetchSupabaseData(data.session.user.id, data.session.user.email || '')
        } else {
          setIsAuthenticated(false)
        }
        setLoading(false)
      }

      const {
        data: { subscription },
      } = supabase.auth.onAuthStateChange(async (event, session) => {
        if (!mounted) return
        if (event === 'PASSWORD_RECOVERY') {
          setPasswordRecovery(true)
        }
        // Abaikan TOKEN_REFRESHED / INITIAL_SESSION untuk user yang sama agar state lokal
        // atau modal transaksi yang sedang diisi tidak ter-reset di tengah jalan.
        if (event === 'TOKEN_REFRESHED') return
        if (session?.user) {
          setIsAuthenticated(true)
          if (loadedUserId !== session.user.id) {
            loadedUserId = session.user.id
            await fetchSupabaseData(session.user.id, session.user.email || '')
          }
        } else {
          loadedUserId = null
          setIsAuthenticated(false)
          setPasswordRecovery(false)
          setState(createEmptyCloudState())
        }
      })

      unsubscribe = () => subscription.unsubscribe()
    }

    init()
    return () => {
      mounted = false
      unsubscribe?.()
    }
  }, [mode])

  async function getSupabaseUserId(): Promise<string> {
    if (!supabase) return state.profile.id
    const { data } = await supabase.auth.getSession()
    return data.session?.user?.id || state.profile.id
  }

  async function fetchSupabaseData(userId: string, email: string) {
    if (!supabase) return
    const todayISO = getTodayISO()
    const [prof, wal, cat, tx, bud, gl, ast, dbt, rec, usage] = await Promise.all([
      supabase.from('profiles').select('*').eq('id', userId).maybeSingle(),
      supabase.from('wallets').select('*').order('created_at', { ascending: true }),
      supabase.from('categories').select('*').order('created_at', { ascending: true }),
      supabase.from('transactions').select('*').order('tanggal', { ascending: false }).order('created_at', { ascending: false }),
      supabase.from('budgets').select('*'),
      supabase.from('goals').select('*').order('created_at', { ascending: true }),
      supabase.from('assets').select('*').order('created_at', { ascending: true }),
      supabase.from('debts').select('*').order('created_at', { ascending: true }),
      supabase.from('recurring_rules').select('*').order('created_at', { ascending: true }),
      supabase
        .from('ai_usage')
        .select('jumlah_pesan')
        .eq('user_id', userId)
        .eq('tanggal', todayISO)
        .maybeSingle(),
    ])

    let profileData = prof.data
    if (!profileData) {
      const fallbackName = email.split('@')[0] || 'Pengguna'
      const { data: createdProf } = await supabase
        .from('profiles')
        .upsert({ id: userId, nama: fallbackName })
        .select()
        .maybeSingle()
      profileData = createdProf
    }

    if (Array.isArray(profileData?.ai_aliases)) {
      const remoteAliases = profileData.ai_aliases as AIAlias[]
      setAiAliases(remoteAliases)
      try {
        localStorage.setItem(AI_ALIASES_KEY, JSON.stringify(remoteAliases))
      } catch {
        // ignore
      }
    }

    if (profileData?.notif_prefs && typeof profileData.notif_prefs === 'object') {
      const mergedNotif = {
        ...DEFAULT_NOTIF_PREFS,
        ...(profileData.notif_prefs as Partial<NotificationPrefs>),
      }
      setNotificationPrefs(mergedNotif)
      try {
        localStorage.setItem(NOTIF_PREFS_KEY, JSON.stringify(mergedNotif))
      } catch {
        // ignore
      }
    }

    let loadedCategories = (cat.data as Category[]) || []
    // Pastikan kategori bawaan "Pengeluaran Lain-lain" tersedia untuk akun lama maupun baru
    if (!loadedCategories.some((c) => c.tipe === 'keluar' && /lain/i.test(c.nama))) {
      const { data: createdOtherCat } = await supabase
        .from('categories')
        .insert({
          user_id: userId,
          nama: 'Pengeluaran Lain-lain',
          ikon: '📦',
          tipe: 'keluar',
          kelompok: 'keinginan',
        })
        .select()
        .maybeSingle()
      if (createdOtherCat) {
        loadedCategories = [...loadedCategories, createdOtherCat as Category]
      }
    }

    setState((prev) => ({
      ...prev,
      profile: profileData
        ? {
            id: profileData.id,
            email,
            nama: profileData.nama,
            awal_periode: profileData.awal_periode,
            dompet_default_id: profileData.dompet_default_id,
            persen_kebutuhan: profileData.persen_kebutuhan,
            persen_keinginan: profileData.persen_keinginan,
            persen_tabungan: profileData.persen_tabungan,
            ukuran_teks: profileData.ukuran_teks || 'normal',
            onboarding_selesai: profileData.onboarding_selesai,
            ai_aliases: Array.isArray(profileData.ai_aliases) ? profileData.ai_aliases : [],
          }
        : {
            ...prev.profile,
            id: userId,
            email,
            onboarding_selesai: true,
          },
      wallets: ((wal.data as Wallet[]) || []).map((w) => ({
        ...w,
        saldo_awal: normalizeSignedAmount(w.saldo_awal),
      })),
      categories: loadedCategories,
      transactions: ((tx.data as Transaction[]) || []).map((t) => ({
        ...t,
        tipe: normalizeTxType(t.tipe),
        nominal: normalizeNominal(t.nominal),
      })),
      budgets: ((bud.data as BudgetItem[]) || []).map((b) => ({
        ...b,
        batas: Number(b.batas) || 0,
      })),
      goals: ((gl.data as Goal[]) || []).map((g) => ({
        ...g,
        target: Number(g.target) || 0,
        terkumpul: Number(g.terkumpul) || 0,
      })),
      assets: ((ast.data as AssetItem[]) || []).map((a) => ({
        ...a,
        nilai_modal: Number(a.nilai_modal) || 0,
        nilai_kini: Number(a.nilai_kini) || 0,
      })),
      debts: ((dbt.data as DebtItem[]) || []).map((d) => ({
        ...d,
        total: Number(d.total) || 0,
        sisa: Number(d.sisa) || 0,
      })),
      recurringRules: ((rec.data as RecurringRule[]) || []).map((r) => ({
        ...r,
        nominal: Number(r.nominal) || 0,
      })),
      aiDailyCount: { date: todayISO, count: usage.data?.jumlah_pesan ?? 0 },
    }))
  }

  const activeTransactions = useMemo(
    () => state.transactions.filter((t) => !t.deleted_at),
    [state.transactions]
  )

  const trashedTransactions = useMemo(() => {
    const cutoff = Date.now() - 30 * 86_400_000
    return state.transactions.filter(
      (t) => Boolean(t.deleted_at) && new Date(t.deleted_at!).getTime() >= cutoff
    )
  }, [state.transactions])

  // Real-time wallet balance calculation (active transactions only)
  const walletBalances = useMemo(
    () => computeWalletBalances(state.wallets, activeTransactions),
    [state.wallets, activeTransactions]
  )

  const aiDailyUsed =
    state.aiDailyCount.date === getTodayISO() ? state.aiDailyCount.count : 0

  // ---- AUTH ----
  const signIn = async (email: string, password: string) => {
    if (mode === 'supabase' && supabase) {
      setPinUnlocked(true)
      const { error } = await supabase.auth.signInWithPassword({ email, password })
      if (error) {
        setPinUnlocked(!hasStoredPin())
        return { error: error.message }
      }
      setPrivacyMode(true)
      return {}
    }
    localStorage.setItem(AUTH_KEY, '1')
    setState((prev) => ({
      ...prev,
      profile: { ...prev.profile, email: email || prev.profile.email },
    }))
    setPinUnlocked(true)
    setPrivacyMode(true)
    setIsAuthenticated(true)
    return {}
  }

  const signUp = async (email: string, password: string, nama: string) => {
    if (mode === 'supabase' && supabase) {
      setPinUnlocked(true)
      const { error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          emailRedirectTo: window.location.origin,
          data: { nama },
        },
      })
      if (error) {
        setPinUnlocked(!hasStoredPin())
        return { error: error.message }
      }
      setPrivacyMode(true)
      return {}
    }
    const fresh = createInitialState(email, nama || 'Pengguna')
    fresh.profile.onboarding_selesai = true
    setState(fresh)
    localStorage.setItem(AUTH_KEY, '1')
    setPinUnlocked(true)
    setPrivacyMode(true)
    setIsAuthenticated(true)
    return {}
  }

  const resetPassword = async (email: string) => {
    if (mode === 'supabase' && supabase) {
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: window.location.origin,
      })
      if (error) return { error: error.message }
      return {}
    }
    return { error: 'Fitur reset password hanya tersedia saat terhubung ke Supabase.' }
  }

  const updatePassword = async (newPassword: string) => {
    if (mode === 'supabase' && supabase) {
      const { error } = await supabase.auth.updateUser({ password: newPassword })
      if (error) return { error: error.message }
      setPasswordRecovery(false)
      return {}
    }
    setPasswordRecovery(false)
    return {}
  }

  const signOut = async () => {
    if (mode === 'supabase' && supabase) {
      await supabase.auth.signOut()
      setState(createEmptyCloudState())
    } else {
      localStorage.removeItem(AUTH_KEY)
    }
    setPasswordRecovery(false)
    setPrivacyMode(true)
    setPrivacyWaveActive(true)
    setPinUnlocked(!hasStoredPin())
    setIsAuthenticated(false)
  }

  const updateProfile = async (patch: Partial<UserProfile>) => {
    const normalizedPatch: Partial<UserProfile> = {
      ...patch,
      ...(patch.dompet_default_id !== undefined
        ? { dompet_default_id: patch.dompet_default_id || null }
        : {}),
    }
    if (mode === 'supabase' && supabase) {
      const uid = await getSupabaseUserId()
      const dbPatch: Record<string, unknown> = { ...normalizedPatch }
      delete dbPatch.email
      delete dbPatch.id
      const { error } = await supabase.from('profiles').update(dbPatch).eq('id', uid)
      if (error) {
        console.error('Gagal memperbarui profil:', error)
        throw new Error(error.message)
      }
    }
    setState((prev) => ({ ...prev, profile: { ...prev.profile, ...normalizedPatch } }))
  }

  const setTextSize = (size: TextSizeOption) => {
    return updateProfile({ ukuran_teks: size })
  }

  // ---- TRANSACTIONS ----
  const addTransaction = async (tx: Omit<Transaction, 'id' | 'created_at'>) => {
    const now = new Date().toISOString()
    const validDate = /^\d{4}-\d{2}-\d{2}$/.test(tx.tanggal || '') ? tx.tanggal : getTodayISO()
    const normalizedType = normalizeTxType(tx.tipe)
    const normalizedNominal = normalizeNominal(tx.nominal)
    if (normalizedNominal <= 0) {
      throw new Error('Nominal transaksi harus lebih dari Rp0.')
    }
    const cleanPayload = {
      tanggal: validDate,
      tipe: normalizedType,
      nominal: normalizedNominal,
      wallet_id: tx.wallet_id,
      wallet_tujuan_id:
        normalizedType === 'transfer' && tx.wallet_tujuan_id ? tx.wallet_tujuan_id : null,
      category_id: normalizedType !== 'transfer' && tx.category_id ? tx.category_id : null,
      judul: (tx.judul || 'Transaksi').trim(),
      catatan: (tx.catatan || '').trim(),
      sumber: tx.sumber || 'manual',
      goal_id: tx.goal_id ? tx.goal_id : null,
    }

    if (mode === 'supabase' && supabase) {
      const uid = await getSupabaseUserId()
      const { data, error } = await supabase
        .from('transactions')
        .insert({ ...cleanPayload, user_id: uid })
        .select()
        .single()

      if (error) {
        console.error('Gagal menyimpan transaksi ke Supabase:', error)
        throw new Error(error.message)
      }

      if (data) {
        const savedTx: Transaction = {
          ...(data as Transaction),
          tipe: normalizeTxType((data as Transaction).tipe),
          nominal: normalizeNominal((data as Transaction).nominal),
        }
        setState((prev) => ({
          ...prev,
          transactions: prev.transactions.some((t) => t.id === savedTx.id)
            ? prev.transactions
            : [savedTx, ...prev.transactions],
        }))
        if (cleanPayload.goal_id) {
          const targetGoal = state.goals.find((g) => g.id === cleanPayload.goal_id)
          if (targetGoal) {
            const nextVal = targetGoal.terkumpul + cleanPayload.nominal
            await supabase.from('goals').update({ terkumpul: nextVal }).eq('id', targetGoal.id)
            setState((prev) => ({
              ...prev,
              goals: prev.goals.map((g) =>
                g.id === targetGoal.id ? { ...g, terkumpul: nextVal } : g
              ),
            }))
          }
        }
      }
    } else {
      const created: Transaction = { ...cleanPayload, id: generateId(), created_at: now }
      setState((prev) => ({
        ...prev,
        transactions: [created, ...prev.transactions],
        goals: cleanPayload.goal_id
          ? prev.goals.map((g) =>
              g.id === cleanPayload.goal_id ? { ...g, terkumpul: g.terkumpul + cleanPayload.nominal } : g
            )
          : prev.goals,
      }))
    }

    if (normalizedType === 'masuk' && normalizedNominal >= 500_000) {
      const catName = state.categories.find((c) => c.id === cleanPayload.category_id)?.nama || ''
      if (/gaji/i.test(catName) || /\b(gaji|gajian|salary|thr)\b/i.test(cleanPayload.judul)) {
        setPendingSalaryOffer(normalizedNominal)
      }
    }
  }

  const updateTransaction = async (id: string, patch: Partial<Transaction>) => {
    const cleanPatch: Partial<Transaction> = {
      ...patch,
      ...(patch.tipe !== undefined ? { tipe: normalizeTxType(patch.tipe) } : {}),
      ...(patch.nominal !== undefined ? { nominal: normalizeNominal(patch.nominal) } : {}),
    }
    if (mode === 'supabase' && supabase) {
      const { error } = await supabase.from('transactions').update(cleanPatch).eq('id', id)
      if (error) throw new Error(error.message)
    }
    setState((prev) => ({
      ...prev,
      transactions: prev.transactions.map((t) => (t.id === id ? { ...t, ...cleanPatch } : t)),
    }))
  }

  const deleteTransaction = async (id: string) => {
    const nowISO = new Date().toISOString()
    if (mode === 'supabase' && supabase) {
      // Soft-delete ke Tempat Sampah 30 hari jika migrasi 004 aktif; fallback ke hapus permanen jika kolom belum ada
      const { error: softErr } = await supabase
        .from('transactions')
        .update({ deleted_at: nowISO })
        .eq('id', id)

      if (softErr) {
        const missingCol =
          softErr.code === '42703' ||
          softErr.code === 'PGRST204' ||
          softErr.message.toLowerCase().includes('deleted_at')
        if (missingCol) {
          const { error: hardErr } = await supabase.from('transactions').delete().eq('id', id)
          if (hardErr) {
            console.error('Gagal menghapus transaksi:', hardErr)
            throw new Error(hardErr.message)
          }
          setState((prev) => ({
            ...prev,
            transactions: prev.transactions.filter((t) => t.id !== id),
          }))
          return
        }
        console.error('Gagal menghapus transaksi:', softErr)
        throw new Error(softErr.message)
      }
    }
    setState((prev) => ({
      ...prev,
      transactions: prev.transactions.map((t) => (t.id === id ? { ...t, deleted_at: nowISO } : t)),
    }))
  }

  const restoreTransaction = async (id: string) => {
    if (mode === 'supabase' && supabase) {
      const { error } = await supabase
        .from('transactions')
        .update({ deleted_at: null })
        .eq('id', id)
      if (error) throw new Error(error.message)
    }
    setState((prev) => ({
      ...prev,
      transactions: prev.transactions.map((t) => (t.id === id ? { ...t, deleted_at: null } : t)),
    }))
  }

  const permanentlyDeleteTransaction = async (id: string) => {
    if (mode === 'supabase' && supabase) {
      const { error } = await supabase.from('transactions').delete().eq('id', id)
      if (error) throw new Error(error.message)
    }
    setState((prev) => ({
      ...prev,
      transactions: prev.transactions.filter((t) => t.id !== id),
    }))
  }

  const emptyTrash = async () => {
    const trashIds = trashedTransactions.map((t) => t.id)
    if (trashIds.length === 0) return
    if (mode === 'supabase' && supabase) {
      const { error } = await supabase.from('transactions').delete().in('id', trashIds)
      if (error) throw new Error(error.message)
    }
    const idSet = new Set(trashIds)
    setState((prev) => ({
      ...prev,
      transactions: prev.transactions.filter((t) => !idSet.has(t.id)),
    }))
  }

  // ---- WALLETS ----
  const addWallet = async (wallet: Omit<Wallet, 'id'>) => {
    if (mode === 'supabase' && supabase) {
      const uid = await getSupabaseUserId()
      const { data, error } = await supabase
        .from('wallets')
        .insert({ ...wallet, parent_id: wallet.parent_id || null, user_id: uid })
        .select()
        .single()
      if (error) {
        console.error('Gagal menambah dompet:', error)
        throw new Error(error.message)
      }
      if (data) {
        const w = { ...(data as Wallet), saldo_awal: Number((data as Wallet).saldo_awal) || 0 }
        setState((prev) => ({ ...prev, wallets: [...prev.wallets, w] }))
      }
      return
    }
    setState((prev) => ({
      ...prev,
      wallets: [...prev.wallets, { ...wallet, id: generateId() }],
    }))
  }

  const updateWallet = async (id: string, patch: Partial<Wallet>) => {
    const cleanPatch: Partial<Wallet> = {
      ...patch,
      ...(patch.saldo_awal !== undefined
        ? { saldo_awal: normalizeSignedAmount(patch.saldo_awal) }
        : {}),
    }
    if (mode === 'supabase' && supabase) {
      const { error } = await supabase.from('wallets').update(cleanPatch).eq('id', id)
      if (error) {
        console.error('Gagal mengubah dompet:', error)
        throw new Error(error.message)
      }
    }
    setState((prev) => ({
      ...prev,
      wallets: prev.wallets.map((w) => (w.id === id ? { ...w, ...cleanPatch } : w)),
    }))
  }

  const deleteWallet = async (id: string) => {
    // Hanya transaksi aktif (belum dihapus ke Tempat Sampah) yang menahan penghapusan dompet
    const activeUsedCount = state.transactions.filter(
      (t) => !t.deleted_at && (t.wallet_id === id || t.wallet_tujuan_id === id)
    ).length
    if (activeUsedCount > 0) {
      throw new Error(
        `Dompet masih dipakai oleh ${activeUsedCount} transaksi aktif. Hapus transaksinya dulu sebelum menghapus dompet.`
      )
    }
    if (mode === 'supabase' && supabase) {
      // Bersihkan transaksi yang sudah dihapus ke Tempat Sampah agar FK ON DELETE RESTRICT tidak memblokir
      const { error: purgeErr } = await supabase
        .from('transactions')
        .delete()
        .not('deleted_at', 'is', null)
        .or(`wallet_id.eq.${id},wallet_tujuan_id.eq.${id}`)
      if (purgeErr && !purgeErr.message.toLowerCase().includes('deleted_at')) {
        throw new Error(purgeErr.message)
      }

      const { error } = await supabase.from('wallets').delete().eq('id', id)
      if (error) {
        if (error.code === '23503') {
          throw new Error(
            'Dompet masih terhubung dengan data lain di server. Kosongkan Tempat Sampah atau hapus aturan automasi terkait terlebih dahulu.'
          )
        }
        throw new Error(error.message)
      }
    }
    setState((prev) => ({
      ...prev,
      wallets: prev.wallets.filter((w) => w.id !== id),
      transactions: prev.transactions.filter(
        (t) => !(Boolean(t.deleted_at) && (t.wallet_id === id || t.wallet_tujuan_id === id))
      ),
      profile:
        prev.profile.dompet_default_id === id
          ? { ...prev.profile, dompet_default_id: null }
          : prev.profile,
    }))
  }

  // ---- BUDGETS & CATEGORIES ----
  const upsertBudget = async (categoryId: string, batas: number, periode = getCurrentPeriodYM()) => {
    const existing = state.budgets.find((b) => b.category_id === categoryId && b.periode === periode)
    if (mode === 'supabase' && supabase) {
      if (existing) {
        const { error } = await supabase.from('budgets').update({ batas }).eq('id', existing.id)
        if (error) throw new Error(error.message)
      } else {
        const uid = await getSupabaseUserId()
        const { data, error } = await supabase
          .from('budgets')
          .insert({ user_id: uid, periode, category_id: categoryId, batas })
          .select()
          .single()
        if (error) throw new Error(error.message)
        if (data) {
          const item = { ...(data as BudgetItem), batas: Number((data as BudgetItem).batas) || 0 }
          setState((prev) => ({ ...prev, budgets: [...prev.budgets, item] }))
          return
        }
      }
    }
    setState((prev) => ({
      ...prev,
      budgets: existing
        ? prev.budgets.map((b) => (b.id === existing.id ? { ...b, batas } : b))
        : [...prev.budgets, { id: generateId(), periode, category_id: categoryId, batas }],
    }))
  }

  const applyBudgetPlan = async (plan: BudgetPlanDraft) => {
    const periode = getCurrentPeriodYM()
    await updateProfile({
      persen_kebutuhan: plan.persen_kebutuhan,
      persen_keinginan: plan.persen_keinginan,
      persen_tabungan: plan.persen_tabungan,
    })

    const validItems = plan.items.filter((item) => item.category_id && item.batas > 0)
    if (validItems.length === 0) return

    const updatedMap = new Map<string, BudgetItem>()
    for (const b of state.budgets) {
      updatedMap.set(`${b.periode}::${b.category_id}`, b)
    }

    if (mode === 'supabase' && supabase) {
      const uid = await getSupabaseUserId()
      for (const item of validItems) {
        const key = `${periode}::${item.category_id}`
        const existing = updatedMap.get(key)
        if (existing) {
          const { error } = await supabase
            .from('budgets')
            .update({ batas: item.batas })
            .eq('id', existing.id)
          if (error) throw new Error(error.message)
          updatedMap.set(key, { ...existing, batas: item.batas })
        } else {
          const { data, error } = await supabase
            .from('budgets')
            .insert({ user_id: uid, periode, category_id: item.category_id, batas: item.batas })
            .select()
            .single()
          if (error) throw new Error(error.message)
          if (data) {
            const created = { ...(data as BudgetItem), batas: Number((data as BudgetItem).batas) || 0 }
            updatedMap.set(key, created)
          }
        }
      }
    } else {
      for (const item of validItems) {
        const key = `${periode}::${item.category_id}`
        const existing = updatedMap.get(key)
        if (existing) {
          updatedMap.set(key, { ...existing, batas: item.batas })
        } else {
          updatedMap.set(key, {
            id: generateId(),
            periode,
            category_id: item.category_id,
            batas: item.batas,
          })
        }
      }
    }

    setState((prev) => ({
      ...prev,
      budgets: Array.from(updatedMap.values()),
    }))
    setPendingSalaryOffer(null)
  }

  const addCategory = async (cat: Omit<Category, 'id'>) => {
    if (mode === 'supabase' && supabase) {
      const uid = await getSupabaseUserId()
      const { data, error } = await supabase
        .from('categories')
        .insert({ ...cat, user_id: uid })
        .select()
        .single()
      if (error) throw new Error(error.message)
      if (data) setState((prev) => ({ ...prev, categories: [...prev.categories, data as Category] }))
      return
    }
    setState((prev) => ({
      ...prev,
      categories: [...prev.categories, { ...cat, id: generateId() }],
    }))
  }

  const deleteCategory = async (id: string) => {
    if (mode === 'supabase' && supabase) {
      const { error } = await supabase.from('categories').delete().eq('id', id)
      if (error) throw new Error(error.message)
    }
    setState((prev) => ({
      ...prev,
      categories: prev.categories.filter((c) => c.id !== id),
      budgets: prev.budgets.filter((b) => b.category_id !== id),
    }))
  }

  // ---- GOALS, ASSETS, DEBTS, RECURRING ----
  const addGoal = async (goal: Omit<Goal, 'id'>) => {
    if (mode === 'supabase' && supabase) {
      const uid = await getSupabaseUserId()
      const { data, error } = await supabase
        .from('goals')
        .insert({ ...goal, tanggal_target: goal.tanggal_target || null, user_id: uid })
        .select()
        .single()
      if (error) throw new Error(error.message)
      if (data) {
        const g = {
          ...(data as Goal),
          target: Number((data as Goal).target) || 0,
          terkumpul: Number((data as Goal).terkumpul) || 0,
        }
        setState((prev) => ({ ...prev, goals: [...prev.goals, g] }))
      }
      return
    }
    setState((prev) => ({ ...prev, goals: [...prev.goals, { ...goal, id: generateId() }] }))
  }

  const updateGoal = async (id: string, patch: Partial<Goal>) => {
    if (mode === 'supabase' && supabase) {
      const { error } = await supabase.from('goals').update(patch).eq('id', id)
      if (error) throw new Error(error.message)
    }
    setState((prev) => ({
      ...prev,
      goals: prev.goals.map((g) => (g.id === id ? { ...g, ...patch } : g)),
    }))
  }

  const deleteGoal = async (id: string) => {
    if (mode === 'supabase' && supabase) {
      const { error } = await supabase.from('goals').delete().eq('id', id)
      if (error) throw new Error(error.message)
    }
    setState((prev) => ({ ...prev, goals: prev.goals.filter((g) => g.id !== id) }))
  }

  const addAsset = async (asset: Omit<AssetItem, 'id'>) => {
    if (mode === 'supabase' && supabase) {
      const uid = await getSupabaseUserId()
      const { data, error } = await supabase
        .from('assets')
        .insert({ ...asset, goal_id: asset.goal_id || null, user_id: uid })
        .select()
        .single()
      if (error) throw new Error(error.message)
      if (data) {
        const a = {
          ...(data as AssetItem),
          nilai_modal: Number((data as AssetItem).nilai_modal) || 0,
          nilai_kini: Number((data as AssetItem).nilai_kini) || 0,
        }
        setState((prev) => ({ ...prev, assets: [...prev.assets, a] }))
      }
      return
    }
    setState((prev) => ({ ...prev, assets: [...prev.assets, { ...asset, id: generateId() }] }))
  }

  const updateAsset = async (id: string, patch: Partial<AssetItem>) => {
    if (mode === 'supabase' && supabase) {
      const { error } = await supabase.from('assets').update(patch).eq('id', id)
      if (error) throw new Error(error.message)
    }
    setState((prev) => ({
      ...prev,
      assets: prev.assets.map((a) => (a.id === id ? { ...a, ...patch } : a)),
    }))
  }

  const deleteAsset = async (id: string) => {
    if (mode === 'supabase' && supabase) {
      const { error } = await supabase.from('assets').delete().eq('id', id)
      if (error) throw new Error(error.message)
    }
    setState((prev) => ({ ...prev, assets: prev.assets.filter((a) => a.id !== id) }))
  }

  const addDebt = async (debt: Omit<DebtItem, 'id'>) => {
    if (mode === 'supabase' && supabase) {
      const uid = await getSupabaseUserId()
      const { data, error } = await supabase
        .from('debts')
        .insert({ ...debt, jatuh_tempo: debt.jatuh_tempo || null, user_id: uid })
        .select()
        .single()
      if (error) throw new Error(error.message)
      if (data) {
        const d = {
          ...(data as DebtItem),
          total: Number((data as DebtItem).total) || 0,
          sisa: Number((data as DebtItem).sisa) || 0,
        }
        setState((prev) => ({ ...prev, debts: [...prev.debts, d] }))
      }
      return
    }
    setState((prev) => ({ ...prev, debts: [...prev.debts, { ...debt, id: generateId() }] }))
  }

  const payDebt = async (id: string, amount: number, walletId: string) => {
    const target = state.debts.find((d) => d.id === id)
    if (!target || amount <= 0) return
    if (!walletId) {
      throw new Error('Tambahkan minimal 1 dompet dulu sebelum mencatat pembayaran.')
    }
    const nextSisa = Math.max(0, target.sisa - amount)
    const lunas = nextSisa === 0

    await addTransaction({
      tanggal: getTodayISO(),
      tipe: target.arah === 'utang' ? 'keluar' : 'masuk',
      nominal: amount,
      wallet_id: walletId,
      category_id: null,
      judul:
        target.arah === 'utang' ? `Bayar Utang: ${target.pihak}` : `Terima Piutang: ${target.pihak}`,
      catatan: target.catatan || 'Pembayaran tercatat otomatis dari menu Utang',
      sumber: 'manual',
    })

    if (mode === 'supabase' && supabase) {
      const { error } = await supabase.from('debts').update({ sisa: nextSisa, lunas }).eq('id', id)
      if (error) throw new Error(error.message)
    }
    setState((prev) => ({
      ...prev,
      debts: prev.debts.map((d) => (d.id === id ? { ...d, sisa: nextSisa, lunas } : d)),
    }))
  }

  const deleteDebt = async (id: string) => {
    if (mode === 'supabase' && supabase) {
      const { error } = await supabase.from('debts').delete().eq('id', id)
      if (error) throw new Error(error.message)
    }
    setState((prev) => ({ ...prev, debts: prev.debts.filter((d) => d.id !== id) }))
  }

  const addRecurring = async (rule: Omit<RecurringRule, 'id'>) => {
    if (mode === 'supabase' && supabase) {
      const uid = await getSupabaseUserId()
      const { data, error } = await supabase
        .from('recurring_rules')
        .insert({
          ...rule,
          wallet_tujuan_id: rule.wallet_tujuan_id || null,
          category_id: rule.category_id || null,
          user_id: uid,
        })
        .select()
        .single()
      if (error) throw new Error(error.message)
      if (data) {
        const r = { ...(data as RecurringRule), nominal: Number((data as RecurringRule).nominal) || 0 }
        setState((prev) => ({
          ...prev,
          recurringRules: [...prev.recurringRules, r],
        }))
      }
      return
    }
    setState((prev) => ({
      ...prev,
      recurringRules: [...prev.recurringRules, { ...rule, id: generateId() }],
    }))
  }

  const toggleRecurring = async (id: string) => {
    const target = state.recurringRules.find((r) => r.id === id)
    if (!target) return
    if (mode === 'supabase' && supabase) {
      const { error } = await supabase
        .from('recurring_rules')
        .update({ aktif: !target.aktif })
        .eq('id', id)
      if (error) throw new Error(error.message)
    }
    setState((prev) => ({
      ...prev,
      recurringRules: prev.recurringRules.map((r) =>
        r.id === id ? { ...r, aktif: !r.aktif } : r
      ),
    }))
  }

  const runRecurringNow = async (id: string) => {
    const rule = state.recurringRules.find((r) => r.id === id)
    if (!rule) return
    await addTransaction({
      tanggal: getTodayISO(),
      tipe: rule.tipe,
      nominal: rule.nominal,
      wallet_id: rule.wallet_id,
      wallet_tujuan_id: rule.wallet_tujuan_id,
      category_id: rule.category_id,
      judul: rule.nama,
      catatan: `Automasi (${rule.frekuensi})`,
      sumber: 'automasi',
    })
  }

  const deleteRecurring = async (id: string) => {
    if (mode === 'supabase' && supabase) {
      const { error } = await supabase.from('recurring_rules').delete().eq('id', id)
      if (error) throw new Error(error.message)
    }
    setState((prev) => ({
      ...prev,
      recurringRules: prev.recurringRules.filter((r) => r.id !== id),
    }))
  }

  // ---- AI ASSISTANT ----
  const sendAIMessage = async (text: string) => {
    const trimmed = text.trim()
    if (!trimmed) return

    const userMsg: AIMessage = {
      id: generateId(),
      role: 'user',
      isi: trimmed,
      status: 'info',
      created_at: new Date().toISOString(),
    }

    setState((prev) => ({ ...prev, aiMessages: [...prev.aiMessages, userMsg] }))

    if (aiDailyUsed >= aiDailyLimit) {
      const limitMsg: AIMessage = {
        id: generateId(),
        role: 'assistant',
        isi: `Batas **${aiDailyLimit} pesan AI** hari ini sudah tercapai. Kamu tetap bisa mencatat tanpa batas lewat tombol **Catat Manual** di bawah ini ya!`,
        status: 'info',
        fallbackText: trimmed,
        created_at: new Date().toISOString(),
      }
      setState((prev) => ({ ...prev, aiMessages: [...prev.aiMessages, limitMsg] }))
      return
    }

    setAiSending(true)
    try {
      const defaultWallet =
        state.wallets.find((w) => w.id === state.profile.dompet_default_id) || state.wallets[0]

      if (mode === 'supabase' && supabase) {
        const period = getPeriodProgress(state.profile.awal_periode)
        const monthTx = activeTransactions.filter((t) =>
          isDateInPeriod(t.tanggal, period.startISO, period.endISO)
        )
        const totalIn = monthTx.filter((t) => t.tipe === 'masuk').reduce((s, t) => s + t.nominal, 0)
        const totalOut = monthTx.filter((t) => t.tipe === 'keluar').reduce((s, t) => s + t.nominal, 0)
        const totalLiquid = state.wallets.reduce((s, w) => s + (walletBalances[w.id] ?? w.saldo_awal), 0)

        const byCat = new Map<string, number>()
        monthTx
          .filter((t) => t.tipe === 'keluar')
          .forEach((t) => {
            const name = state.categories.find((c) => c.id === t.category_id)?.nama || 'Lainnya'
            byCat.set(name, (byCat.get(name) || 0) + t.nominal)
          })
        const topCats = Array.from(byCat.entries())
          .sort((a, b) => b[1] - a[1])
          .slice(0, 3)
          .map(([k, v]) => `${k} Rp${v}`)
          .join(', ')

        const currentYM = getCurrentPeriodYM()
        const activeBudgetTotal = state.budgets
          .filter((b) => b.periode === currentYM)
          .reduce((s, b) => s + b.batas, 0)

        const summaryContext = [
          `Saldo total: Rp${totalLiquid}`,
          `Masuk periode: Rp${totalIn}`,
          `Keluar periode: Rp${totalOut}`,
          `Rasio: ${state.profile.persen_kebutuhan}/${state.profile.persen_keinginan}/${state.profile.persen_tabungan}`,
          `Anggaran aktif: Rp${activeBudgetTotal}`,
          topCats ? `Top keluar: ${topCats}` : '',
        ]
          .filter(Boolean)
          .join(' | ')
          .slice(0, 410)

        const { data: sessionData } = await supabase.auth.getSession()
        const accessToken = sessionData.session?.access_token
        if (!accessToken) {
          throw new Error('Sesi login belum aktif. Silakan keluar lalu masuk kembali.')
        }

        const { data, error } = await supabase.functions.invoke('ai-assistant', {
          headers: {
            Authorization: `Bearer ${accessToken}`,
          },
          body: {
            message: trimmed,
            wallets: state.wallets.map((w) => w.nama),
            categories: state.categories.map((c) => `${c.nama} (${c.tipe})`),
            defaultWallet: defaultWallet?.nama || 'Tunai',
            summaryContext,
            aliases: aiAliases.map((a) => `${a.singkatan} = ${a.arti}`),
          },
        })

        if (error || !data) {
          let detail = error?.message || 'AI tidak merespons'
          try {
            const ctxRes = (error as any)?.context
            if (ctxRes && typeof ctxRes.json === 'function') {
              const errBody = await ctxRes.json()
              if (errBody?.message || errBody?.error) {
                detail = `${errBody.message || errBody.error}`
              }
            }
          } catch {
            // ignore body parse failure
          }
          throw new Error(detail)
        }

        const mappedDrafts: DraftTransaction[] = (data.drafts || []).map((d: any) => {
          const matchedWallet =
            state.wallets.find((w) => w.nama.toLowerCase() === String(d.dompet_nama || '').toLowerCase()) ||
            defaultWallet
          const matchedTarget = d.dompet_tujuan_nama
            ? state.wallets.find(
                (w) => w.nama.toLowerCase() === String(d.dompet_tujuan_nama).toLowerCase()
              )
            : null
          const matchedCat = state.categories.find(
            (c) => c.nama.toLowerCase() === String(d.kategori_nama || '').toLowerCase()
          )
          const normalizedDraftType = normalizeTxType(d.tipe)
          return {
            id: generateId(),
            tipe: normalizedDraftType,
            nominal: normalizeNominal(d.nominal),
            judul: d.judul || d.kategori_nama || 'Transaksi',
            kategori_nama: matchedCat?.nama || d.kategori_nama || 'Lainnya',
            category_id: matchedCat?.id || null,
            dompet_nama: matchedWallet?.nama || d.dompet_nama || 'Tunai',
            wallet_id: matchedWallet?.id,
            dompet_tujuan_nama: matchedTarget?.nama || d.dompet_tujuan_nama || null,
            wallet_tujuan_id: matchedTarget?.id || null,
            tanggal: d.tanggal || getTodayISO(),
            catatan: d.catatan || '',
            perlu_cek_dompet: Boolean(d.perlu_cek_dompet),
            perlu_cek_kategori: Boolean(d.perlu_cek_kategori),
          }
        })

        let mappedBudgetPlan: BudgetPlanDraft | undefined
        if (data.budget_plan && Number(data.budget_plan.gaji) > 0) {
          const rawBp = data.budget_plan
          const gaji = normalizeNominal(rawBp.gaji)
          const keb = Math.max(0, Math.min(100, Math.round(Number(rawBp.persen_kebutuhan) || 50)))
          const kei = Math.max(0, Math.min(100, Math.round(Number(rawBp.persen_keinginan) || 30)))
          const tab = Math.max(0, Math.min(100, Math.round(Number(rawBp.persen_tabungan) || 20)))
          const validRatio = keb + kei + tab === 100

          const rawItems: BudgetPlanItem[] = Array.isArray(rawBp.items)
            ? rawBp.items
                .map((it: any) => {
                  const matched = state.categories.find(
                    (c) =>
                      c.tipe === 'keluar' &&
                      c.nama.toLowerCase() === String(it.kategori_nama || '').toLowerCase()
                  )
                  if (!matched) return null
                  const batas = normalizeNominal(it.batas)
                  if (batas <= 0) return null
                  return {
                    category_id: matched.id,
                    kategori_nama: matched.nama,
                    kelompok:
                      matched.kelompok === 'pemasukan'
                        ? 'kebutuhan'
                        : (matched.kelompok as BudgetPlanItem['kelompok']),
                    batas,
                  }
                })
                .filter(Boolean) as BudgetPlanItem[]
            : []

          if (rawItems.length > 0 && validRatio) {
            mappedBudgetPlan = {
              gaji,
              persen_kebutuhan: keb,
              persen_keinginan: kei,
              persen_tabungan: tab,
              items: rawItems,
              ringkasan: typeof rawBp.ringkasan === 'string' ? rawBp.ringkasan : undefined,
            }
          } else {
            mappedBudgetPlan = buildCategoryBudgetAllocation(
              gaji,
              validRatio ? keb : 50,
              validRatio ? kei : 30,
              validRatio ? tab : 20,
              state.categories
            )
          }
        }

        const hasActionCard = mappedDrafts.length > 0 || Boolean(mappedBudgetPlan)
        const replyMsg: AIMessage = {
          id: generateId(),
          role: 'assistant',
          isi: data.reply,
          drafts: mappedDrafts.length > 0 ? mappedDrafts : undefined,
          budgetPlan: mappedBudgetPlan,
          status: hasActionCard ? 'draf' : 'info',
          provider: data.provider || 'groq',
          created_at: new Date().toISOString(),
        }
        setState((prev) => ({
          ...prev,
          aiMessages: [...prev.aiMessages, replyMsg],
          aiDailyCount: {
            date: getTodayISO(),
            count: typeof data.quotaUsed === 'number' ? data.quotaUsed : aiDailyUsed + 1,
          },
        }))
        return
      }

      // Local preview mode: tiny delay for natural chat feel
      await new Promise((r) => setTimeout(r, 380))
      const parsed = parseMessageLocally(
        trimmed,
        state.wallets,
        state.categories,
        activeTransactions,
        state.profile.dompet_default_id,
        state.profile,
        state.budgets
      )

      const hasLocalCard = parsed.drafts.length > 0 || Boolean(parsed.budgetPlan)
      const replyMsg: AIMessage = {
        id: generateId(),
        role: 'assistant',
        isi: parsed.reply,
        drafts: parsed.drafts.length > 0 ? parsed.drafts : undefined,
        budgetPlan: parsed.budgetPlan,
        status: hasLocalCard ? 'draf' : 'info',
        provider: 'lokal',
        created_at: new Date().toISOString(),
      }
      setState((prev) => ({
        ...prev,
        aiMessages: [...prev.aiMessages, replyMsg],
        aiDailyCount: { date: getTodayISO(), count: aiDailyUsed + 1 },
      }))
    } catch (err) {
      const reason = err instanceof Error && err.message ? err.message : 'Layanan AI sedang sibuk.'
      console.error('Rupera AI error:', err)
      const errMsg: AIMessage = {
        id: generateId(),
        role: 'assistant',
        isi: `Gagal memproses pesan (${reason}). Kamu bisa langsung simpan pakai tombol **Catat Manual** di bawah, karena catatanmu sudah saya isikan otomatis.`,
        status: 'info',
        fallbackText: trimmed,
        created_at: new Date().toISOString(),
      }
      setState((prev) => ({ ...prev, aiMessages: [...prev.aiMessages, errMsg] }))
    } finally {
      setAiSending(false)
    }
  }

  const confirmAIDrafts = async (messageId: string, drafts: DraftTransaction[]) => {
    let availableWallets = state.wallets

    // Jika user belum punya dompet sama sekali, otomatis buatkan dompet "Tunai" agar transaksi bisa tersimpan
    if (availableWallets.length === 0) {
      if (mode === 'supabase' && supabase) {
        const uid = await getSupabaseUserId()
        const { data: createdWallet, error: wErr } = await supabase
          .from('wallets')
          .insert({
            user_id: uid,
            nama: 'Tunai',
            tipe: 'tunai',
            saldo_awal: 0,
            ikon: '💵',
            warna: '#157A52',
          })
          .select()
          .single()
        if (wErr || !createdWallet) {
          throw new Error('Dompet belum tersedia. Tambahkan 1 dompet dulu di menu Dompet.')
        }
        const normalizedWallet: Wallet = {
          ...(createdWallet as Wallet),
          saldo_awal: normalizeSignedAmount((createdWallet as Wallet).saldo_awal),
        }
        availableWallets = [normalizedWallet]
        setState((prev) => ({ ...prev, wallets: [normalizedWallet, ...prev.wallets] }))
      } else {
        const w: Wallet = {
          id: generateId(),
          nama: 'Tunai',
          tipe: 'tunai',
          saldo_awal: 0,
          ikon: '💵',
          warna: '#157A52',
        }
        availableWallets = [w]
        setState((prev) => ({ ...prev, wallets: [w] }))
      }
    }

    const defaultWallet =
      availableWallets.find((w) => w.id === state.profile.dompet_default_id) || availableWallets[0]

    let savedCount = 0
    let totalSaved = 0

    for (const d of drafts) {
      const nominal = Math.round(Number(d.nominal) || 0)
      if (nominal <= 0) continue

      const walletId =
        (d.wallet_id && availableWallets.some((w) => w.id === d.wallet_id) ? d.wallet_id : undefined) ||
        availableWallets.find((w) => w.nama.toLowerCase() === (d.dompet_nama || '').toLowerCase())?.id ||
        defaultWallet?.id

      if (!walletId) {
        throw new Error('Dompet tidak ditemukan. Pilih dompet pada kartu konfirmasi.')
      }

      const categoryId =
        d.tipe === 'transfer'
          ? null
          : (d.category_id && state.categories.some((c) => c.id === d.category_id)
              ? d.category_id
              : state.categories.find(
                  (c) => c.nama.toLowerCase() === (d.kategori_nama || '').toLowerCase()
                )?.id || null)

      const targetWalletId =
        d.tipe === 'transfer'
          ? (d.wallet_tujuan_id && availableWallets.some((w) => w.id === d.wallet_tujuan_id)
              ? d.wallet_tujuan_id
              : availableWallets.find(
                  (w) => w.nama.toLowerCase() === (d.dompet_tujuan_nama || '').toLowerCase()
                )?.id || null)
          : null

      if (d.tipe === 'transfer' && (!targetWalletId || targetWalletId === walletId)) {
        throw new Error('Untuk transfer, pilih dompet tujuan yang berbeda dari dompet asal.')
      }

      await addTransaction({
        tanggal: d.tanggal || getTodayISO(),
        tipe: d.tipe,
        nominal,
        wallet_id: walletId,
        wallet_tujuan_id: targetWalletId,
        category_id: categoryId,
        judul: d.judul || d.kategori_nama || 'Transaksi',
        catatan: d.catatan || '',
        sumber: 'ai',
      })
      savedCount += 1
      totalSaved += nominal
    }

    if (savedCount === 0) {
      throw new Error('Tidak ada transaksi valid untuk disimpan (pastikan nominal > 0).')
    }

    const doneNote: AIMessage = {
      id: generateId(),
      role: 'assistant',
      isi: `Tercatat. **${savedCount} transaksi** senilai **${formatRupiah(totalSaved)}** berhasil disimpan ke dompetmu.`,
      status: 'info',
      created_at: new Date().toISOString(),
    }

    setState((prev) => ({
      ...prev,
      aiMessages: [
        ...prev.aiMessages.map((m) =>
          m.id === messageId ? { ...m, drafts, status: 'dikonfirmasi' as const } : m
        ),
        doneNote,
      ],
    }))
  }

  const confirmAIBudgetPlan = async (messageId: string, plan: BudgetPlanDraft) => {
    await applyBudgetPlan(plan)
    const count = plan.items.filter((it) => it.batas > 0).length
    const doneNote: AIMessage = {
      id: generateId(),
      role: 'assistant',
      isi: `Anggaran bulan ini berhasil diterapkan ke **${count} kategori** dengan rasio **${plan.persen_kebutuhan}/${plan.persen_keinginan}/${plan.persen_tabungan}** dari gaji **${formatRupiah(plan.gaji)}**. Kamu bisa melihat dan mengubahnya kapan saja di menu Anggaran.`,
      status: 'info',
      created_at: new Date().toISOString(),
    }
    setState((prev) => ({
      ...prev,
      aiMessages: [
        ...prev.aiMessages.map((m) =>
          m.id === messageId ? { ...m, budgetPlan: plan, status: 'dikonfirmasi' as const } : m
        ),
        doneNote,
      ],
    }))
  }

  const scanReceiptPhoto = async (dataUrl: string): Promise<ReceiptScanResult> => {
    const fallback = (errorDetail?: string): ReceiptScanResult => ({
      judul: 'Belanja Struk',
      nominal: 0,
      tanggal: getTodayISO(),
      kategori_nama: 'Belanja',
      catatan: '',
      provider: 'manual_fallback',
      errorDetail,
    })
    if (mode !== 'supabase' || !supabase) {
      await new Promise((r) => setTimeout(r, 420))
      return fallback('Mode lokal belum terhubung ke layanan Vision AI')
    }
    try {
      const { data: sessionData } = await supabase.auth.getSession()
      const accessToken = sessionData.session?.access_token
      if (!accessToken) return fallback('Sesi login belum aktif')

      const { data, error } = await supabase.functions.invoke('ai-assistant', {
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
        body: {
          action: 'scan_receipt',
          imageDataUrl: dataUrl,
          categories: state.categories.filter((c) => c.tipe === 'keluar').map((c) => c.nama),
          wallets: state.wallets.map((w) => `${w.nama} (${w.tipe})`),
        },
      })

      if (error || !data) {
        let detail = error?.message || 'Layanan pembaca struk belum merespons'
        try {
          const ctxRes = (error as any)?.context
          if (ctxRes && typeof ctxRes.json === 'function') {
            const errBody = await ctxRes.json()
            if (errBody?.message || errBody?.error) {
              detail = String(errBody.message || errBody.error)
            }
          }
        } catch {
          // ignore
        }
        return fallback(detail)
      }

      const r = data.receipt ?? data
      if (!r || (typeof r.nominal === 'undefined' && !r.judul)) {
        return fallback('Format respons OCR tidak dikenali')
      }

      const parsedNominal =
        typeof r.nominal === 'string'
          ? normalizeNominal(Number(r.nominal.replace(/[.,]\d{2}$/, '').replace(/\D/g, '')))
          : normalizeNominal(r.nominal)

      return {
        judul: String(r.judul || 'Belanja Struk').slice(0, 60),
        nominal: parsedNominal,
        tanggal: /^\d{4}-\d{2}-\d{2}$/.test(String(r.tanggal || '')) ? String(r.tanggal) : getTodayISO(),
        kategori_nama: String(r.kategori_nama || 'Belanja'),
        metode_bayar: typeof r.metode_bayar === 'string' ? r.metode_bayar : undefined,
        dompet_nama: typeof r.dompet_nama === 'string' ? r.dompet_nama : undefined,
        catatan: String(r.catatan || '').slice(0, 140),
        item_count: typeof r.item_count === 'number' ? r.item_count : undefined,
        breakdown: r.breakdown && typeof r.breakdown === 'object' ? r.breakdown : undefined,
        provider: 'vision',
      }
    } catch (err) {
      return fallback(err instanceof Error ? err.message : 'Gagal menghubungi layanan OCR')
    }
  }

  const cancelAIDraft = (messageId: string) => {
    setState((prev) => ({
      ...prev,
      aiMessages: prev.aiMessages.map((m) =>
        m.id === messageId ? { ...m, status: 'batal' as const } : m
      ),
    }))
  }

  const clearAIChat = () => {
    setState((prev) => ({
      ...prev,
      aiMessages: createInitialState(prev.profile.email, prev.profile.nama).aiMessages,
    }))
  }

  // ---- UTILITIES ----
  const exportTransactionsCSV = () => {
    const sanitizeCsvText = (raw: string) => {
      const cleaned = raw.replace(/\r?\n/g, ' ')
      const safe = /^[=+\-@\t\r]/.test(cleaned) ? `'${cleaned}` : cleaned
      return `"${safe.replace(/"/g, '""')}"`
    }

    const header = ['Tanggal', 'Tipe', 'Judul', 'Kategori', 'Dompet', 'Nominal', 'Sumber', 'Catatan']
    const rows = activeTransactions.map((tx) => {
      const cat = state.categories.find((c) => c.id === tx.category_id)?.nama || 'Transfer'
      const wal = state.wallets.find((w) => w.id === tx.wallet_id)?.nama || '-'
      return [
        tx.tanggal,
        tx.tipe,
        sanitizeCsvText(tx.judul || ''),
        sanitizeCsvText(cat),
        sanitizeCsvText(wal),
        tx.nominal,
        tx.sumber,
        sanitizeCsvText(tx.catatan || ''),
      ].join(',')
    })
    const csv = '\uFEFF' + [header.join(','), ...rows].join('\r\n')
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `rupera-transaksi-${getTodayISO()}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  const resetLocalData = () => {
    const fresh = createInitialState(state.profile.email, state.profile.nama)
    setState(fresh)
  }

  const clearToEmptyLocal = () => {
    setState((prev) => ({
      ...prev,
      transactions: [],
      budgets: [],
      goals: [],
      assets: [],
      debts: [],
      recurringRules: [],
      wallets: prev.wallets.slice(0, 1).map((w) => ({ ...w, saldo_awal: 0 })),
    }))
  }

  const setReportRange = (range: ReportRangeOption) => {
    setReportRangeState(range)
    try {
      localStorage.setItem(REPORT_RANGE_KEY, range)
    } catch {
      // ignore storage quota errors
    }
  }

  const saveAIAliases = async (aliases: AIAlias[]) => {
    setAiAliases(aliases)
    try {
      localStorage.setItem(AI_ALIASES_KEY, JSON.stringify(aliases))
    } catch {
      // ignore
    }
    if (mode === 'supabase' && supabase) {
      const uid = await getSupabaseUserId()
      const { error } = await supabase
        .from('profiles')
        .update({ ai_aliases: aliases })
        .eq('id', uid)
      if (error) {
        const missingCol =
          error.code === '42703' ||
          error.code === 'PGRST204' ||
          error.message.toLowerCase().includes('ai_aliases')
        if (!missingCol) throw new Error(error.message)
      }
    }
  }

  const saveNotificationPrefs = async (prefs: NotificationPrefs) => {
    setNotificationPrefs(prefs)
    try {
      localStorage.setItem(NOTIF_PREFS_KEY, JSON.stringify(prefs))
    } catch {
      // ignore
    }
    if (mode === 'supabase' && supabase) {
      const uid = await getSupabaseUserId()
      const { error } = await supabase
        .from('profiles')
        .update({ notif_prefs: prefs })
        .eq('id', uid)
      if (error) {
        const missingCol =
          error.code === '42703' ||
          error.code === 'PGRST204' ||
          error.message.toLowerCase().includes('notif_prefs')
        if (!missingCol) throw new Error(error.message)
      }
    }
  }

  const savePushSubToSupabase = async (sub: SerializedPushSub) => {
    if (mode !== 'supabase' || !supabase) return
    const uid = await getSupabaseUserId()
    if (!uid) {
      throw new Error('Sesi login belum aktif. Masuk ulang lalu coba lagi.')
    }
    const { error } = await supabase.from('push_subscriptions').upsert(
      {
        user_id: uid,
        endpoint: sub.endpoint,
        p256dh: sub.p256dh,
        auth: sub.auth,
        device_label: sub.deviceLabel,
      },
      { onConflict: 'endpoint' }
    )
    if (error) {
      if (error.code === '42P01' || error.message.toLowerCase().includes('push_subscriptions')) {
        throw new Error(
          'Tabel push_subscriptions belum dibuat. Jalankan migrasi 005_web_push_notifications.sql di Supabase terlebih dahulu.'
        )
      }
      throw new Error(error.message)
    }
  }

  const enableWebPush = async () => {
    const vapidPub = (import.meta.env.VITE_VAPID_PUBLIC_KEY || '').trim()
    let sub = await subscribeDeviceToPush(vapidPub)
    if (mode === 'supabase' && supabase) {
      try {
        await savePushSubToSupabase(sub)
      } catch (err) {
        // Jika endpoint lama masih terikat sesi/akun lain, buat subscription baru lalu simpan ulang
        await unsubscribeDeviceFromPush().catch(() => {})
        sub = await subscribeDeviceToPush(vapidPub)
        await savePushSubToSupabase(sub)
      }
      await saveNotificationPrefs(notificationPrefs)
    }
    setPushSubscribed(true)
  }

  const disableWebPush = async () => {
    const endpoint = await unsubscribeDeviceFromPush()
    if (endpoint && mode === 'supabase' && supabase) {
      await supabase.from('push_subscriptions').delete().eq('endpoint', endpoint)
    }
    setPushSubscribed(false)
  }

  const sendTestPush = async (): Promise<{ sent: number; failed: number }> => {
    if (mode !== 'supabase' || !supabase) {
      if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
        new Notification('Rupera.', {
          body: 'Notifikasi uji lokal aktif.',
          icon: '/icon-192.png',
        })
        return { sent: 1, failed: 0 }
      }
      throw new Error('Mode uji Web Push penuh memerlukan koneksi Supabase Cloud.')
    }

    // Pastikan subscription perangkat saat ini benar-benar sudah tersimpan di database
    let activeSerialized: SerializedPushSub | null = null
    const existingSub = await getActivePushSubscription()
    if (existingSub) {
      activeSerialized = serializePushSubscription(existingSub)
      if (activeSerialized) {
        try {
          await savePushSubToSupabase(activeSerialized)
        } catch {
          await enableWebPush()
          const refreshed = await getActivePushSubscription()
          activeSerialized = refreshed ? serializePushSubscription(refreshed) : null
        }
      }
    } else {
      await enableWebPush()
      const refreshed = await getActivePushSubscription()
      activeSerialized = refreshed ? serializePushSubscription(refreshed) : null
    }

    const { data: sessionData } = await supabase.auth.getSession()
    const accessToken = sessionData.session?.access_token
    if (!accessToken) {
      throw new Error('Sesi login belum aktif. Masuk ulang lalu coba lagi.')
    }

    const { data, error } = await supabase.functions.invoke('send-push', {
      headers: { Authorization: `Bearer ${accessToken}` },
      body: { mode: 'test', subscription: activeSerialized },
    })

    if (error || !data?.ok) {
      let detail = error?.message || 'Gagal mengirim notifikasi uji.'
      try {
        const ctxRes = (error as any)?.context
        if (ctxRes && typeof ctxRes.json === 'function') {
          const errBody = await ctxRes.json()
          if (errBody?.error) detail = errBody.error
        }
      } catch {
        // ignore
      }
      throw new Error(detail)
    }

    return { sent: Number(data.sent) || 0, failed: Number(data.failed) || 0 }
  }

  const enableAppPin = async (pin: string) => {
    const hash = await computePinHash(pin)
    localStorage.setItem(PIN_HASH_KEY, hash)
    setAppPinEnabled(true)
    setPinUnlocked(true)
  }

  const verifyAppPin = async (pin: string) => {
    const stored = localStorage.getItem(PIN_HASH_KEY)
    if (!stored) {
      setPrivacyMode(true)
      setPinUnlocked(true)
      return true
    }
    const hash = await computePinHash(pin)
    const ok = hash === stored
    if (ok) {
      setPrivacyMode(true)
      setPinUnlocked(true)
    }
    return ok
  }

  const disableAppPin = () => {
    localStorage.removeItem(PIN_HASH_KEY)
    setAppPinEnabled(false)
    setPinUnlocked(true)
  }

  const signOutOtherDevices = async () => {
    if (mode === 'supabase' && supabase) {
      const { error } = await supabase.auth.signOut({ scope: 'others' })
      if (error) throw new Error(error.message)
    }
  }

  const deleteAccount = async (confirmText: string) => {
    if (confirmText.trim().toUpperCase() !== 'HAPUS') {
      throw new Error('Ketik HAPUS untuk mengonfirmasi penghapusan akun.')
    }
    if (mode === 'supabase' && supabase) {
      const { data: sessionData } = await supabase.auth.getSession()
      const accessToken = sessionData.session?.access_token
      if (!accessToken) {
        throw new Error('Sesi login tidak ditemukan. Masuk ulang lalu coba lagi.')
      }
      const { data, error } = await supabase.functions.invoke('delete-account', {
        headers: { Authorization: `Bearer ${accessToken}` },
        body: { confirmText: 'HAPUS' },
      })
      if (error || !data?.deleted) {
        let detail = error?.message || 'Gagal menghapus akun.'
        try {
          const ctxRes = (error as any)?.context
          if (ctxRes && typeof ctxRes.json === 'function') {
            const errBody = await ctxRes.json()
            if (errBody?.error) detail = errBody.error
          }
        } catch {
          // ignore
        }
        throw new Error(detail)
      }
      await supabase.auth.signOut()
      setState(createEmptyCloudState())
      setIsAuthenticated(false)
      return
    }
    localStorage.removeItem(STORAGE_KEY)
    localStorage.removeItem(AUTH_KEY)
    setState(createInitialState())
    setIsAuthenticated(false)
  }

  const importTransactionsCSV = async (
    csvText: string
  ): Promise<{ imported: number; skipped: number }> => {
    const cleanText = csvText.replace(/^\uFEFF/, '')
    const lines = cleanText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean)
    if (lines.length < 2) {
      throw new Error('File CSV kosong atau tidak memiliki baris transaksi.')
    }

    const parseRow = (line: string): string[] => {
      const out: string[] = []
      let cur = ''
      let inQuotes = false
      for (let i = 0; i < line.length; i++) {
        const ch = line[i]
        if (ch === '"') {
          if (inQuotes && line[i + 1] === '"') {
            cur += '"'
            i++
          } else {
            inQuotes = !inQuotes
          }
        } else if (ch === ',' && !inQuotes) {
          out.push(cur.trim())
          cur = ''
        } else {
          cur += ch
        }
      }
      out.push(cur.trim())
      return out
    }

    const defaultWallet =
      state.wallets.find((w) => w.id === state.profile.dompet_default_id) || state.wallets[0]
    if (!defaultWallet) {
      throw new Error('Buat minimal 1 dompet dulu sebelum mengimpor transaksi.')
    }

    let imported = 0
    let skipped = 0

    for (let i = 1; i < lines.length; i++) {
      const cols = parseRow(lines[i])
      if (cols.length < 6) {
        skipped++
        continue
      }
      const [rawDate, rawType, rawTitle, rawCat, rawWallet, rawNominal, , rawNote = ''] = cols
      const tipe =
        rawType === 'masuk' || rawType === 'keluar' ? rawType : null
      const nominal = Math.round(Number(String(rawNominal).replace(/[^\d.-]/g, '')) || 0)
      if (!tipe || nominal <= 0) {
        skipped++
        continue
      }
      const tanggal = /^\d{4}-\d{2}-\d{2}$/.test(rawDate) ? rawDate : getTodayISO()
      const cleanStr = (s: string) => s.replace(/^'/, '').trim()
      const wal =
        state.wallets.find((w) => w.nama.toLowerCase() === cleanStr(rawWallet).toLowerCase()) ||
        defaultWallet
      const cat = state.categories.find(
        (c) => c.nama.toLowerCase() === cleanStr(rawCat).toLowerCase() && c.tipe === tipe
      )

      await addTransaction({
        tanggal,
        tipe,
        nominal,
        wallet_id: wal.id,
        wallet_tujuan_id: null,
        category_id: cat?.id || null,
        judul: cleanStr(rawTitle) || cat?.nama || 'Impor CSV',
        catatan: cleanStr(rawNote),
        sumber: 'manual',
      })
      imported++
    }

    if (imported === 0) {
      throw new Error('Tidak ada baris transaksi valid yang bisa diimpor (cek format CSV Rupera).')
    }
    return { imported, skipped }
  }

  const exportBackupJSON = () => {
    const backup = {
      app: 'Rupera',
      version: '2.0',
      exported_at: new Date().toISOString(),
      profile: {
        nama: state.profile.nama,
        awal_periode: state.profile.awal_periode,
        persen_kebutuhan: state.profile.persen_kebutuhan,
        persen_keinginan: state.profile.persen_keinginan,
        persen_tabungan: state.profile.persen_tabungan,
        ukuran_teks: state.profile.ukuran_teks,
      },
      ai_aliases: aiAliases,
      wallets: state.wallets,
      categories: state.categories,
      transactions: activeTransactions,
      budgets: state.budgets,
      goals: state.goals,
      assets: state.assets,
      debts: state.debts,
      recurringRules: state.recurringRules,
    }
    const blob = new Blob([JSON.stringify(backup, null, 2)], {
      type: 'application/json;charset=utf-8;',
    })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `rupera-backup-${getTodayISO()}.json`
    a.click()
    URL.revokeObjectURL(url)
  }

  const restoreBackupJSON = async (
    jsonText: string
  ): Promise<{ wallets: number; transactions: number }> => {
    let parsed: any
    try {
      parsed = JSON.parse(jsonText)
    } catch {
      throw new Error('File backup bukan JSON yang valid.')
    }
    if (!parsed || (parsed.app !== 'Rupera' && parsed.app !== 'Cashly') || !Array.isArray(parsed.wallets)) {
      throw new Error('Format file backup Rupera tidak dikenali.')
    }

    if (Array.isArray(parsed.ai_aliases)) {
      await saveAIAliases(parsed.ai_aliases)
    }

    let addedWallets = 0
    const walletNameMap = new Map<string, string>()
    for (const w of state.wallets) {
      walletNameMap.set(w.nama.toLowerCase(), w.id)
    }

    for (const bw of parsed.wallets as Wallet[]) {
      if (!bw?.nama) continue
      const key = bw.nama.toLowerCase()
      if (!walletNameMap.has(key)) {
        await addWallet({
          nama: bw.nama,
          tipe: bw.tipe || 'bank',
          saldo_awal: Number(bw.saldo_awal) || 0,
          ikon: bw.ikon || '💳',
          warna: bw.warna || '#2F7BE5',
        })
        addedWallets++
      }
    }

    let addedTx = 0
    if (Array.isArray(parsed.transactions)) {
      const existingSig = new Set(
        activeTransactions.map((t) => `${t.tanggal}|${t.tipe}|${t.nominal}|${t.judul}`)
      )
      const fallbackWalletId = state.wallets[0]?.id
      for (const bt of parsed.transactions as Transaction[]) {
        if (!bt || bt.tipe === 'transfer' || !(Number(bt.nominal) > 0)) continue
        const sig = `${bt.tanggal}|${bt.tipe}|${bt.nominal}|${bt.judul}`
        if (existingSig.has(sig)) continue
        const targetWalId =
          state.wallets.find((w) => w.id === bt.wallet_id)?.id || fallbackWalletId
        if (!targetWalId) continue
        await addTransaction({
          tanggal: bt.tanggal || getTodayISO(),
          tipe: bt.tipe,
          nominal: Math.round(Number(bt.nominal)),
          wallet_id: targetWalId,
          wallet_tujuan_id: null,
          category_id: state.categories.find((c) => c.id === bt.category_id)?.id || null,
          judul: bt.judul || 'Transaksi Backup',
          catatan: bt.catatan || '',
          sumber: bt.sumber || 'manual',
        })
        addedTx++
      }
    }

    return { wallets: addedWallets, transactions: addedTx }
  }

  const submitFeedback = async (
    kategori: 'saran' | 'bug' | 'pertanyaan' | 'lainnya',
    pesan: string
  ) => {
    const clean = pesan.trim()
    if (clean.length < 3) {
      throw new Error('Tuliskan masukan minimal 3 karakter.')
    }
    if (mode === 'supabase' && supabase) {
      const uid = await getSupabaseUserId()
      const { error } = await supabase.from('feedback').insert({
        user_id: uid,
        kategori,
        pesan: clean.slice(0, 2000),
      })
      if (error) {
        if (error.code === '42P01' || error.message.toLowerCase().includes('feedback')) {
          throw new Error(
            'Tabel feedback belum dibuat di Supabase. Jalankan migrasi 004_profile_features.sql terlebih dahulu.'
          )
        }
        throw new Error(error.message)
      }
    }
  }

  return (
    <CashlyContext.Provider
      value={{
        mode,
        loading,
        isAuthenticated,
        privacyMode,
        privacyWaveActive,
        togglePrivacyMode: () => {
          setPrivacyWaveActive(false)
          setPrivacyMode((p) => !p)
        },
        reportRange,
        setReportRange,
        profile: state.profile,
        wallets: state.wallets,
        walletBalances,
        categories: state.categories,
        budgets: state.budgets,
        goals: state.goals,
        assets: state.assets,
        debts: state.debts,
        recurringRules: state.recurringRules,
        transactions: activeTransactions,
        trashedTransactions,
        aiMessages: state.aiMessages,
        aiSending,
        aiDailyUsed,
        aiDailyLimit,
        aiAliases,
        notificationPrefs,
        pushSupported,
        pushSubscribed,
        appPinEnabled,
        pinUnlocked,
        antiBoncosEnabled,
        setAntiBoncosEnabled,
        pendingSalaryOffer,
        dismissSalaryOffer,
        passwordRecovery,
        signIn,
        signUp,
        resetPassword,
        updatePassword,
        signOut,
        signOutOtherDevices,
        deleteAccount,
        updateProfile,
        setTextSize,
        saveAIAliases,
        saveNotificationPrefs,
        enableWebPush,
        disableWebPush,
        sendTestPush,
        enableAppPin,
        verifyAppPin,
        disableAppPin,
        addTransaction,
        updateTransaction,
        deleteTransaction,
        restoreTransaction,
        permanentlyDeleteTransaction,
        emptyTrash,
        addWallet,
        updateWallet,
        deleteWallet,
        upsertBudget,
        applyBudgetPlan,
        addCategory,
        deleteCategory,
        addGoal,
        updateGoal,
        deleteGoal,
        addAsset,
        updateAsset,
        deleteAsset,
        addDebt,
        payDebt,
        deleteDebt,
        addRecurring,
        toggleRecurring,
        runRecurringNow,
        deleteRecurring,
        sendAIMessage,
        confirmAIDrafts,
        confirmAIBudgetPlan,
        scanReceiptPhoto,
        cancelAIDraft,
        clearAIChat,
        exportTransactionsCSV,
        importTransactionsCSV,
        exportBackupJSON,
        restoreBackupJSON,
        submitFeedback,
        resetLocalData,
        clearToEmptyLocal,
      }}
    >
      {children}
    </CashlyContext.Provider>
  )
}

export function useCashly() {
  const ctx = useContext(CashlyContext)
  if (!ctx) throw new Error('useCashly must be used inside CashlyProvider')
  return ctx
}
