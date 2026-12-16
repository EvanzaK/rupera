import React, { useId } from 'react'
import { motion } from 'motion/react'
import { CALM_SPRING, PROGRESS_SPRING, TAB_SPRING, TAP_PRESS } from '../lib/motion'

export interface SegmentedTabOption<T extends string> {
  value: T
  label: string
}

interface MotionSegmentedTabsProps<T extends string> {
  options: SegmentedTabOption<T>[]
  value: T
  onChange: (val: T) => void
  className?: string
  size?: 'md' | 'sm'
  variant?: 'emerald' | 'frosted'
}

export function MotionSegmentedTabs<T extends string>({
  options,
  value,
  onChange,
  className = '',
  size = 'md',
  variant = 'emerald',
}: MotionSegmentedTabsProps<T>) {
  const uid = useId()
  const isSm = size === 'sm'

  return (
    <div
      role="tablist"
      className={`relative inline-grid w-full p-1 rounded-full ${
        variant === 'emerald'
          ? 'bg-white/85 backdrop-blur-md border border-white/90 shadow-[0_4px_14px_rgba(3,71,56,0.08)]'
          : 'bg-[#EFF7F4] border border-[#E2EFEA]'
      } ${className}`}
      style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}
    >
      {options.map((opt) => {
        const active = opt.value === value
        return (
          <button
            key={opt.value}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(opt.value)}
            className={`relative z-10 flex items-center justify-center rounded-full font-semibold transition-colors ${
              isSm ? 'py-1.5 px-2 text-[11px]' : 'py-2 px-3 text-[12.5px]'
            } ${active ? 'text-white' : 'text-[#475569] hover:text-[#0F1B24]'}`}
          >
            {active && (
              <motion.span
                layoutId={`seg-pill-${uid}`}
                transition={TAB_SPRING}
                className="absolute inset-0 -z-10 rounded-full bg-gradient-to-b from-[#0C8265] to-[#024D3D] shadow-[0_4px_12px_rgba(5,99,80,0.28)]"
              />
            )}
            <span className="truncate">{opt.label}</span>
          </button>
        )
      })}
    </div>
  )
}

interface MotionRingChartProps {
  percent: number
  size?: number
  strokeWidth?: number
  label?: string
  color?: string
}

export const MotionRingChart: React.FC<MotionRingChartProps> = ({
  percent,
  size = 86,
  strokeWidth = 8,
  label,
  color = '#067C61',
}) => {
  const clamped = Math.max(0, Math.min(100, Math.round(percent)))
  const radius = (size - strokeWidth) / 2
  const circumference = 2 * Math.PI * radius

  return (
    <div
      className="relative flex items-center justify-center rounded-full bg-white shadow-[0_4px_14px_rgba(3,71,56,0.08)] shrink-0"
      style={{ width: size, height: size }}
    >
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="#E6F2EE"
          strokeWidth={strokeWidth}
        />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          initial={{ strokeDashoffset: circumference }}
          animate={{ strokeDashoffset: circumference * (1 - clamped / 100) }}
          transition={PROGRESS_SPRING}
        />
      </svg>
      <span className="absolute font-heading font-bold text-[#0F1B24]" style={{ fontSize: size >= 80 ? 15 : 13 }}>
        {label ?? `${clamped}%`}
      </span>
    </div>
  )
}

interface MotionProgressBarProps {
  percent: number
  className?: string
  barClassName?: string
  trackClassName?: string
}

export const MotionProgressBar: React.FC<MotionProgressBarProps> = ({
  percent,
  className = 'h-2',
  barClassName = 'bg-gradient-to-r from-[#059669] to-[#10B981]',
  trackClassName = 'bg-[#E6F2EE]',
}) => {
  const clamped = Math.max(0, Math.min(100, percent))
  return (
    <div className={`w-full rounded-full overflow-hidden ${trackClassName} ${className}`}>
      <motion.div
        className={`h-full rounded-full ${barClassName}`}
        initial={{ scaleX: 0 }}
        animate={{ scaleX: clamped / 100 }}
        transition={PROGRESS_SPRING}
        style={{ transformOrigin: 'left center' }}
      />
    </div>
  )
}

interface MotionOrbButtonProps {
  onClick: () => void
  ariaLabel: string
  children: React.ReactNode
  className?: string
}

export const MotionOrbButton: React.FC<MotionOrbButtonProps> = ({
  onClick,
  ariaLabel,
  children,
  className = '',
}) => (
  <motion.button
    type="button"
    onClick={onClick}
    whileTap={TAP_PRESS}
    whileHover={{ scale: 1.05 }}
    transition={CALM_SPRING}
    aria-label={ariaLabel}
    className={`w-9 h-9 rounded-full bg-gradient-to-b from-[#1EA982] via-[#097B5F] to-[#024A3B] border border-white/40 shadow-[0_5px_14px_rgba(5,99,80,0.34)] flex items-center justify-center text-white shrink-0 ${className}`}
  >
    {children}
  </motion.button>
)

interface V3Icon3DProps {
  src: string
  alt?: string
  size?: number
  className?: string
}

export const V3Icon3D: React.FC<V3Icon3DProps> = ({ src, alt = '', size = 40, className = '' }) => (
  <img
    src={src}
    alt={alt}
    width={size}
    height={size}
    draggable={false}
    className={`object-contain select-none drop-shadow-[0_4px_8px_rgba(5,99,80,0.14)] shrink-0 ${className}`}
    style={{ width: size, height: size }}
  />
)
