'use client';

import React from 'react';

export default function DashboardSkeleton() {
    return (
        <div className="min-h-screen flex flex-col bg-base-100" data-testid="loading-page" aria-busy="true" aria-label="Loading dashboard">
            {/* Header skeleton */}
            <header className="bg-[var(--card-bg)] border-b border-[var(--border-color)] py-2.5 md:py-3.5 sticky top-0 z-50">
                <div className="w-full max-w-6xl mx-auto px-3 md:px-8 flex justify-between items-center gap-4">
                    <div className="flex items-center gap-2.5">
                        <div className="skeleton w-7 h-7 rounded-lg" />
                        <div className="skeleton w-24 h-5 rounded-md" />
                    </div>
                    <div className="hidden md:flex gap-2.5">
                        <div className="skeleton w-20 h-9 rounded-lg" />
                        <div className="skeleton w-24 h-9 rounded-lg" />
                        <div className="skeleton w-32 h-9 rounded-lg" />
                    </div>
                    <div className="md:hidden skeleton w-8 h-8 rounded-lg" />
                </div>
            </header>

            <main className="flex-1 py-3.5 md:py-6">
                <div className="w-full max-w-6xl mx-auto px-3 md:px-8 flex flex-col gap-3.5 md:gap-5">
                    {/* Summary strip skeleton */}
                    <div className="bg-[var(--card-bg)] border border-[var(--border-color)] rounded-2xl grid grid-cols-3 divide-x divide-[var(--border-color)]">
                        {[0, 1, 2].map((i) => (
                            <div key={i} className="px-3 py-3 md:px-5 md:py-4 flex flex-col gap-2">
                                <div className="skeleton h-3 w-14 rounded" />
                                <div className="skeleton h-5 w-20 md:w-28 rounded" />
                            </div>
                        ))}
                    </div>

                    {/* Quick filter row skeleton */}
                    <div className="flex items-center justify-between gap-3">
                        <div className="skeleton h-8 w-44 rounded-xl" />
                        <div className="skeleton h-8 w-20 rounded-xl" />
                    </div>

                    {/* 12-col split skeleton */}
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-6 items-start">
                        <div className="lg:col-span-5 bg-[var(--card-bg)] border border-[var(--border-color)] rounded-2xl p-4 flex flex-col gap-4">
                            <div className="skeleton h-4 w-32 rounded" />
                            <div className="skeleton w-44 h-44 rounded-full mx-auto" />
                            <div className="flex flex-col gap-2">
                                <div className="skeleton h-11 w-full rounded-xl" />
                                <div className="skeleton h-11 w-full rounded-xl" />
                            </div>
                        </div>

                        <div className="lg:col-span-7 flex flex-col gap-3">
                            <div className="skeleton h-9 w-full rounded-xl" />
                            <div className="bg-[var(--card-bg)] border border-[var(--border-color)] rounded-2xl divide-y divide-[var(--border-color)]">
                                {[0, 1, 2, 3, 4].map((i) => (
                                    <div key={i} className="flex items-center gap-3 px-3 py-2.5 md:px-4 md:py-3">
                                        <div className="skeleton w-9 h-9 rounded-xl shrink-0" />
                                        <div className="flex-1 flex flex-col gap-1.5">
                                            <div className="skeleton h-3.5 w-32 rounded" />
                                            <div className="skeleton h-3 w-20 rounded" />
                                        </div>
                                        <div className="skeleton h-4 w-16 rounded shrink-0" />
                                    </div>
                                ))}
                            </div>
                        </div>
                    </div>
                </div>
            </main>
        </div>
    );
}
