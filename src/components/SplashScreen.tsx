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
  const ribbonRef = useRef<SVGSVGElement>(null)
  const orbRef = useRef<HTMLDivElement>(null)
  const capsuleImgRef = useRef<HTMLImageElement>(null)
  const logoWrapRef = useRef<SVGSVGElement>(null)
  const foldPathRef = useRef<SVGPathElement>(null)
  const legPathRef = useRef<SVGPathElement>(null)

  const drawDoneRef = useRef(false)
  const dataReadyRef = useRef(dataReady)
  const exitStartedRef = useRef(false)
  const idleTweenRef = useRef<gsap.core.Tween | null>(null)
  const ribbonTweenRef = useRef<gsap.core.Tween | null>(null)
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
    }, 1450)

    const ctx = gsap.context(() => {
      const foldPath = foldPathRef.current
      const legPath = legPathRef.current
      const orb = orbRef.current
      const capsuleImg = capsuleImgRef.current
      const logoWrap = logoWrapRef.current
      const backdrop = backdropRef.current
      const ribbon = ribbonRef.current
      const root = rootRef.current

      if (!foldPath || !legPath || !orb || !capsuleImg || !logoWrap || !backdrop || !root) {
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
      gsap.set(capsuleImg, {
        opacity: 0,
        scale: 0.36,
      })

      // Gentle silk ribbon drift (killed cleanly on exit so it never fights fade-out)
      if (ribbon) {
        ribbonTweenRef.current = gsap.to(ribbon, {
          y: -8,
          x: 5,
          duration: 3.4,
          repeat: -1,
          yoyo: true,
          ease: 'sine.inOut',
        })
      }

      // Phase 3: Pixel-synced morph from circular glass orb -> exact Hero 3D Liquid Glass Capsule
      triggerExitRef.current = () => {
        if (exitStartedRef.current) return
        exitStartedRef.current = true
        setShowSlowHint(false)

        if (idleTweenRef.current) {
          idleTweenRef.current.kill()
          idleTweenRef.current = null
        }
        if (ribbonTweenRef.current) {
          ribbonTweenRef.current.kill()
          ribbonTweenRef.current = null
        }

        const morphDur = 0.56
        const handoffDur = 0.28

        // Measure the exact live Hero Capsule position on screen for 1:1 sub-pixel alignment
        const heroEl = isAuthRef.current
          ? document.querySelector<HTMLElement>('[data-rupera-hero-capsule="true"]')
          : null
        const heroRect = heroEl?.getBoundingClientRect()
        const hasValidHero = Boolean(heroRect && heroRect.width > 120 && heroRect.height > 80)

        const exitTl = gsap.timeline({
          onComplete: () => {
            onCompleteRef.current()
          },
        })

        // Fade out the R emblem smoothly as the orb begins expanding
        exitTl.to(
          logoWrap,
          {
            opacity: 0,
            scale: 1.08,
            duration: morphDur * 0.48,
            ease: 'power2.out',
          },
          0
        )

        if (hasValidHero && heroRect) {
          const vpCenterX = window.innerWidth / 2
          const vpCenterY = window.innerHeight / 2
          const targetDx = heroRect.left + heroRect.width / 2 - vpCenterX
          const targetDy = heroRect.top + heroRect.height / 2 - vpCenterY
          // Visible glass cloud inside 3d-liquid-glass-capsule.png sits at y=6.6%..80.8% (center -6.3% above rect midpoint)
          const visibleCloudDy = targetDy - heroRect.height * 0.063
          const visibleCloudW = heroRect.width * 0.86
          const visibleCloudH = heroRect.height * 0.70

          // Size the transition capsule image to the exact live Hero Capsule box
          gsap.set(capsuleImg, {
            width: heroRect.width,
            height: heroRect.height,
            x: 0,
            y: 0,
            scale: 118 / visibleCloudW,
            opacity: 0,
          })

          // Circular glass orb glides to the visible cloud center and softens into the real 3D capsule
          exitTl.to(
            orb,
            {
              x: targetDx,
              y: visibleCloudDy,
              width: visibleCloudW,
              height: visibleCloudH,
              borderRadius: '48% / 46%',
              scale: 1,
              duration: morphDur,
              ease: 'power3.inOut',
            },
            0
          )
          exitTl.to(
            orb,
            {
              opacity: 0,
              duration: morphDur * 0.52,
              ease: 'power2.inOut',
            },
            morphDur * 0.16
          )

          // Exact 3D Liquid Glass Capsule PNG expands & lands pixel-for-pixel on top of LiquidGlassSaldoOrb
          exitTl.to(
            capsuleImg,
            {
              x: targetDx,
              y: targetDy,
              scale: 1,
              duration: morphDur,
              ease: 'power3.inOut',
            },
            0
          )
          exitTl.to(
            capsuleImg,
            {
              opacity: 1,
              duration: morphDur * 0.45,
              ease: 'power2.out',
            },
            morphDur * 0.08
          )

          // Dissolve splash background smoothly as the capsule arrives in place
          exitTl.call(() => setInteractivePassThrough(true), undefined, morphDur * 0.42)
          exitTl.to(
            [backdrop, ribbon].filter(Boolean),
            {
              opacity: 0,
              duration: 0.36,
              ease: 'power2.out',
            },
            morphDur * 0.34
          )

          // Seamless pixel-locked handoff from transition capsule to live Dashboard Hero Capsule
          exitTl.to(
            capsuleImg,
            {
              opacity: 0,
              duration: handoffDur,
              ease: 'power2.out',
            },
            morphDur * 0.86
          )
        } else {
          // Onboarding / Login / Non-dashboard landing: calm lift & dissolve without shape jump
          exitTl.to(
            orb,
            {
              scale: 1.12,
              y: -36,
              opacity: 0,
              duration: morphDur * 0.85,
              ease: 'power3.inOut',
            },
            0
          )
          exitTl.call(() => setInteractivePassThrough(true), undefined, morphDur * 0.35)
          exitTl.to(
            [backdrop, ribbon].filter(Boolean),
            {
              opacity: 0,
              duration: 0.36,
              ease: 'power2.out',
            },
            morphDur * 0.28
          )
        }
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
      if (ribbonTweenRef.current) {
        ribbonTweenRef.current.kill()
        ribbonTweenRef.current = null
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
      {/* Clean Deep Emerald Atmospheric Background (zero top-right white flash) */}
      <div
        ref={backdropRef}
        aria-hidden="true"
        className="absolute inset-0"
        style={{
          background:
            'linear-gradient(168deg, #022621 0%, #04463B 36%, #146E5E 68%, #063D34 100%)',
        }}
      />

      {/* Flowing translucent emerald silk ribbon */}
      <svg
        ref={ribbonRef}
        aria-hidden="true"
        viewBox="0 0 390 844"
        preserveAspectRatio="xMidYMid slice"
        className="pointer-events-none absolute inset-0 w-full h-full"
      >
        <defs>
          <linearGradient id="ruperaSplashRibbonFill" x1="0.1" y1="0.15" x2="0.9" y2="0.88">
            <stop offset="0%" stopColor="#9FE9D7" stopOpacity="0.20" />
            <stop offset="48%" stopColor="#34D399" stopOpacity="0.14" />
            <stop offset="100%" stopColor="#043A31" stopOpacity="0.05" />
          </linearGradient>
          <linearGradient id="ruperaSplashRibbonEdge" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#E6FFF5" stopOpacity="0.42" />
            <stop offset="55%" stopColor="#A7F3D0" stopOpacity="0.22" />
            <stop offset="100%" stopColor="#E6FFF5" stopOpacity="0.06" />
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
          strokeWidth="1.4"
        />
        <path
          d="M 220 486 C 266 566, 294 680, 396 786"
          fill="none"
          stroke="url(#ruperaSplashRibbonEdge)"
          strokeWidth="1.1"
          strokeOpacity="0.55"
        />
      </svg>

      {/* Preloaded Real 3D Liquid Glass Capsule Asset for 1:1 shape-matched handoff */}
      <img
        ref={capsuleImgRef}
        src="/v3/3d-liquid-glass-capsule.png"
        alt=""
        aria-hidden="true"
        draggable={false}
        className="pointer-events-none absolute z-10 object-fill drop-shadow-[0_14px_24px_rgba(2,59,49,0.2)]"
      />

      {/* Center 3D Liquid Glass Orb that blooms smoothly into the exact Hero Capsule */}
      <div
        ref={orbRef}
        className="relative z-20 w-[118px] h-[118px] rounded-full flex items-center justify-center overflow-hidden"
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
        <span className="absolute bottom-[calc(3.25rem+env(safe-area-inset-bottom,0px))] z-20 text-xs font-medium tracking-wide text-[#D1FAE5]/85 animate-pulse">
          Menyiapkan data Rupera...
        </span>
      )}
    </div>
  )
}
