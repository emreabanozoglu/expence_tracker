// Settings Page

'use client';

import React, { useState } from 'react';
import { useSettingsContext } from '@/lib/context/SettingsContext';
import { ArrowLeft } from 'lucide-react';
import Link from 'next/link';
import BottomNav from '@/components/ui/BottomNav';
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
            <div className="flex flex-col items-center justify-center min-h-screen gap-6" data-testid="settings-loading">
                <span className="loading loading-spinner loading-lg text-primary"></span>
                <p className="text-base-content/60 font-medium">Loading settings...</p>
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
                <header className="bg-base-100 border-b border-base-200 py-3 md:py-8">
                    <div className="max-w-7xl mx-auto px-3 md:px-8 w-full">
                        <Link href="/dashboard" className="inline-flex items-center gap-1.5 md:gap-2 text-base-content/60 text-xs md:text-sm font-medium mb-1.5 md:mb-4 hover:text-primary transition-colors">
                            <ArrowLeft size={16} className="md:w-5 md:h-5" />
                            Back to Dashboard
                        </Link>
                        <h1 className="text-xl md:text-3xl font-bold mb-0.5 md:mb-2 text-base-content">Settings</h1>
                        <p className="text-base-content/60 text-xs md:text-base m-0">
                            Customize your expense tracker preferences
                        </p>
                    </div>
                </header>

                <main className="flex-1 max-w-7xl mx-auto w-full p-3 md:p-8" style={{ paddingBottom: 'calc(64px + env(safe-area-inset-bottom, 0px))' }}>
                    <div className="flex flex-col md:flex-row gap-4 md:gap-12 items-start">
                        <aside className={`w-full md:w-60 shrink-0 md:sticky md:top-8 ${isMobileListOpen ? 'block' : 'hidden md:block'}`}>
                            <SettingsSidebar activeTab={activeTab} onTabChange={handleTabChange} />
                        </aside>
                        <section className={`w-full flex-1 min-w-0 animate-fade-in ${!isMobileListOpen ? 'block' : 'hidden md:block'}`}>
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
