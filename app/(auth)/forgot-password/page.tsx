'use client'

import { useState, useRef, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { toast } from 'sonner'
import {
  BookOpen,
  Loader2,
  Mail,
  ArrowLeft,
  ShieldCheck,
  RefreshCw,
  KeyRound,
} from 'lucide-react'

type Step = 'email' | 'otp'

const OTP_LENGTH = 6

export default function ForgotPasswordPage() {
  const router = useRouter()
  const supabase = createClient()

  const [step, setStep] = useState<Step>('email')
  const [email, setEmail] = useState('')

  // OTP fields
  const [otp, setOtp] = useState<string[]>(Array(OTP_LENGTH).fill(''))
  const otpRefs = useRef<(HTMLInputElement | null)[]>([])

  // UI state
  const [loading, setLoading] = useState(false)
  const [resendCooldown, setResendCooldown] = useState(0)
  const [error, setError] = useState<string | null>(null)

  // ── Resend countdown ──────────────────────────────────────────────
  const startCooldown = useCallback(() => {
    setResendCooldown(60)
    const timer = setInterval(() => {
      setResendCooldown((prev) => {
        if (prev <= 1) { clearInterval(timer); return 0 }
        return prev - 1
      })
    }, 1000)
  }, [])

  // ── OTP input handling ────────────────────────────────────────────
  const handleOtpChange = (index: number, value: string) => {
    const cleaned = value.replace(/\D/g, '').slice(-1)
    const next = [...otp]
    next[index] = cleaned
    setOtp(next)
    if (cleaned && index < OTP_LENGTH - 1) {
      otpRefs.current[index + 1]?.focus()
    }
  }

  const handleOtpKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !otp[index] && index > 0) {
      otpRefs.current[index - 1]?.focus()
    }
  }

  const handleOtpPaste = (e: React.ClipboardEvent) => {
    e.preventDefault()
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, OTP_LENGTH)
    if (!pasted) return
    const next = [...otp]
    pasted.split('').forEach((char, i) => { next[i] = char })
    setOtp(next)
    otpRefs.current[Math.min(pasted.length, OTP_LENGTH - 1)]?.focus()
  }

  const otpValue = otp.join('')

  // ── Send Reset Email ──────────────────────────────────────────────
  const handleSendReset = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setLoading(true)
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email)
      if (error) throw error
      toast.success('Recovery code sent!', { description: `Check ${email} for your 6-digit code.` })
      setStep('otp')
      startCooldown()
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to send recovery code'
      setError(msg)
      toast.error(msg)
    } finally {
      setLoading(false)
    }
  }

  // ── Verify OTP ────────────────────────────────────────────────────
  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault()
    if (otpValue.length < OTP_LENGTH) return
    setError(null)
    setLoading(true)
    try {
      const { error } = await supabase.auth.verifyOtp({
        email,
        token: otpValue,
        type: 'recovery',
      })
      if (error) throw error

      toast.success('Email verified!')
      router.push('/update-password')
      router.refresh()
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Invalid OTP — please try again'
      setError(msg)
      toast.error(msg)
      setOtp(Array(OTP_LENGTH).fill(''))
      otpRefs.current[0]?.focus()
    } finally {
      setLoading(false)
    }
  }

  // ── Resend OTP ────────────────────────────────────────────────────
  const handleResend = async () => {
    if (resendCooldown > 0) return
    setLoading(true)
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email)
      if (error) throw error
      toast.success('New recovery code sent!')
      startCooldown()
      setOtp(Array(OTP_LENGTH).fill(''))
      otpRefs.current[0]?.focus()
    } catch (err: unknown) {
      toast.error('Failed to resend — try again shortly')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="w-full">
      {/* Logo */}
      <div className="mb-8 text-center">
        <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl gradient-primary mb-4 glow-primary animate-float">
          <BookOpen className="w-8 h-8 text-white" />
        </div>
        <h1 className="text-3xl font-bold gradient-text mb-1">StudyOS</h1>
        <p className="text-text-muted text-sm">Reset your password</p>
      </div>

      <div className="bg-card border border-border rounded-2xl p-8 shadow-2xl">
        {step === 'otp' ? (
          <>
            {/* Header */}
            <div className="text-center mb-6">
              <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl mb-3"
                style={{ background: 'rgba(37,99,235,0.15)' }}>
                <ShieldCheck className="w-7 h-7 text-primary" />
              </div>
              <h2 className="text-lg font-semibold text-foreground">Check your email</h2>
              <p className="text-sm text-text-muted mt-1">
                We sent a 6-digit recovery code to
              </p>
              <p className="text-sm font-medium text-foreground">{email}</p>
            </div>

            <form id="otp-form" onSubmit={handleVerifyOtp} className="space-y-6">
              {/* 6-digit OTP boxes */}
              <div>
                <Label className="text-foreground text-sm font-medium block mb-3 text-center">
                  Enter your recovery code
                </Label>
                <div className="flex justify-center gap-2.5" onPaste={handleOtpPaste}>
                  {otp.map((digit, i) => (
                    <input
                      key={i}
                      id={`otp-digit-${i}`}
                      ref={(el) => { otpRefs.current[i] = el }}
                      type="text"
                      inputMode="numeric"
                      maxLength={1}
                      value={digit}
                      onChange={(e) => handleOtpChange(i, e.target.value)}
                      onKeyDown={(e) => handleOtpKeyDown(i, e)}
                      className="w-11 h-13 text-center text-xl font-bold rounded-xl border-2 outline-none transition-all duration-200 bg-surface text-foreground"
                      style={{
                         height: '52px',
                         borderColor: digit
                           ? '#2563EB'
                           : error
                           ? '#EF4444'
                           : '#334155',
                         boxShadow: digit ? '0 0 12px rgba(99,102,241,0.3)' : undefined,
                      }}
                      aria-label={`OTP digit ${i + 1}`}
                    />
                  ))}
                </div>
              </div>

              {/* Error */}
              {error && (
                <div id="otp-error"
                  className="rounded-lg px-4 py-3 text-sm text-danger text-center"
                  style={{ background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.2)' }}>
                  {error}
                </div>
              )}

              {/* Verify button */}
              <Button
                id="btn-verify-otp"
                type="submit"
                disabled={loading || otpValue.length < OTP_LENGTH}
                className="w-full h-11 gradient-primary hover:opacity-90 text-white font-semibold rounded-xl glow-primary"
              >
                {loading ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
                {loading ? 'Verifying…' : 'Verify Code'}
              </Button>

              {/* Resend + back */}
              <div className="flex items-center justify-between text-sm">
                <button
                  type="button"
                  id="btn-back-to-auth"
                  onClick={() => { setStep('email'); setError(null) }}
                  className="flex items-center gap-1 text-text-muted hover:text-foreground transition-colors"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  Change email
                </button>

                <button
                  type="button"
                  id="btn-resend-otp"
                  onClick={handleResend}
                  disabled={resendCooldown > 0 || loading}
                  className="flex items-center gap-1.5 transition-colors disabled:opacity-50"
                  style={{ color: resendCooldown > 0 ? '#94A3B8' : '#2563EB' }}
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  {resendCooldown > 0 ? `Resend in ${resendCooldown}s` : 'Resend code'}
                </button>
              </div>
            </form>
          </>
        ) : (
          <>
            <form id="forgot-password-form" className="space-y-5" onSubmit={handleSendReset}>
              <div className="text-center mb-6">
                 <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl mb-3"
                  style={{ background: 'rgba(37,99,235,0.15)' }}>
                  <KeyRound className="w-7 h-7 text-primary" />
                 </div>
                 <h2 className="text-lg font-semibold text-foreground">Forgot Password</h2>
                 <p className="text-sm text-text-muted mt-1">
                   Enter your email and we'll send you a recovery code.
                 </p>
              </div>

              {/* Email */}
              <div className="space-y-2">
                <Label htmlFor="email" className="text-foreground text-sm font-medium">
                  Email address
                </Label>
                <div className="relative">
                  <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-text-muted" />
                  <Input
                    id="email"
                    type="email"
                    placeholder="you@example.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    autoComplete="email"
                    className="pl-10 bg-surface border-surface-2 text-foreground placeholder:text-text-muted focus:border-indigo h-11"
                  />
                </div>
              </div>

              {/* Error */}
              {error && (
                <div id="auth-error"
                  className="rounded-lg px-4 py-3 text-sm text-danger"
                  style={{ background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.2)' }}>
                  {error}
                </div>
              )}

              {/* Submit */}
              <Button
                id="btn-send-reset"
                type="submit"
                disabled={loading || !email.trim()}
                className="w-full h-11 gradient-primary hover:opacity-90 text-white font-semibold rounded-xl glow-primary transition-all duration-200"
              >
                {loading ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
                {loading ? 'Sending code…' : 'Send Recovery Code →'}
              </Button>
            </form>

            {/* Back to login */}
            <div className="mt-6 text-center">
              <Link href="/login" className="text-sm text-text-muted hover:text-foreground flex items-center justify-center gap-1.5 transition-colors">
                <ArrowLeft className="w-3.5 h-3.5" />
                Back to sign in
              </Link>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
