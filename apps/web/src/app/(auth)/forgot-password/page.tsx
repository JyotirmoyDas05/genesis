'use client';

import { useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { Eye, EyeOff, ArrowLeft, CheckCircle2 } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Spinner } from '@/components/Spinner';
import { resetPasswordAction } from '@/features/auth/auth.actions';
import {
  resetPasswordSchema,
  ResetPasswordFormValues,
} from '@/features/auth/auth.schemas';

/**
 * Local-only password reset. No SMTP, no reset link: this deployment runs on
 * one machine, so the form writes the new password straight to the database.
 * Existing sessions for the account are revoked by the API.
 */
export default function ForgotPasswordPage() {
  const [submitError, setSubmitError] = useState('');
  const [succeeded, setSucceeded] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ResetPasswordFormValues>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: {
      usernameOrEmail: '',
      newPassword: '',
      confirmPassword: '',
    },
  });

  const onSubmit = async (values: ResetPasswordFormValues) => {
    setSubmitError('');
    const result = await resetPasswordAction({
      usernameOrEmail: values.usernameOrEmail,
      newPassword: values.newPassword,
    });
    if (!result.ok) {
      setSubmitError(result.error);
      return;
    }
    setSucceeded(true);
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-linear-to-br from-indigo-50 via-white to-purple-50 dark:from-slate-950 dark:via-slate-900 dark:to-indigo-950 relative overflow-hidden">
      {/* Decorative background elements */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute -top-40 -right-40 w-80 h-80 bg-primary opacity-10 rounded-full blur-3xl"></div>
        <div className="absolute -bottom-40 -left-40 w-80 h-80 bg-purple-500 opacity-10 rounded-full blur-3xl"></div>
      </div>

      <div className="w-full max-w-md p-8 relative z-10">
        {/* Logo/Brand Section */}
        <div className="text-center mb-10">
          <div className="flex justify-center mb-6">
            <Image
              src="/genesis-logo.svg"
              alt="Genesis Logo"
              width={200}
              height={92}
              priority
              className="h-20 w-auto"
            />
          </div>
        </div>

        {/* Reset Card */}
        <div className="bg-white/80 dark:bg-slate-900/80 backdrop-blur-xl rounded-3xl shadow-2xl p-8 border border-slate-200/50 dark:border-slate-700/50">
          <h2 className="text-2xl font-bold text-slate-900 dark:text-white mb-2">
            Reset your password
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400 mb-8">
            Enter your account and a new password. No email is sent — this
            local instance updates the password directly.
          </p>

          {succeeded ? (
            <div className="space-y-6">
              <div className="p-4 rounded-xl bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 flex items-start gap-3">
                <CheckCircle2 className="h-5 w-5 text-green-600 dark:text-green-400 shrink-0 mt-0.5" />
                <p className="text-sm text-green-700 dark:text-green-300">
                  Password updated. You can now sign in with your new password.
                </p>
              </div>
              <Button asChild className="w-full" size="lg">
                <Link href="/login">Back to sign in</Link>
              </Button>
            </div>
          ) : (
            <>
              {submitError && (
                <div className="mb-6 p-4 rounded-xl bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800">
                  <p className="text-sm text-red-600 dark:text-red-400">{submitError}</p>
                </div>
              )}

              <form onSubmit={handleSubmit(onSubmit)} className="space-y-6" noValidate>
                <div>
                  <Label htmlFor="usernameOrEmail" className="text-slate-700 dark:text-slate-300 font-medium mb-2">
                    Email or Username
                  </Label>
                  <Input
                    id="usernameOrEmail"
                    type="text"
                    placeholder="you@example.com or username"
                    className="h-12 rounded-xl"
                    aria-invalid={!!errors.usernameOrEmail}
                    {...register('usernameOrEmail')}
                  />
                  {errors.usernameOrEmail && (
                    <p className="mt-1 text-xs text-red-600 dark:text-red-400">{errors.usernameOrEmail.message}</p>
                  )}
                </div>

                <div>
                  <Label htmlFor="newPassword" className="text-slate-700 dark:text-slate-300 font-medium mb-2">
                    New password
                  </Label>
                  <div className="relative">
                    <Input
                      id="newPassword"
                      type={showPassword ? 'text' : 'password'}
                      placeholder="At least 6 characters"
                      className="h-12 rounded-xl pr-12"
                      aria-invalid={!!errors.newPassword}
                      {...register('newPassword')}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(v => !v)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      aria-pressed={showPassword}
                      className="absolute inset-y-0 right-0 flex w-12 items-center justify-center rounded-r-xl text-slate-500 hover:text-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)] dark:text-slate-400 dark:hover:text-slate-200"
                    >
                      {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                    </button>
                  </div>
                  {errors.newPassword && (
                    <p className="mt-1 text-xs text-red-600 dark:text-red-400">{errors.newPassword.message}</p>
                  )}
                </div>

                <div>
                  <Label htmlFor="confirmPassword" className="text-slate-700 dark:text-slate-300 font-medium mb-2">
                    Confirm new password
                  </Label>
                  <Input
                    id="confirmPassword"
                    type={showPassword ? 'text' : 'password'}
                    placeholder="Repeat the new password"
                    className="h-12 rounded-xl"
                    aria-invalid={!!errors.confirmPassword}
                    {...register('confirmPassword')}
                  />
                  {errors.confirmPassword && (
                    <p className="mt-1 text-xs text-red-600 dark:text-red-400">{errors.confirmPassword.message}</p>
                  )}
                </div>

                <Button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full mt-8"
                  size="lg"
                >
                  {isSubmitting ? (
                    <span className="flex items-center gap-2">
                      <Spinner className="h-5 w-5 text-current" />
                      Updating...
                    </span>
                  ) : (
                    'Update password'
                  )}
                </Button>
              </form>
            </>
          )}

          {/* Back to login */}
          {!succeeded && (
            <div className="mt-8 text-center">
              <Link
                href="/login"
                className="inline-flex items-center gap-2 text-sm text-primary hover:text-primary-dark font-semibold transition-colors"
              >
                <ArrowLeft className="h-4 w-4" />
                Back to sign in
              </Link>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
