import React, { useCallback, useEffect, useState } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { MotionConfig } from 'motion/react'
import { CashlyProvider, useCashly } from './context/CashlyContext'
import { Layout } from './components/Layout'
import { ErrorBoundary } from './components/ErrorBoundary'
import { PinLockScreen } from './components/PinLockScreen'
import { SplashScreen } from './components/SplashScreen'
import { AuthPage } from './pages/AuthPage'
import { DashboardPage } from './pages/DashboardPage'
import { WalletsPage } from './pages/WalletsPage'
import { TransactionsPage } from './pages/TransactionsPage'
import { AIAssistantPage } from './pages/AIAssistantPage'
import { BudgetPage } from './pages/BudgetPage'
import { GoalsPage } from './pages/GoalsPage'
import { AssetsPage } from './pages/AssetsPage'
import { DebtsPage } from './pages/DebtsPage'
import { ReportsPage } from './pages/ReportsPage'
import { AutomationPage } from './pages/AutomationPage'
import { ProfilePage } from './pages/ProfilePage'

import { setBaseSystemBarColor } from './lib/systemBar'

const AppRoutes: React.FC = () => {
  const { loading, isAuthenticated, passwordRecovery, appPinEnabled, pinUnlocked } = useCashly()
  const [splashDone, setSplashDone] = useState(false)

  const handleSplashComplete = useCallback(() => {
    setSplashDone(true)
  }, [])

  const isAuthScreen = !loading && (!isAuthenticated || passwordRecovery)
  const isPinScreen = !loading && isAuthenticated && !passwordRecovery && appPinEnabled && !pinUnlocked

  useEffect(() => {
    const color = !splashDone
      ? '#022621'
      : isPinScreen
        ? '#06534B'
        : isAuthScreen
          ? '#013A31'
          : '#032C25'
    setBaseSystemBarColor(color)
  }, [splashDone, isAuthScreen, isPinScreen])

  const content = loading ? null : !isAuthenticated || passwordRecovery ? (
    <AuthPage />
  ) : appPinEnabled && !pinUnlocked ? (
    <PinLockScreen />
  ) : (
    <Routes>
      <Route element={<Layout />}>
        <Route path="/" element={<DashboardPage />} />
        <Route path="/dompet" element={<WalletsPage />} />
        <Route path="/transaksi" element={<TransactionsPage />} />
        <Route path="/ai" element={<AIAssistantPage />} />
        <Route path="/budget" element={<BudgetPage />} />
        <Route path="/goals" element={<GoalsPage />} />
        <Route path="/aset" element={<AssetsPage />} />
        <Route path="/investasi" element={<AssetsPage onlyInvestments />} />
        <Route path="/utang" element={<DebtsPage />} />
        <Route path="/laporan" element={<ReportsPage />} />
        <Route path="/automasi" element={<AutomationPage />} />
        <Route path="/profil" element={<ProfilePage />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )

  return (
    <>
      {content}
      {!splashDone && (
        <SplashScreen
          dataReady={!loading}
          isAuthenticated={isAuthenticated && !passwordRecovery && (!appPinEnabled || pinUnlocked)}
          onComplete={handleSplashComplete}
        />
      )}
    </>
  )
}

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <ErrorBoundary>
        <CashlyProvider>
          <BrowserRouter>
            <AppRoutes />
          </BrowserRouter>
        </CashlyProvider>
      </ErrorBoundary>
    </MotionConfig>
  )
}
