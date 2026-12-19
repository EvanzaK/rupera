import React, { useEffect, useRef, useState } from 'react'
import gsap from 'gsap'

interface SplashScreenProps {
  dataReady: boolean
  isAuthenticated: boolean
  onComplete: () => void
}

export const SplashScreen: React.FC<SplashScreenProps> = ({
  dataReady,
  isAuthenticated,
  onComplete,
}) => {
  const [interactivePassThrough, setInteractivePassThrough] = useState(false)
  const [showSlowHint, setShowSlowHint] = useState(false)

  const rootRef = useRef<HTMLDivElement>(null)
  const backdropRef = useRef<HTMLDivElement>(null)
  const sunbeamRef = useRef<HTMLDivElement>(null)
  const ribbonRef = useRef<SVGSVGElement>(null)
  const orbRef = useRef<HTMLDivElement>(null)
  const liquidRef = useRef<HTMLDivElement>(null)
  const logoWrapRef = useRef<SVGSVGElement>(null)
  const foldPathRef = useRef<SVGPathElement>(null)
  const legPathRef = useRef<SVGPathElement>(null)

  const drawDoneRef = useRef(false)
  const dataReadyRef = useRef(dataReady)
  const exitStartedRef = useRef(false)
  const idleTweenRef = useRef<gsap.core.Tween | null>(null)
  const onCompleteRef = useRef(onComplete)
  const isAuthRef = useRef(isAuthenticated)

  useEffect(() => {
    onCompleteRef.current = onComplete
  }, [onComplete])

  useEffect(() => {
    isAuthRef.current = isAuthenticated
  }, [isAuthenticated])

  const triggerExitRef = useRef<() => void>(() => {})

  useEffect(() => {
    dataReadyRef.current = dataReady
    if (dataReady && drawDoneRef.current && !exitStartedRef.current) {
      triggerExitRef.current()
    }
  }, [dataReady])

  useEffect(() => {
    drawDoneRef.current = false
    exitStartedRef.current = false

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches

    const slowTimer = window.setTimeout(() => {
      if (!dataReadyRef.current && !exitStartedRef.current) {
        setShowSlowHint(true)
      }
    }, 1350)

    const ctx = gsap.context(() => {
      const foldPath = foldPathRef.current
      const legPath = legPathRef.current
      const orb = orbRef.current
      const liquid = liquidRef.current
      const logoWrap = logoWrapRef.current
      const backdrop = backdropRef.current
      const sunbeam = sunbeamRef.current
      const ribbon = ribbonRef.current
      const root = rootRef.current

      if (!foldPath || !legPath || !orb || !liquid || !logoWrap || !backdrop || !root) {
        onCompleteRef.current()
        return
      }

      const foldLen = foldPath.getTotalLength()
      const legLen = legPath.getTotalLength()

      // Reduced motion: skip drawing/morphing and crossfade cleanly once data is ready
      if (prefersReducedMotion) {
        gsap.set([foldPath, legPath], { strokeDasharray: 'none', strokeDashoffset: 0, opacity: 1 })
        drawDoneRef.current = true
        triggerExitRef.current = () => {
          if (exitStartedRef.current) return
          exitStartedRef.current = true
          setInteractivePassThrough(true)
          gsap.to(root, {
            opacity: 0,
            duration: 0.22,
            ease: 'power2.out',
            onComplete: () => onCompleteRef.current(),
          })
        }
        if (dataReadyRef.current) {
          triggerExitRef.current()
        }
        return
      }

      // Prepare SVG draw-on stroke lengths
      gsap.set(foldPath, {
        strokeDasharray: foldLen,
        strokeDashoffset: foldLen,
        opacity: 1,
      })
      gsap.set(legPath, {
        strokeDasharray: legLen,
        strokeDashoffset: legLen,
        opacity: 0,
      })
      gsap.set(orb, {
        scale: 0.88,
        opacity: 0,
      })
      gsap.set(liquid, {
        opacity: 0,
        y: 26,
      })

      // Subtle atmospheric aurora drift
      if (ribbon) {
        gsap.to(ribbon, {
          y: -10,
          x: 6,
          duration: 3.4,
          repeat: -1,
          yoyo: true,
          ease: 'sine.inOut',
        })
      }
      if (sunbeam) {
        gsap.fromTo(
          sunbeam,
          { opacity: 0.55, scale: 0.96 },
          { opacity: 0.88, scale: 1.04, duration: 2.6, repeat: -1, yoyo: true, ease: 'sine.inOut' }
        )
      }

      // Phase 3: Morph circular glass orb -> Hero 3D Liquid Glass Capsule & dissolve backdrop
      triggerExitRef.current = () => {
        if (exitStartedRef.current) return
        exitStartedRef.current = true
        setShowSlowHint(false)

        if (idleTweenRef.current) {
          idleTweenRef.current.kill()
          idleTweenRef.current = null
        }

        const morphDur = 0.52
        const fadeDur = 0.34
        const targetWidth = Math.min(336, Math.round(window.innerWidth * 0.86))
        const targetHeight = Math.round(targetWidth * 0.56)
        const targetY = isAuthRef.current
          ? -Math.min(138, Math.round(window.innerHeight * 0.165))
          : -Math.min(54, Math.round(window.innerHeight * 0.065))

        const exitTl = gsap.timeline({
          onComplete: () => {
            onCompleteRef.current()
          },
        })

        // Fade out R emblem inside orb while orb expands into the wide liquid glass capsule
        exitTl.to(
          logoWrap,
          {
            opacity: 0,
            scale: 1.14,
            duration: morphDur * 0.65,
            ease: 'power2.out',
          },
          0
        )

        if (isAuthRef.current) {
          // Authenticated user: morph orb upward into the Hero Liquid Glass Capsule position
          exitTl.to(
            orb,
            {
              width: targetWidth,
              height: targetHeight,
              borderRadius: '48% / 46%',
              y: targetY,
              scale: 1,
              duration: morphDur,
              ease: 'power3.inOut',
            },
            0
          )
          exitTl.to(
            liquid,
            {
              opacity: 0.92,
              y: 0,
              duration: morphDur * 0.85,
              ease: 'power2.out',
            },
            morphDur * 0.1
          )
        } else {
          // Unauthenticated user going to Onboarding/Login: clean calm lift & gentle zoom bloom
          exitTl.to(
            orb,
            {
              scale: 1.18,
              y: targetY,
              opacity: 0,
              duration: morphDur,
              ease: 'power3.inOut',
            },
            0
          )
        }

        // Allow taps immediately once the backdrop begins dissolving
        exitTl.call(() => setInteractivePassThrough(true), undefined, morphDur * 0.35)

        // Dissolve atmospheric deep-emerald backdrop to reveal live Dashboard / Onboarding underneath
        exitTl.to(
          [backdrop, ribbon, sunbeam].filter(Boolean),
          {
            opacity: 0,
            duration: fadeDur + 0.14,
            ease: 'power2.out',
          },
          morphDur * 0.32
        )

        // Crossfade the morphed glass capsule cleanly into the real LiquidGlassSaldoOrb
        exitTl.to(
          orb,
          {
            opacity: 0,
            scale: 1.03,
            duration: fadeDur,
            ease: 'power2.out',
          },
          morphDur * 0.72
        )
      }

      // Phase 1: Entrance + SVG Draw-On Choreography (~1.95s consistent on every app launch)
      const orbInDur = 0.34
      const foldDur = 0.56
      const legStart = 0.50
      const legDur = 0.36
      const holdDur = 0.24

      const introTl = gsap.timeline({
        onComplete: () => {
          drawDoneRef.current = true
          if (dataReadyRef.current) {
            triggerExitRef.current()
          } else {
            // Slow connection: gentle breathing idle animation until data arrives
            idleTweenRef.current = gsap.to(orb, {
              scale: 1.045,
              duration: 1.25,
              repeat: -1,
              yoyo: true,
              ease: 'sine.inOut',
            })
          }
        },
      })

      introTl.to(
        orb,
        {
          scale: 1,
          opacity: 1,
          duration: orbInDur,
          ease: 'power3.out',
        },
        0
      )

      introTl.to(
        foldPath,
        {
          strokeDashoffset: 0,
          duration: foldDur,
          ease: 'power2.inOut',
        },
        0.1
      )

      introTl.to(
        legPath,
        {
          opacity: 1,
          duration: 0.06,
        },
        legStart
      )

      introTl.to(
        legPath,
        {
          strokeDashoffset: 0,
          duration: legDur,
          ease: 'power3.out',
        },
        legStart
      )

      // Brief calm settle before morph-out
      introTl.to({}, { duration: holdDur })
    }, rootRef)

    return () => {
      window.clearTimeout(slowTimer)
      if (idleTweenRef.current) {
        idleTweenRef.current.kill()
        idleTweenRef.current = null
      }
      ctx.revert()
    }
  }, [])

  return (
    <div
      ref={rootRef}
      role="status"
      aria-live="polite"
      aria-label="Memuat aplikasi Rupera"
      className={`fixed inset-0 z-[100] flex items-center justify-center overflow-hidden select-none ${
        interactivePassThrough ? 'pointer-events-none' : 'pointer-events-auto'
      }`}
    >
      {/* Atmospheric Deep Emerald Background Gradient (matching Rupera-C.mp4) */}
      <div
        ref={backdropRef}
        aria-hidden="true"
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(115% 80% at 88% 4%, rgba(56, 178, 148, 0.42) 0%, rgba(16, 108, 89, 0.22) 38%, rgba(2, 41, 35, 0) 70%), linear-gradient(168deg, #022621 0%, #04463B 34%, #1A7A69 66%, #063D34 100%)',
        }}
      />

      {/* Soft diagonal sunlit ray from upper-right */}
      <div
        ref={sunbeamRef}
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 -right-24 w-[380px] h-[380px] rounded-full blur-2xl"
        style={{
          background:
            'radial-gradient(circle at 65% 28%, rgba(185, 255, 232, 0.42) 0%, rgba(74, 212, 174, 0.16) 42%, transparent 72%)',
        }}
      />

      {/* Flowing translucent emerald glass ribbon (matching Rupera-C.mp4 diagonal silk wave) */}
      <svg
        ref={ribbonRef}
        aria-hidden="true"
        viewBox="0 0 390 844"
        preserveAspectRatio="xMidYMid slice"
        className="pointer-events-none absolute inset-0 w-full h-full"
      >
        <defs>
          <linearGradient id="ruperaSplashRibbonFill" x1="0.1" y1="0.15" x2="0.9" y2="0.88">
            <stop offset="0%" stopColor="#9FE9D7" stopOpacity="0.24" />
            <stop offset="48%" stopColor="#34D399" stopOpacity="0.16" />
            <stop offset="100%" stopColor="#043A31" stopOpacity="0.06" />
          </linearGradient>
          <linearGradient id="ruperaSplashRibbonEdge" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#E6FFF5" stopOpacity="0.52" />
            <stop offset="55%" stopColor="#A7F3D0" stopOpacity="0.28" />
            <stop offset="100%" stopColor="#E6FFF5" stopOpacity="0.08" />
          </linearGradient>
        </defs>
        <path
          d="M -40 120 C 48 290, 128 320, 268 338 C 365 352, 412 402, 440 468 L 440 810 C 332 762, 294 646, 250 538 C 206 432, 108 424, -40 412 Z"
          fill="url(#ruperaSplashRibbonFill)"
        />
        <path
          d="M -32 130 C 54 294, 134 324, 272 342 C 358 354, 405 398, 434 456"
          fill="none"
          stroke="url(#ruperaSplashRibbonEdge)"
          strokeWidth="1.5"
        />
        <path
          d="M 220 486 C 266 566, 294 680, 396 786"
          fill="none"
          stroke="url(#ruperaSplashRibbonEdge)"
          strokeWidth="1.2"
          strokeOpacity="0.65"
        />
      </svg>

      {/* Center 3D Liquid Glass Orb that morphs upward into the Hero Capsule */}
      <div
        ref={orbRef}
        className="relative z-10 w-[118px] h-[118px] rounded-full flex items-center justify-center overflow-hidden"
        style={{
          background:
            'radial-gradient(125% 125% at 30% 22%, rgba(255, 255, 255, 0.36) 0%, rgba(167, 243, 208, 0.16) 46%, rgba(3, 78, 64, 0.32) 100%)',
          border: '1.5px solid rgba(255, 255, 255, 0.44)',
          boxShadow:
            'inset 0 2px 12px rgba(255, 255, 255, 0.42), inset 0 -10px 22px rgba(4, 120, 87, 0.28), 0 18px 46px rgba(1, 28, 24, 0.36)',
          backdropFilter: 'blur(12px)',
          WebkitBackdropFilter: 'blur(12px)',
        }}
      >
        {/* Inner Specular Crescent Reflection */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-[6%] left-[12%] right-[12%] h-[36%] rounded-full"
          style={{
            background:
              'linear-gradient(180deg, rgba(255,255,255,0.42) 0%, rgba(255,255,255,0) 100%)',
          }}
        />

        {/* Inner Rising Emerald Liquid Wave (blooms during morph into Hero Capsule) */}
        <div
          ref={liquidRef}
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-[46%]"
        >
          <svg
            viewBox="0 0 320 90"
            preserveAspectRatio="none"
            className="w-full h-full"
          >
            <defs>
              <linearGradient id="ruperaSplashLiquid" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#34D399" stopOpacity="0.62" />
                <stop offset="55%" stopColor="#059669" stopOpacity="0.78" />
                <stop offset="100%" stopColor="#047857" stopOpacity="0.88" />
              </linearGradient>
            </defs>
            <path
              d="M0 32 C 74 52, 162 6, 248 24 C 282 31, 304 20, 320 14 L 320 90 L 0 90 Z"
              fill="url(#ruperaSplashLiquid)"
            />
          </svg>
        </div>

        {/* Official Rupera R SVG with GSAP Stroke Draw-On */}
        <svg
          ref={logoWrapRef}
          viewBox="0 0 120 120"
          fill="none"
          className="relative z-10 w-[76px] h-[76px]"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id="ruperaSplashLegGrad" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#4AE3B5" />
              <stop offset="100%" stopColor="#059669" />
            </linearGradient>
            <filter id="ruperaSplashGlow" x="-30%" y="-30%" width="160%" height="160%">
              <feDropShadow dx="0" dy="3" stdDeviation="3.5" floodColor="#01241E" floodOpacity="0.45" />
            </filter>
          </defs>
          <path
            ref={legPathRef}
            d="M52 65 C65 65 75 73 84.5 89.5"
            stroke="url(#ruperaSplashLegGrad)"
            strokeWidth="14.5"
            strokeLinecap="round"
          />
          <path
            ref={foldPathRef}
            d="M36 89.5 V50 C36 35.5 46.5 27.5 61.5 27.5 C75.8 27.5 85 35.2 85 46.5 C85 57.8 75.8 64.5 61.5 64.5 H49.5"
            stroke="#FFFFFF"
            strokeWidth="14.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            filter="url(#ruperaSplashGlow)"
          />
        </svg>
      </div>

      {/* Subtle caption ONLY shown on genuinely slow network connections */}
      {showSlowHint && (
        <span className="absolute bottom-[calc(3.25rem+env(safe-area-inset-bottom,0px))] z-10 text-xs font-medium tracking-wide text-[#D1FAE5]/85 animate-pulse">
          Menyiapkan data Rupera...
        </span>
      )}
    </div>
  )
}
