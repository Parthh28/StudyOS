'use client'

import { AlertTriangle, Loader2, Save, Trash2 } from 'lucide-react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'

export type ConfirmDialogVariant = 'danger' | 'primary' | 'warning'

export interface ConfirmActionDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  variant?: ConfirmDialogVariant
  title: string
  description: string
  itemPreview?: string
  confirmLabel?: string
  cancelLabel?: string
  isLoading?: boolean
  onConfirm: () => void | Promise<void>
}

export function ConfirmActionDialog({
  open,
  onOpenChange,
  variant = 'danger',
  title,
  description,
  itemPreview,
  confirmLabel,
  cancelLabel = 'Cancel',
  isLoading = false,
  onConfirm,
}: ConfirmActionDialogProps) {
  const Icon =
    variant === 'danger'
      ? Trash2
      : variant === 'warning'
      ? AlertTriangle
      : Save

  const iconContainerClass =
    variant === 'danger'
      ? 'bg-danger/10 text-danger border-danger/25'
      : variant === 'warning'
      ? 'bg-warning/15 text-warning border-warning/30'
      : 'bg-primary/10 text-primary border-primary/25'

  const confirmButtonClass =
    variant === 'danger'
      ? 'bg-danger text-white hover:opacity-90'
      : variant === 'warning'
      ? 'bg-warning text-background hover:opacity-90'
      : 'bg-primary text-primary-foreground hover:opacity-90'

  const resolvedConfirmLabel =
    confirmLabel || (variant === 'danger' ? 'Delete' : 'Confirm')

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!isLoading) onOpenChange(nextOpen)
      }}
    >
      <DialogContent
        showCloseButton={true}
        className="bg-card border border-border rounded-lg sm:max-w-[520px] p-0 gap-0 overflow-hidden shadow-2xl z-[120]"
      >
        {/* Main Rectangular Body */}
        <div className="px-6 py-5 space-y-4">
          <DialogHeader className="space-y-0">
            <div className="flex items-start gap-4 pr-6">
              <div
                className={`w-10 h-10 rounded-lg border flex items-center justify-center shrink-0 mt-0.5 ${iconContainerClass}`}
              >
                <Icon className="w-5 h-5" />
              </div>
              <div className="space-y-1 text-left">
                <DialogTitle className="text-base font-semibold text-foreground leading-snug">
                  {title}
                </DialogTitle>
                <DialogDescription className="text-sm text-text-muted leading-relaxed">
                  {description}
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>

          {itemPreview && (
            <div className="px-3.5 py-2.5 rounded-md bg-surface-2/70 border border-border text-xs font-medium text-foreground truncate">
              {itemPreview}
            </div>
          )}
        </div>

        {/* Dedicated Footer Bar */}
        <div className="px-6 py-3.5 bg-surface-2/50 border-t border-border flex items-center justify-end gap-2.5">
          <button
            type="button"
            disabled={isLoading}
            onClick={() => onOpenChange(false)}
            className="px-4 py-2 rounded-lg text-xs font-medium text-foreground bg-card hover:bg-surface-2 border border-border transition-colors disabled:opacity-50"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            disabled={isLoading}
            onClick={() => void onConfirm()}
            className={`px-4 py-2 rounded-lg text-xs font-medium transition-opacity inline-flex items-center justify-center gap-2 disabled:opacity-50 ${confirmButtonClass}`}
          >
            {isLoading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            {resolvedConfirmLabel}
          </button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
