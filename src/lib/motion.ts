import type { Transition, Variants } from 'motion/react'

/**
 * Calm Fintech Motion Presets (aligned with official Motion skill guidelines):
 * - Short durations (150–300ms for controls, 320–420ms for sheets)
 * - Physics-based springs with minimal overshoot (no bouncy cartoon feel)
 * - Interruptible by default when users tap rapidly on mobile
 */
export const CALM_SPRING: Transition = {
  type: 'spring',
  visualDuration: 0.28,
  bounce: 0.08,
}

export const SNAPPY_SPRING: Transition = {
  type: 'spring',
  visualDuration: 0.2,
  bounce: 0.05,
}

export const TAB_SPRING: Transition = {
  type: 'spring',
  visualDuration: 0.28,
  bounce: 0.06,
}

export const SHEET_SPRING: Transition = {
  type: 'spring',
  visualDuration: 0.36,
  bounce: 0.04,
}

export const PROGRESS_SPRING: Transition = {
  type: 'spring',
  visualDuration: 0.55,
  bounce: 0.02,
}

export const FADE_FAST: Transition = {
  duration: 0.2,
  ease: [0.22, 1, 0.36, 1],
}

/** Silky exponential ease-out for calm, buttery mobile entrances (not too fast, not sluggish). */
export const SMOOTH_EASE: Transition = {
  duration: 0.46,
  ease: [0.16, 1, 0.3, 1],
}

/** Gentle route transition crossfade. */
export const PAGE_TRANSITION: Transition = {
  duration: 0.32,
  ease: [0.22, 1, 0.36, 1],
}

export const TAP_PRESS = { scale: 0.96 }
export const TAP_SUBTLE = { scale: 0.985 }
export const TAP_ICON = { scale: 0.92 }

export const PAGE_VARIANTS = {
  initial: { opacity: 0 },
  animate: { opacity: 1 },
  exit: { opacity: 0 },
}

export const STAGGER_CONTAINER: Variants = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: {
      staggerChildren: 0.055,
      delayChildren: 0.05,
    },
  },
}

export const STAGGER_ITEM: Variants = {
  hidden: { opacity: 0, y: 12, scale: 0.98 },
  show: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: {
      duration: 0.48,
      ease: [0.16, 1, 0.3, 1],
    },
  },
}

export const QUICK_ACTION_CONTAINER: Variants = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: {
      staggerChildren: 0.05,
      delayChildren: 0.06,
    },
  },
}

export const QUICK_ACTION_ITEM: Variants = {
  hidden: { opacity: 0, y: 11, scale: 0.96 },
  show: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: {
      duration: 0.46,
      ease: [0.16, 1, 0.3, 1],
    },
  },
}
