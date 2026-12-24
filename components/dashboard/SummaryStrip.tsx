'use client';

import React, { useMemo } from 'react';
import { Expense } from '@/lib/types';
import { formatCurrency } from '@/lib/utils/formatting';
import { Target } from 'lucide-react';

export interface SummaryStripProps {
    expenses: Expense[];
    filterType: 'all' | 'expense' | 'income';
    onFilterTypeChange: (type: 'all' | 'expense' | 'income') => void;
    currencySymbol: string;
    expenseTarget?: number;
    onBudgetClick: () => void;
}

export default function SummaryStrip({
    expenses,
    filterType,
    onFilterTypeChange,
    currencySymbol,
    expenseTarget,
    onBudgetClick,
}: SummaryStripProps) {
    const { income, spent, net } = useMemo(() => {
        let inc = 0;
        let exp = 0;
        for (const item of expenses) {
            if (item.type === 'income') inc += item.amount;
            else exp += item.amount;
        }
        return { income: inc, spent: exp, net: inc - exp };
    }, [expenses]);

    const budgetRatio = expenseTarget && expenseTarget > 0 ? (spent / expenseTarget) * 100 : 0;
    const budgetPercent = Math.round(budgetRatio);
    const budgetClamped = Math.min(budgetRatio, 100);
    const budgetBarColor =
        budgetRatio > 100
            ? 'bg-error'
            : budgetRatio >= 85
              ? 'bg-warning'
              : 'bg-primary';

    const handleToggle = (target: 'all' | 'expense' | 'income') => {
        if (target === 'all') {
            onFilterTypeChange('all');
            return;
        }
        onFilterTypeChange(filterType === target ? 'all' : target);
    };

    const netColor =
        net > 0 ? 'text-success' : net < 0 ? 'text-error' : 'text-base-content';

    return (
        <section
            className="bg-[var(--card-bg)] border border-[var(--border-color)] rounded-2xl overflow-hidden"
            aria-label="Period summary"
            data-testid="summary-strip"
        >
            <div className="grid grid-cols-3 divide-x divide-[var(--border-color)]">
                {/* Net Balance */}
                <button
                    type="button"
                    onClick={() => handleToggle('all')}
                    className={`flex flex-col items-start px-3 py-2.5 md:px-5 md:py-3.5 text-left transition-colors relative cursor-pointer ${
                        filterType === 'all'
                            ? 'bg-primary/[0.04]'
                            : 'bg-transparent hover:bg-[var(--hover-bg)]'
                    }`}
                    data-testid="summary-net-button"
                    aria-pressed={filterType === 'all'}
                >
                    <span className="text-[11px] md:text-xs font-medium text-base-content/60 leading-none mb-1.5">
                        Net balance
                    </span>
                    <span className={`text-sm sm:text-base md:text-xl font-bold tracking-tight tabular-nums leading-tight truncate max-w-full ${netColor}`}>
                        {net > 0 ? '+' : net < 0 ? '-' : ''}
                        {formatCurrency(Math.abs(net), currencySymbol)}
                    </span>
                    {filterType === 'all' && (
                        <span className="w-6 h-0.5 rounded-full bg-primary mt-1.5" aria-hidden="true" />
                    )}
                </button>

                {/* Income */}
                <button
                    type="button"
                    onClick={() => handleToggle('income')}
                    className={`flex flex-col items-start px-3 py-2.5 md:px-5 md:py-3.5 text-left transition-colors relative cursor-pointer ${
                        filterType === 'income'
                            ? 'bg-success/[0.07]'
                            : 'bg-transparent hover:bg-[var(--hover-bg)]'
                    }`}
                    data-testid="summary-income-button"
                    aria-pressed={filterType === 'income'}
                >
                    <span className="flex items-center gap-1.5 text-[11px] md:text-xs font-medium text-base-content/60 leading-none mb-1.5">
                        <span className="w-1.5 h-1.5 rounded-full bg-success shrink-0" aria-hidden="true" />
                        Income
                    </span>
                    <span className="text-sm sm:text-base md:text-xl font-bold tracking-tight tabular-nums text-base-content leading-tight truncate max-w-full">
                        {formatCurrency(income, currencySymbol)}
                    </span>
                    {filterType === 'income' && (
                        <span className="w-6 h-0.5 rounded-full bg-success mt-1.5" aria-hidden="true" />
                    )}
                </button>

                {/* Spent */}
                <button
                    type="button"
                    onClick={() => handleToggle('expense')}
                    className={`flex flex-col items-start px-3 py-2.5 md:px-5 md:py-3.5 text-left transition-colors relative cursor-pointer ${
                        filterType === 'expense'
                            ? 'bg-error/[0.07]'
                            : 'bg-transparent hover:bg-[var(--hover-bg)]'
                    }`}
                    data-testid="summary-spent-button"
                    aria-pressed={filterType === 'expense'}
                >
                    <span className="flex items-center gap-1.5 text-[11px] md:text-xs font-medium text-base-content/60 leading-none mb-1.5">
                        <span className="w-1.5 h-1.5 rounded-full bg-error shrink-0" aria-hidden="true" />
                        Spent
                    </span>
                    <span className="text-sm sm:text-base md:text-xl font-bold tracking-tight tabular-nums text-base-content leading-tight truncate max-w-full">
                        {formatCurrency(spent, currencySymbol)}
                    </span>
                    {filterType === 'expense' && (
                        <span className="w-6 h-0.5 rounded-full bg-error mt-1.5" aria-hidden="true" />
                    )}
                </button>
            </div>

            {expenseTarget != null && expenseTarget > 0 && (
                <button
                    type="button"
                    onClick={onBudgetClick}
                    className="w-full px-3 py-2 md:px-5 md:py-2.5 border-t border-[var(--border-color)] bg-base-200/35 hover:bg-base-200/70 transition-colors flex items-center gap-3 text-left cursor-pointer"
                    data-testid="summary-budget-bar"
                >
                    <Target size={13} className="text-base-content/55 shrink-0" aria-hidden="true" />
                    <div className="flex-1 h-1.5 rounded-full bg-base-300/80 overflow-hidden">
                        <div
                            className={`h-full rounded-full transition-[width] duration-300 ${budgetBarColor}`}
                            style={{ width: `${budgetClamped}%` }}
                        />
                    </div>
                    <span className="text-[11px] md:text-xs font-medium text-base-content/70 tabular-nums whitespace-nowrap shrink-0">
                        {formatCurrency(spent, currencySymbol)} / {formatCurrency(expenseTarget, currencySymbol)}{' '}
                        <span className={budgetRatio > 100 ? 'text-error font-semibold' : 'text-base-content/55'}>
                            ({budgetPercent}%)
                        </span>
                    </span>
                </button>
            )}
        </section>
    );
}
