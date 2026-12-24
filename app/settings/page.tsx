// Settings Page

'use client';

import React, { useState } from 'react';
import { useSettingsContext } from '@/lib/context/SettingsContext';
import { ArrowLeft } from 'lucide-react';
import Link from 'next/link';
import BottomNav from '@/components/ui/BottomNav';
import ThemeToggle from '@/components/ui/ThemeToggle';
import ProtectedRoute from '@/components/auth/ProtectedRoute';

// Components
import SettingsSidebar from '@/components/settings/SettingsSidebar';
import GeneralSettings from '@/components/settings/GeneralSettings';
import BudgetSettings from '@/components/settings/BudgetSettings';
import CategoriesSettings from '@/components/settings/CategoriesSettings';
import RecurringTransactionsList from '@/components/settings/RecurringTransactionsList';
import ExportSettings from '@/components/settings/ExportSettings';

export default function SettingsPage() {
    const { isLoading } = useSettingsContext();
    const [activeTab, setActiveTab] = useState('general');
    const [isMobileListOpen, setIsMobileListOpen] = useState(true);

    const handleTabChange = (tabId: string) => {
        setActiveTab(tabId);
        setIsMobileListOpen(false);
    };

    const handleBackToMenu = () => {
        setIsMobileListOpen(true);
    };

    if (isLoading) {
        return (
            <div className="min-h-screen bg-base-100 flex flex-col" data-testid="settings-loading" aria-busy="true">
                <header className="bg-[var(--card-bg)] border-b border-[var(--border-color)] py-3 md:py-6">
                    <div className="max-w-6xl mx-auto px-3 md:px-8 w-full flex flex-col gap-2">
                        <div className="skeleton h-3.5 w-28 rounded" />
                        <div className="skeleton h-6 w-24 rounded" />
                    </div>
                </header>
                <main className="flex-1 max-w-6xl mx-auto w-full p-3 md:p-8 flex flex-col md:flex-row gap-4 md:gap-10">
                    <div className="w-full md:w-56 flex flex-col gap-2">
                        {[0, 1, 2, 3, 4].map((i) => (
                            <div key={i} className="skeleton h-11 w-full rounded-xl" />
                        ))}
                    </div>
                    <div className="hidden md:flex flex-1 flex-col gap-4">
                        <div className="skeleton h-6 w-40 rounded" />
                        <div className="skeleton h-24 w-full rounded-2xl" />
                        <div className="skeleton h-24 w-full rounded-2xl" />
                    </div>
                </main>
            </div>
        );
    }

    const renderContent = () => {
        switch (activeTab) {
            case 'general':
                return <GeneralSettings />;
            case 'budget':
                return <BudgetSettings />;
            case 'categories':
                return <CategoriesSettings />;
            case 'recurring':
                return (
                    <div>
                        <h2 className="text-base md:text-xl font-bold mb-3 md:mb-6 text-base-content">Recurring Transactions</h2>
                        <RecurringTransactionsList />
                    </div>
                );
            case 'export':
                return <ExportSettings />;
            default:
                return <GeneralSettings />;
        }
    };

    return (
        <ProtectedRoute>
            <div className="min-h-screen bg-base-100 flex flex-col">
                <header className="bg-[var(--card-bg)] md:bg-[var(--card-bg)]/95 md:backdrop-blur-md border-b border-[var(--border-color)] py-3 md:py-6 sticky top-0 z-40">
                    <div className="max-w-6xl mx-auto px-3 md:px-8 w-full flex items-start justify-between gap-4">
                        <div>
                            <Link href="/dashboard" className="inline-flex items-center gap-1.5 text-base-content/60 text-xs md:text-sm font-medium mb-1 md:mb-2 hover:text-primary transition-colors">
                                <ArrowLeft size={15} />
                                Back to Dashboard
                            </Link>
                            <h1 className="text-xl md:text-2xl font-extrabold tracking-tight mb-0.5 text-base-content">Settings</h1>
                            <p className="text-base-content/60 text-xs md:text-sm m-0">
                                Customize your expense tracker preferences
                            </p>
                        </div>
                        <ThemeToggle />
                    </div>
                </header>

                <main className="flex-1 max-w-6xl mx-auto w-full p-3 md:p-8" style={{ paddingBottom: 'calc(72px + env(safe-area-inset-bottom, 0px))' }}>
                    <div className="flex flex-col md:flex-row gap-4 md:gap-10 items-start">
                        <aside className={`w-full md:w-56 shrink-0 md:sticky md:top-28 ${isMobileListOpen ? 'block' : 'hidden md:block'}`}>
                            <SettingsSidebar activeTab={activeTab} onTabChange={handleTabChange} />
                        </aside>
                        <section className={`w-full flex-1 min-w-0 fade-in ${!isMobileListOpen ? 'block' : 'hidden md:block'}`}>
                            <button
                                className="md:hidden flex items-center gap-1.5 bg-transparent border-none text-base-content/60 text-xs font-medium p-0 mb-3 cursor-pointer hover:text-primary"
                                onClick={handleBackToMenu}
                            >
                                <ArrowLeft size={14} />
                                Back to Settings
                            </button>
                            {renderContent()}
                        </section>
                    </div>
                </main>

                <BottomNav activePage="settings" />
            </div>
        </ProtectedRoute>
    );
}
