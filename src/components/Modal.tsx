import React, { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, motion, useDragControls } from 'motion/react'
import { X } from 'lucide-react'
import { registerOverlay, unregisterOverlay } from '../lib/systemBar'
import { CALM_SPRING, FADE_FAST, SHEET_SPRING, TAP_ICON } from '../lib/motion'

interface ModalProps {
  open: boolean
  title: string
  onClose: () => void
  children: React.ReactNode
}

let openModalCount = 0

export const Modal: React.FC<ModalProps> = ({ open, title, onClose, children }) => {
  const [stackDepth, setStackDepth] = useState(1)
  const onCloseRef = useRef(onClose)
  const dragControls = useDragControls()

  useEffect(() => {
    onCloseRef.current = onClose
  }, [onClose])

  useEffect(() => {
    if (!open) return
    const depth = registerOverlay()
    setStackDepth(depth)

    openModalCount += 1
    if (openModalCount === 1 && typeof document !== 'undefined') {
      document.body.style.overflow = 'hidden'
    }

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseRef.current()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      unregisterOverlay()
      openModalCount = Math.max(0, openModalCount - 1)
      if (openModalCount === 0 && typeof document !== 'undefined') {
        document.body.style.overflow = ''
      }
    }
  }, [open])

  const overlayContent = (
    <AnimatePresence>
      {open && (
        <motion.div
          key="modal-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={FADE_FAST}
          className={`fixed inset-0 flex items-end sm:items-center justify-center p-0 sm:p-4 backdrop-blur-[2px] ${
            stackDepth > 1 ? 'z-[70] bg-[#031E18]/25' : 'z-[60] bg-[#031E18]/50'
          }`}
          onClick={onClose}
          role="presentation"
        >
          <motion.div
            key="modal-panel"
            role="dialog"
            aria-modal="true"
            aria-label={title}
            initial={{ opacity: 0, y: 40, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 32, scale: 0.98 }}
            transition={SHEET_SPRING}
            drag="y"
            dragControls={dragControls}
            dragListener={false}
            dragConstraints={{ top: 0, bottom: 200 }}
            dragElastic={0.16}
            onDragEnd={(_, info) => {
              if (info.offset.y > 85 || info.velocity.y > 420) onClose()
            }}
            className="w-full max-w-md max-h-[88dvh] sm:max-h-[85dvh] bg-[#F9FDFA] rounded-t-[28px] sm:rounded-[24px] shadow-[0_24px_60px_rgba(2,44,34,0.24)] border border-[#D6EBE3] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Dedicated drag handle & sticky header — drag-to-dismiss ONLY triggers here so body scrolls natively on iOS/Android */}
            <div
              onPointerDown={(e) => dragControls.start(e)}
              className="shrink-0 touch-none select-none cursor-grab active:cursor-grabbing px-5 pt-3.5 pb-3 border-b border-[#E8F3EE]"
            >
              <div className="w-11 h-1 rounded-full bg-[#CBD5E1] mx-auto mb-3 sm:hidden" aria-hidden="true" />
              <div className="flex items-center justify-between gap-3">
                <h2 className="font-heading text-lg font-bold text-[#0F1B24]">{title}</h2>
                <motion.button
                  type="button"
                  whileTap={TAP_ICON}
                  transition={CALM_SPRING}
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={onClose}
                  className="w-9 h-9 rounded-full bg-[#ECF7F3] hover:bg-[#DFF3EB] flex items-center justify-center text-[#334155] transition-colors"
                  aria-label="Tutup dialog"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </motion.button>
              </div>
            </div>

            {/* Native scrollable modal body */}
            <div
              className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-5 pt-4 pb-[calc(1.5rem+env(safe-area-inset-bottom,0px))] sm:pb-5"
              style={{ WebkitOverflowScrolling: 'touch' }}
            >
              {children}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )

  return typeof document !== 'undefined' ? createPortal(overlayContent, document.body) : overlayContent
}
