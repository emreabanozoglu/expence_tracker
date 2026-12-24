// Auth Page Component - Single-User Sign In

'use client';

import React, { useState } from 'react';
import { useAuth } from '@/lib/context/AuthContext';
import { useRouter } from 'next/navigation';
import Image from 'next/image';
import ThemeToggle from '@/components/ui/ThemeToggle';

export default function AuthPage() {
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);
    const { signIn } = useAuth();
    const router = useRouter();

    const handleLogin = async (e: React.FormEvent) => {
        e.preventDefault();
        setError('');
        setLoading(true);

        try {
            const result = await signIn(email, password);
            if (result.error) {
                setError(result.error.message);
            } else {
                router.push('/dashboard');
            }
        } catch {
            setError('An unexpected error occurred');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="min-h-screen w-full flex bg-base-100">
            {/* Left Side: Calm Nordic Ledger Brand Panel */}
            <div className="hidden lg:flex flex-1 flex-col justify-between p-14 relative overflow-hidden bg-[#0B1120] text-[#F8FAFC] border-r border-white/10">
                <div
                    className="pointer-events-none absolute -top-24 -right-24 w-[420px] h-[420px] rounded-full opacity-25 blur-[96px]"
                    style={{ background: 'radial-gradient(circle, #0D9488 0%, transparent 70%)' }}
                    aria-hidden="true"
                />
                <div
                    className="pointer-events-none absolute -bottom-32 -left-24 w-[380px] h-[380px] rounded-full opacity-15 blur-[96px]"
                    style={{ background: 'radial-gradient(circle, #14B8A6 0%, transparent 70%)' }}
                    aria-hidden="true"
                />

                <div className="relative z-10 flex items-center gap-2.5">
                    <Image src="/logo.png" alt="Bibudget Logo" width={30} height={30} className="rounded-lg" priority />
                    <span className="text-lg font-extrabold tracking-tight text-white">Bibudget</span>
                </div>

                <div className="relative z-10 max-w-md">
                    <h1 className="text-4xl font-extrabold mb-4 leading-[1.12] tracking-tight text-white">
                        Clear spending.<br />Every pay cycle.
                    </h1>
                    <p className="text-base text-slate-300/85 leading-relaxed m-0">
                        Track daily expenses, convert foreign currencies automatically, and import bills or card statements in seconds.
                    </p>
                </div>

                <div className="relative z-10 flex items-center gap-6 text-xs text-slate-400">
                    <span>Private single-user ledger</span>
                    <span className="w-1 h-1 rounded-full bg-slate-600" aria-hidden="true" />
                    <span>Gemini Flash receipt scanning</span>
                </div>
            </div>

            {/* Right Side: Sign In Form */}
            <div className="flex-1 flex flex-col items-center justify-center p-4 lg:p-12 relative">
                <div className="absolute top-4 right-4">
                    <ThemeToggle />
                </div>

                <div className="w-full max-w-sm p-5 lg:p-7 bg-[var(--card-bg)] border border-[var(--border-color)] rounded-2xl fade-in">
                    <div className="flex items-center gap-2 mb-5 lg:hidden">
                        <Image src="/logo.png" alt="Bibudget Logo" width={26} height={26} className="rounded-md" priority />
                        <span className="text-base font-extrabold tracking-tight text-base-content">Bibudget</span>
                    </div>

                    <div className="mb-5 text-left">
                        <h2 className="text-xl lg:text-2xl font-extrabold tracking-tight text-base-content mb-1">
                            Welcome back
                        </h2>
                        <p className="text-base-content/60 text-sm m-0">
                            Sign in to manage your expenses.
                        </p>
                    </div>

                    <form onSubmit={handleLogin} className="flex flex-col gap-3.5">
                        <div className="flex flex-col gap-1.5">
                            <label htmlFor="email" className="text-xs font-semibold text-base-content/80">
                                Email
                            </label>
                            <input
                                id="email"
                                type="email"
                                value={email}
                                onChange={(e) => setEmail(e.target.value)}
                                className="input input-bordered h-10 bg-base-100/50 border-[var(--input-border)] w-full text-base md:text-sm focus:border-primary"
                                placeholder="Enter your email"
                                required
                                autoComplete="email"
                                data-testid="email-input"
                            />
                        </div>

                        <div className="flex flex-col gap-1.5">
                            <label htmlFor="password" className="text-xs font-semibold text-base-content/80">
                                Password
                            </label>
                            <input
                                id="password"
                                type="password"
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                className="input input-bordered h-10 bg-base-100/50 border-[var(--input-border)] w-full text-base md:text-sm focus:border-primary"
                                placeholder="••••••••"
                                required
                                minLength={6}
                                autoComplete="current-password"
                                data-testid="password-input"
                            />
                        </div>

                        {error && (
                            <div
                                className="alert alert-error text-xs py-2.5 rounded-xl"
                                data-testid="auth-error-message"
                            >
                                <span>{error}</span>
                            </div>
                        )}

                        <button
                            type="submit"
                            className="btn btn-primary h-10 w-full mt-2 text-primary-content border-primary shadow-none"
                            disabled={loading}
                            data-testid="auth-submit-button"
                        >
                            {loading && <span className="loading loading-spinner loading-xs" />}
                            {loading ? 'Signing in...' : 'Sign In'}
                        </button>
                    </form>
                </div>
            </div>
        </div>
    );
}
