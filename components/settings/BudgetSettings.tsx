'use client';

import React from 'react';
import { useSettingsContext } from '@/lib/context/SettingsContext';

export default function BudgetSettings() {
    const { settings, updateBudgetTargets } = useSettingsContext();

    return (
        <div className="w-full">
            <h2 className="text-base md:text-xl font-bold mb-3 md:mb-5 text-base-content tracking-tight">Budget & Goals</h2>
            <div className="grid gap-3 md:gap-4 max-w-xl">
                <div className="bg-[var(--card-bg)] border border-[var(--border-color)] rounded-2xl p-3.5 md:p-5">
                    <label className="block mb-1.5 md:mb-2 text-sm font-semibold text-base-content">Monthly Expense Budget</label>
                    <div className="flex items-center gap-2 md:gap-3 bg-base-200/50 border border-[var(--border-color)] rounded-xl px-3 focus-within:border-primary transition-colors">
                        <span className="text-base-content/60 font-semibold text-base">{settings.currencySymbol}</span>
                        <input
                            type="number"
                            placeholder="0.00"
                            value={settings.expenseTarget || ''}
                            onChange={(e) => updateBudgetTargets(e.target.value ? parseFloat(e.target.value) : undefined, settings.savingTarget)}
                            className="w-full py-2 md:py-2.5 bg-transparent border-0 outline-none text-base tabular-nums text-base-content placeholder:text-base-content/35"
                        />
                    </div>
                    <p className="text-xs text-base-content/60 mt-1.5 mb-0">
                        Set a limit for your monthly spending.
                    </p>
                </div>

                <div className="bg-[var(--card-bg)] border border-[var(--border-color)] rounded-2xl p-3.5 md:p-5">
                    <label className="block mb-1.5 md:mb-2 text-sm font-semibold text-base-content">Monthly Savings Goal</label>
                    <div className="flex items-center gap-2 md:gap-3 bg-base-200/50 border border-[var(--border-color)] rounded-xl px-3 focus-within:border-success transition-colors">
                        <span className="text-success font-semibold text-base">{settings.currencySymbol}</span>
                        <input
                            type="number"
                            placeholder="0.00"
                            value={settings.savingTarget || ''}
                            onChange={(e) => updateBudgetTargets(settings.expenseTarget, e.target.value ? parseFloat(e.target.value) : undefined)}
                            className="w-full py-2 md:py-2.5 bg-transparent border-0 outline-none text-base tabular-nums text-base-content placeholder:text-base-content/35"
                        />
                    </div>
                    <p className="text-xs text-base-content/60 mt-1.5 mb-0">
                        Target amount to save (Income - Expenses).
                    </p>
                </div>
            </div>
        </div>
    );
}
