// Auth Page Component - Single-User Sign In

'use client';

import React, { useState } from 'react';
import { useAuth } from '@/lib/context/AuthContext';
import { useRouter } from 'next/navigation';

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
        <div className="min-h-screen w-full flex bg-base-100 overflow-hidden">
            {/* Left Side: Brand Section */}
            <div className="hidden lg:flex flex-1 flex-col justify-center p-16 relative overflow-hidden bg-gradient-to-br from-primary to-primary-focus text-primary-content">
                <div className="absolute top-[-100px] right-[-100px] w-[400px] h-[400px] bg-[#4f46e5] rounded-full blur-[80px] opacity-40 animate-pulse"></div>
                <div className="absolute bottom-[-50px] left-[-50px] w-[300px] h-[300px] bg-[#ec4899] rounded-full blur-[80px] opacity-40 animate-pulse delay-700"></div>

                <div className="relative z-10 max-w-xl">
                    <h1 className="text-6xl font-extrabold mb-6 leading-tight tracking-tight">
                        Personal<br />Expense Tracker
                    </h1>
                    <p className="text-xl opacity-90 leading-relaxed max-w-lg">
                        Track your spending, manage your pay cycle, and scan bills automatically with Gemini.
                    </p>
                </div>
            </div>

            {/* Right Side: Sign In Form */}
            <div className="flex-1 flex items-center justify-center p-4 lg:p-12 relative">
                <div className="w-full max-w-md p-4 lg:p-8 bg-base-100 lg:border lg:border-base-200 lg:rounded-2xl lg:shadow-xl animate-fade-in">
                    <div className="mb-5 lg:mb-8 text-left">
                        <h2 className="text-2xl lg:text-3xl font-bold text-base-content mb-1 lg:mb-2">
                            Welcome back
                        </h2>
                        <p className="text-base-content/60 text-sm lg:text-base m-0">
                            Sign in to manage your expenses.
                        </p>
                    </div>

                    <form onSubmit={handleLogin} className="flex flex-col gap-3.5 lg:gap-5">
                        <div className="flex flex-col gap-2">
                            <label htmlFor="email" className="text-sm font-semibold text-base-content">
                                Email
                            </label>
                            <input
                                id="email"
                                type="email"
                                value={email}
                                onChange={(e) => setEmail(e.target.value)}
                                className="input input-bordered w-full focus:input-primary"
                                placeholder="Enter your email"
                                required
                                autoComplete="email"
                                data-testid="email-input"
                            />
                        </div>

                        <div className="flex flex-col gap-2">
                            <label htmlFor="password" className="text-sm font-semibold text-base-content">
                                Password
                            </label>
                            <input
                                id="password"
                                type="password"
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                className="input input-bordered w-full focus:input-primary"
                                placeholder="••••••••"
                                required
                                minLength={6}
                                autoComplete="current-password"
                                data-testid="password-input"
                            />
                        </div>

                        {error && (
                            <div
                                className="alert alert-error text-sm py-2"
                                data-testid="auth-error-message"
                            >
                                <span>{error}</span>
                            </div>
                        )}

                        <button
                            type="submit"
                            className="btn btn-primary w-full mt-4"
                            disabled={loading}
                            data-testid="auth-submit-button"
                        >
                            {loading && <span className="loading loading-spinner loading-xs"></span>}
                            {loading ? 'Signing in...' : 'Sign In'}
                        </button>
                    </form>
                </div>
            </div>
        </div>
    );
}
