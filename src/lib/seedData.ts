import {
  AssetItem,
  BudgetItem,
  Category,
  DebtItem,
  Goal,
  RecurringRule,
  Transaction,
  UserProfile,
  Wallet,
} from '../types'
import { getCurrentPeriodYM, offsetDaysISO } from './format'

export function createSeedData(email = 'kevin@rupera.app', nama = 'Kevin') {
  const ym = getCurrentPeriodYM()

  const wallets: Wallet[] = [
    { id: 'w-bca', nama: 'BCA', tipe: 'bank', saldo_awal: 12_500_000, ikon: '🏦', warna: '#1E4E8C' },
    { id: 'w-mandiri', nama: 'Bank Mandiri', tipe: 'bank', saldo_awal: 4_850_000, ikon: '🏛️', warna: '#2F7BE5' },
    { id: 'w-gopay', nama: 'GoPay', tipe: 'ewallet', saldo_awal: 420_000, ikon: '📱', warna: '#00AED6' },
    { id: 'w-tunai', nama: 'Tunai', tipe: 'tunai', saldo_awal: 350_000, ikon: '💵', warna: '#22A06B' },
    {
      id: 'w-tabungan',
      nama: 'Dana Darurat',
      tipe: 'bank',
      parent_id: 'w-bca',
      saldo_awal: 15_000_000,
      ikon: '🛡️',
      warna: '#0F2747',
    },
    {
      id: 'w-cc',
      nama: 'BCA Everyday Card',
      tipe: 'kartu_kredit',
      saldo_awal: -650_000,
      limit_kredit: 10_000_000,
      ikon: '💳',
      warna: '#1E293B',
    },
  ]

  const categories: Category[] = [
    { id: 'c-bahan', nama: 'Bahan Makanan', ikon: '🥕', tipe: 'keluar', kelompok: 'kebutuhan' },
    { id: 'c-makan', nama: 'Makan & Minum', ikon: '🍜', tipe: 'keluar', kelompok: 'kebutuhan' },
    { id: 'c-transport', nama: 'Transportasi', ikon: '🚌', tipe: 'keluar', kelompok: 'kebutuhan' },
    { id: 'c-sewa', nama: 'Biaya Sewa', ikon: '🏠', tipe: 'keluar', kelompok: 'kebutuhan' },
    { id: 'c-listrik', nama: 'Listrik & Air', ikon: '⚡', tipe: 'keluar', kelompok: 'kebutuhan' },
    { id: 'c-wifi', nama: 'Wifi & Kuota', ikon: '🌐', tipe: 'keluar', kelompok: 'kebutuhan' },
    { id: 'c-sehat', nama: 'Kesehatan', ikon: '💊', tipe: 'keluar', kelompok: 'kebutuhan' },
    { id: 'c-kopi', nama: 'Kopi & Jajan', ikon: '☕', tipe: 'keluar', kelompok: 'keinginan' },
    { id: 'c-belanja', nama: 'Belanja', ikon: '🛍️', tipe: 'keluar', kelompok: 'keinginan' },
    { id: 'c-hiburan', nama: 'Hiburan', ikon: '🎬', tipe: 'keluar', kelompok: 'keinginan' },
    { id: 'c-tabung', nama: 'Tabungan', ikon: '🏦', tipe: 'keluar', kelompok: 'tabungan' },
    { id: 'c-invest', nama: 'Investasi', ikon: '📈', tipe: 'keluar', kelompok: 'tabungan' },
    { id: 'c-lain-keluar', nama: 'Pengeluaran Lain-lain', ikon: '📦', tipe: 'keluar', kelompok: 'keinginan' },
    { id: 'c-gaji', nama: 'Gaji', ikon: '💼', tipe: 'masuk', kelompok: 'pemasukan' },
    { id: 'c-bonus', nama: 'Bonus & Freelance', ikon: '✨', tipe: 'masuk', kelompok: 'pemasukan' },
    { id: 'c-lain', nama: 'Pemasukan Lainnya', ikon: '💰', tipe: 'masuk', kelompok: 'pemasukan' },
  ]

  const profile: UserProfile = {
    id: 'local-user-1',
    email,
    nama,
    awal_periode: 1,
    dompet_default_id: 'w-gopay',
    persen_kebutuhan: 50,
    persen_keinginan: 30,
    persen_tabungan: 20,
    ukuran_teks: 'normal',
    onboarding_selesai: true,
  }

  const budgets: BudgetItem[] = [
    { id: 'b-1', periode: ym, category_id: 'c-bahan', batas: 1_500_000 },
    { id: 'b-2', periode: ym, category_id: 'c-makan', batas: 1_200_000 },
    { id: 'b-3', periode: ym, category_id: 'c-transport', batas: 600_000 },
    { id: 'b-4', periode: ym, category_id: 'c-sewa', batas: 1_800_000 },
    { id: 'b-5', periode: ym, category_id: 'c-listrik', batas: 400_000 },
    { id: 'b-6', periode: ym, category_id: 'c-wifi', batas: 300_000 },
    { id: 'b-7', periode: ym, category_id: 'c-kopi', batas: 450_000 },
    { id: 'b-8', periode: ym, category_id: 'c-belanja', batas: 750_000 },
    { id: 'b-9', periode: ym, category_id: 'c-hiburan', batas: 400_000 },
    { id: 'b-10', periode: ym, category_id: 'c-tabung', batas: 1_500_000 },
  ]

  const goals: Goal[] = [
    {
      id: 'g-1',
      nama: 'Dana Darurat 6 Bulan',
      ikon: '🛡️',
      target: 36_000_000,
      terkumpul: 15_000_000,
      tanggal_target: '2027-12-31',
    },
    {
      id: 'g-2',
      nama: 'DP Rumah Nyaman',
      ikon: '🏡',
      target: 150_000_000,
      terkumpul: 28_500_000,
      tanggal_target: '2030-12-31',
    },
  ]

  const assets: AssetItem[] = [
    {
      id: 'a-1',
      nama: 'Reksa Dana Pasar Uang',
      jenis: 'reksadana',
      nilai_modal: 18_000_000,
      nilai_kini: 19_450_000,
      likuid: true,
      goal_id: 'g-2',
    },
    {
      id: 'a-2',
      nama: 'Emas Antam 10 gr',
      jenis: 'emas',
      nilai_modal: 12_500_000,
      nilai_kini: 14_800_000,
      likuid: true,
      goal_id: 'g-2',
    },
    {
      id: 'a-3',
      nama: 'Motor Harian',
      jenis: 'aset_tetap',
      nilai_modal: 17_000_000,
      nilai_kini: 14_000_000,
      likuid: false,
    },
  ]

  const debts: DebtItem[] = [
    {
      id: 'd-1',
      pihak: 'Cicilan Laptop 0%',
      arah: 'utang',
      total: 6_000_000,
      sisa: 2_000_000,
      jatuh_tempo: offsetDaysISO(12),
      catatan: 'Sisa 2x bayar',
      lunas: false,
    },
    {
      id: 'd-2',
      pihak: 'Raka (Talangan Tiket)',
      arah: 'piutang',
      total: 350_000,
      sisa: 350_000,
      jatuh_tempo: offsetDaysISO(5),
      catatan: 'Konser bulan lalu',
      lunas: false,
    },
  ]

  const recurringRules: RecurringRule[] = [
    {
      id: 'r-1',
      nama: 'Gaji Bulanan',
      tipe: 'masuk',
      nominal: 8_500_000,
      wallet_id: 'w-bca',
      category_id: 'c-gaji',
      frekuensi: 'bulanan',
      tanggal_berikutnya: `${ym}-25`,
      aktif: true,
    },
    {
      id: 'r-2',
      nama: 'Bayar Wifi Rumah',
      tipe: 'keluar',
      nominal: 275_000,
      wallet_id: 'w-mandiri',
      category_id: 'c-wifi',
      frekuensi: 'bulanan',
      tanggal_berikutnya: offsetDaysISO(8),
      aktif: true,
    },
  ]

  const transactions: Transaction[] = [
    {
      id: 'tx-1',
      tanggal: offsetDaysISO(0),
      tipe: 'keluar',
      nominal: 28_000,
      wallet_id: 'w-gopay',
      category_id: 'c-kopi',
      judul: 'Es Kopi Susu',
      catatan: 'Ngopi pagi sebelum kerja',
      sumber: 'ai',
      created_at: new Date().toISOString(),
    },
    {
      id: 'tx-2',
      tanggal: offsetDaysISO(-1),
      tipe: 'keluar',
      nominal: 200_000,
      wallet_id: 'w-bca',
      category_id: 'c-transport',
      judul: 'Top up Flazz & Bensin',
      catatan: 'Transportasi mingguan',
      sumber: 'ai',
      created_at: new Date().toISOString(),
    },
    {
      id: 'tx-3',
      tanggal: offsetDaysISO(-2),
      tipe: 'keluar',
      nominal: 385_000,
      wallet_id: 'w-mandiri',
      category_id: 'c-bahan',
      judul: 'Belanja Mingguan',
      catatan: 'Sayur, buah, telur, beras',
      sumber: 'manual',
      created_at: new Date().toISOString(),
    },
    {
      id: 'tx-4',
      tanggal: offsetDaysISO(-3),
      tipe: 'keluar',
      nominal: 45_000,
      wallet_id: 'w-tunai',
      category_id: 'c-makan',
      judul: 'Makan Siang Warteg',
      catatan: 'Nasi ayam + es teh',
      sumber: 'ai',
      created_at: new Date().toISOString(),
    },
    {
      id: 'tx-5',
      tanggal: offsetDaysISO(-4),
      tipe: 'masuk',
      nominal: 8_500_000,
      wallet_id: 'w-bca',
      category_id: 'c-gaji',
      judul: 'Gaji Bulanan',
      catatan: 'Transfer payroll',
      sumber: 'automasi',
      created_at: new Date().toISOString(),
    },
  ]

  return {
    profile,
    wallets,
    categories,
    budgets,
    goals,
    assets,
    debts,
    recurringRules,
    transactions,
  }
}
