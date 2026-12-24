'use client';

import React, { useEffect, useMemo } from 'react';
import { X, RotateCcw, Paperclip, Repeat, ArrowUpDown } from 'lucide-react';
import {
    DateRangePreset,
    Expense,
    PaydayConfig,
    ReceiptFilterType,
    SortOption,
} from '@/lib/types';
import { useSettingsContext } from '@/lib/context/SettingsContext';
import { DEFAULT_INCOME_CATEGORIES } from '@/lib/constants/defaultCategories';
import { CATEGORY_COLORS, CATEGORY_ICONS } from '@/lib/constants';
import { formatCurrency } from '@/lib/utils/formatting';
import TypeFilter from './TypeFilter';
import DateRangeFilter from './DateRangeFilter';
import RecurringFilter, { RecurringFilterType } from './RecurringFilter';
import Button from '../ui/Button';

export interface FilterDrawerProps {
    isOpen: boolean;
    onClose: () => void;
    dateRange: DateRangePreset;
    setDateRange: (range: DateRangePreset) => void;
    filterType: 'all' | 'expense' | 'income';
    setFilterType: (type: 'all' | 'expense' | 'income') => void;
    recurringFilter: RecurringFilterType;
    setRecurringFilter: (type: RecurringFilterType) => void;
    selectedCategories: string[];
    onToggleCategory: (category: string) => void;
    onClearCategories: () => void;
    minAmount: string;
    setMinAmount: (val: string) => void;
    maxAmount: string;
    setMaxAmount: (val: string) => void;
    currencyFilter: string;
    setCurrencyFilter: (val: string) => void;
    receiptFilter: ReceiptFilterType;
    setReceiptFilter: (val: ReceiptFilterType) => void;
    sortBy: SortOption;
    setSortBy: (val: SortOption) => void;
    expenses: Expense[];
    dateFilteredExpenses: Expense[];
    matchingCount: number;
    matchingTotal: number;
    paydayConfig?: PaydayConfig;
    onReset: () => void;
}

const SORT_OPTIONS: { value: SortOption; label: string }[] = [
    { value: 'newest', label: 'Newest first' },
    { value: 'oldest', label: 'Oldest first' },
    { value: 'highest', label: 'Highest amount' },
    { value: 'lowest', label: 'Lowest amount' },
];

const AMOUNT_PRESETS: { label: string; min: string; max: string }[] = [
    { label: 'Any', min: '', max: '' },
    { label: '< 100', min: '', max: '100' },
    { label: '100–500', min: '100', max: '500' },
    { label: '500+', min: '500', max: '' },
];

export default function FilterDrawer({
    isOpen,
    onClose,
    dateRange,
    setDateRange,
    filterType,
    setFilterType,
    recurringFilter,
    setRecurringFilter,
    selectedCategories,
    onToggleCategory,
    onClearCategories,
    minAmount,
    setMinAmount,
    maxAmount,
    setMaxAmount,
    currencyFilter,
    setCurrencyFilter,
    receiptFilter,
    setReceiptFilter,
    sortBy,
    setSortBy,
    expenses,
    dateFilteredExpenses,
    matchingCount,
    matchingTotal,
    paydayConfig,
    onReset,
}: FilterDrawerProps) {
    const { settings } = useSettingsContext();

    // Prevent body scroll when open
    useEffect(() => {
        if (isOpen) {
            document.body.style.overflow = 'hidden';
        } else {
            document.body.style.overflow = '';
        }
        return () => {
            document.body.style.overflow = '';
        };
    }, [isOpen]);

    // Close on escape
    useEffect(() => {
        const handleEscape = (e: KeyboardEvent) => {
            if (e.key === 'Escape') onClose();
        };
        if (isOpen) {
            document.addEventListener('keydown', handleEscape);
        }
        return () => document.removeEventListener('keydown', handleEscape);
    }, [isOpen, onClose]);

    // Build category list with live counts from dateFilteredExpenses (filtered by type if active)
    const categoryOptions = useMemo(() => {
        const countMap = new Map<string, number>();
        for (const item of dateFilteredExpenses) {
            if (filterType !== 'all' && item.type !== filterType) continue;
            countMap.set(item.category, (countMap.get(item.category) || 0) + 1);
        }

        const baseDefs =
            filterType === 'income'
                ? [...DEFAULT_INCOME_CATEGORIES, ...settings.categories.filter((c) => c.type === 'income')]
                : filterType === 'expense'
                  ? settings.categories.filter((c) => c.type === 'expense' || !c.type)
                  : [...settings.categories, ...DEFAULT_INCOME_CATEGORIES];

        const seen = new Set<string>();
        const result: { name: string; icon: string; color: string; count: number }[] = [];

        for (const def of baseDefs) {
            if (seen.has(def.name)) continue;
            seen.add(def.name);
            result.push({
                name: def.name,
                icon: def.icon || CATEGORY_ICONS[def.name] || '📦',
                color: def.color || CATEGORY_COLORS[def.name] || CATEGORY_COLORS.Other,
                count: countMap.get(def.name) || 0,
            });
        }

        // Include any historical categories on expenses not in current settings
        for (const [name, count] of countMap.entries()) {
            if (!seen.has(name)) {
                seen.add(name);
                result.push({
                    name,
                    icon: CATEGORY_ICONS[name] || '📦',
                    color: CATEGORY_COLORS[name] || CATEGORY_COLORS.Other,
                    count,
                });
            }
        }

        // Show categories with transactions first, preserving order inside each group
        return result.sort((a, b) => (b.count > 0 ? 1 : 0) - (a.count > 0 ? 1 : 0));
    }, [dateFilteredExpenses, filterType, settings.categories]);

    // Detect unique foreign currencies across all transactions
    const foreignCurrencies = useMemo(() => {
        const set = new Set<string>();
        for (const e of expenses) {
            if (e.originalCurrency) {
                set.add(e.originalCurrency.toUpperCase());
            }
        }
        return Array.from(set).sort();
    }, [expenses]);

    const selectedSet = useMemo(() => new Set(selectedCategories), [selectedCategories]);

    return (
        <div
            className={`fixed inset-0 z-[1000] transition-opacity duration-200 ${isOpen ? 'opacity-100' : 'opacity-0 pointer-events-none'}`}
            aria-hidden={!isOpen}
        >
            {/* Backdrop */}
            <div
                className="absolute inset-0 bg-black/50 backdrop-blur-xs"
                onClick={onClose}
                aria-hidden="true"
            />

            {/* Drawer Panel */}
            <div
                className={`
                    absolute bottom-0 md:bottom-auto md:top-0 right-0 transform-gpu
                    w-full md:w-[420px] max-h-[88dvh] md:h-dvh md:max-h-none
                    bg-[var(--card-bg)] border-t md:border-t-0 md:border-l border-[var(--border-color)]
                    rounded-t-2xl md:rounded-none md:rounded-l-2xl shadow-2xl
                    flex flex-col
                    transition-transform duration-250 ease-out
                    ${isOpen ? 'translate-y-0 md:translate-x-0' : 'translate-y-full md:translate-y-0 md:translate-x-full'}
                `}
                role="dialog"
                aria-modal="true"
                aria-label="Filters and sorting"
                data-testid="filter-drawer"
            >
                {/* Header */}
                <div className="flex items-center justify-between px-4 py-3 md:px-5 md:py-4 border-b border-[var(--border-color)] shrink-0">
                    <div>
                        <h2 className="text-base md:text-lg font-bold tracking-tight text-base-content m-0">
                            Filters &amp; Sort
                        </h2>
                        <p className="text-[11px] text-base-content/55 m-0 tabular-nums">
                            {matchingCount} matching transaction{matchingCount === 1 ? '' : 's'}
                        </p>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        className="btn btn-sm btn-circle btn-ghost text-base-content/60 hover:text-base-content"
                        aria-label="Close filters"
                    >
                        <X size={18} />
                    </button>
                </div>

                {/* Body */}
                <div className="flex-1 overflow-y-auto px-4 py-4 md:px-5 md:py-5 flex flex-col gap-5">
                    {/* Sort Order */}
                    <section className="flex flex-col gap-2">
                        <label className="text-xs font-semibold text-base-content/75 flex items-center gap-1.5">
                            <ArrowUpDown size={13} className="text-base-content/55" />
                            Sort by
                        </label>
                        <div className="grid grid-cols-2 gap-1.5" role="group" aria-label="Sort order">
                            {SORT_OPTIONS.map((opt) => {
                                const active = sortBy === opt.value;
                                return (
                                    <button
                                        key={opt.value}
                                        type="button"
                                        onClick={() => setSortBy(opt.value)}
                                        className={`py-2 px-3 rounded-xl text-xs font-medium border transition-colors cursor-pointer touch-manipulation ${
                                            active
                                                ? 'bg-primary text-primary-content border-primary font-semibold'
                                                : 'bg-base-200/55 text-base-content/75 border-[var(--border-color)] hover:bg-base-200'
                                        }`}
                                        aria-pressed={active}
                                        data-testid={`sort-option-${opt.value}`}
                                    >
                                        {opt.label}
                                    </button>
                                );
                            })}
                        </div>
                    </section>

                    {/* Transaction Type */}
                    <section className="flex flex-col gap-2">
                        <label className="text-xs font-semibold text-base-content/75">
                            Transaction type
                        </label>
                        <TypeFilter selected={filterType} onSelect={setFilterType} />
                    </section>

                    {/* Date Period */}
                    <section className="flex flex-col gap-2">
                        <label className="text-xs font-semibold text-base-content/75">
                            Date period
                        </label>
                        <DateRangeFilter
                            selected={dateRange}
                            onSelect={setDateRange}
                            expenses={expenses}
                            paydayConfig={paydayConfig}
                        />
                    </section>

                    {/* Multi-select Categories */}
                    <section className="flex flex-col gap-2">
                        <div className="flex items-center justify-between">
                            <label className="text-xs font-semibold text-base-content/75">
                                Categories
                                {selectedCategories.length > 0 && (
                                    <span className="ml-1.5 text-primary tabular-nums">
                                        ({selectedCategories.length})
                                    </span>
                                )}
                            </label>
                            {selectedCategories.length > 0 && (
                                <button
                                    type="button"
                                    onClick={onClearCategories}
                                    className="text-xs font-medium text-primary hover:underline cursor-pointer touch-manipulation bg-transparent border-0 p-0"
                                >
                                    Clear
                                </button>
                            )}
                        </div>
                        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter by categories">
                            {categoryOptions.map((cat) => {
                                const active = selectedSet.has(cat.name);
                                return (
                                    <button
                                        key={cat.name}
                                        type="button"
                                        onClick={() => onToggleCategory(cat.name)}
                                        className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full text-xs font-medium border transition-colors cursor-pointer touch-manipulation ${
                                            active
                                                ? 'bg-primary text-primary-content border-primary font-semibold'
                                                : cat.count > 0
                                                  ? 'bg-base-200/70 text-base-content border-[var(--border-color)] hover:bg-base-200'
                                                  : 'bg-transparent text-base-content/50 border-[var(--border-color)] hover:bg-base-200/50'
                                        }`}
                                        aria-pressed={active}
                                        data-testid={`filter-category-chip-${cat.name}`}
                                    >
                                        <span aria-hidden="true">{cat.icon}</span>
                                        <span>{cat.name}</span>
                                        {cat.count > 0 && (
                                            <span className={`text-[10px] tabular-nums ${active ? 'opacity-85' : 'opacity-60'}`}>
                                                {cat.count}
                                            </span>
                                        )}
                                    </button>
                                );
                            })}
                        </div>
                    </section>

                    {/* Amount Range */}
                    <section className="flex flex-col gap-2">
                        <label className="text-xs font-semibold text-base-content/75">
                            Amount range ({settings.currencySymbol})
                        </label>
                        <div className="flex flex-wrap gap-1.5">
                            {AMOUNT_PRESETS.map((preset) => {
                                const active = minAmount === preset.min && maxAmount === preset.max;
                                return (
                                    <button
                                        key={preset.label}
                                        type="button"
                                        onClick={() => {
                                            setMinAmount(preset.min);
                                            setMaxAmount(preset.max);
                                        }}
                                        className={`px-2.5 py-1 rounded-lg text-xs font-medium border transition-colors cursor-pointer touch-manipulation ${
                                            active
                                                ? 'bg-primary text-primary-content border-primary font-semibold'
                                                : 'bg-base-200/60 text-base-content/75 border-[var(--border-color)] hover:bg-base-200'
                                        }`}
                                        aria-pressed={active}
                                    >
                                        {preset.label}
                                    </button>
                                );
                            })}
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                            <input
                                type="number"
                                min="0"
                                step="0.01"
                                inputMode="decimal"
                                value={minAmount}
                                onChange={(e) => setMinAmount(e.target.value)}
                                placeholder={`Min (${settings.currencySymbol})`}
                                aria-label="Minimum amount"
                                className="input input-bordered h-9 min-h-9 px-2.5 text-base sm:text-xs bg-[var(--card-bg)] border-[var(--border-color)] tabular-nums"
                                data-testid="filter-min-amount"
                            />
                            <input
                                type="number"
                                min="0"
                                step="0.01"
                                inputMode="decimal"
                                value={maxAmount}
                                onChange={(e) => setMaxAmount(e.target.value)}
                                placeholder={`Max (${settings.currencySymbol})`}
                                aria-label="Maximum amount"
                                className="input input-bordered h-9 min-h-9 px-2.5 text-base sm:text-xs bg-[var(--card-bg)] border-[var(--border-color)] tabular-nums"
                                data-testid="filter-max-amount"
                            />
                        </div>
                    </section>

                    {/* Currency Filter */}
                    {foreignCurrencies.length > 0 && (
                        <section className="flex flex-col gap-2">
                            <label className="text-xs font-semibold text-base-content/75">
                                Currency
                            </label>
                            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter by currency">
                                {[
                                    { value: 'all', label: 'All currencies' },
                                    { value: 'local', label: `${settings.currency} only` },
                                    ...foreignCurrencies.map((code) => ({ value: code, label: code })),
                                ].map((opt) => {
                                    const active = currencyFilter === opt.value;
                                    return (
                                        <button
                                            key={opt.value}
                                            type="button"
                                            onClick={() => setCurrencyFilter(opt.value)}
                                            className={`px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer touch-manipulation ${
                                                active
                                                    ? 'bg-primary text-primary-content border-primary font-semibold'
                                                    : 'bg-base-200/60 text-base-content/75 border-[var(--border-color)] hover:bg-base-200'
                                            }`}
                                            aria-pressed={active}
                                            data-testid={`filter-currency-${opt.value}`}
                                        >
                                            {opt.label}
                                        </button>
                                    );
                                })}
                            </div>
                        </section>
                    )}

                    {/* Status & Receipt Attachments */}
                    <section className="flex flex-col gap-3">
                        <div className="flex flex-col gap-1.5">
                            <label className="text-xs font-semibold text-base-content/75 flex items-center gap-1.5">
                                <Repeat size={13} className="text-base-content/55" />
                                Recurring status
                            </label>
                            <RecurringFilter selected={recurringFilter} onSelect={setRecurringFilter} />
                        </div>

                        <div className="flex flex-col gap-1.5">
                            <label className="text-xs font-semibold text-base-content/75 flex items-center gap-1.5">
                                <Paperclip size={13} className="text-base-content/55" />
                                Receipt attachment
                            </label>
                            <div className="grid grid-cols-3 bg-base-200/70 p-0.5 rounded-xl border border-[var(--border-color)]" role="group" aria-label="Filter by receipt attachment">
                                {[
                                    { value: 'all' as ReceiptFilterType, label: 'All' },
                                    { value: 'with' as ReceiptFilterType, label: 'With receipt' },
                                    { value: 'without' as ReceiptFilterType, label: 'No receipt' },
                                ].map((opt) => {
                                    const active = receiptFilter === opt.value;
                                    return (
                                        <button
                                            key={opt.value}
                                            type="button"
                                            onClick={() => setReceiptFilter(opt.value)}
                                            className={`py-1.5 px-2 text-xs font-medium rounded-[10px] border transition-colors cursor-pointer touch-manipulation ${
                                                active
                                                    ? 'bg-[var(--card-bg)] text-base-content font-semibold border-[var(--border-color)]'
                                                    : 'text-base-content/60 border-transparent hover:text-base-content'
                                            }`}
                                            aria-pressed={active}
                                            data-testid={`filter-receipt-${opt.value}`}
                                        >
                                            {opt.label}
                                        </button>
                                    );
                                })}
                            </div>
                        </div>
                    </section>
                </div>

                {/* Footer */}
                <div className="p-3.5 pb-[max(0.875rem,env(safe-area-inset-bottom,0px))] md:px-5 md:py-4 border-t border-[var(--border-color)] bg-[var(--card-bg)] flex gap-2.5 shrink-0">
                    <Button
                        variant="ghost"
                        className="border border-[var(--border-color)] text-base-content/80 hover:bg-base-200 shrink-0"
                        onClick={onReset}
                        data-testid="filter-reset-all"
                    >
                        <RotateCcw size={14} />
                        Reset
                    </Button>
                    <Button
                        variant="primary"
                        className="flex-1 tabular-nums"
                        onClick={onClose}
                        data-testid="filter-apply-button"
                    >
                        Show {matchingCount} transaction{matchingCount === 1 ? '' : 's'}
                        {matchingCount > 0 && matchingTotal > 0 ? ` (${formatCurrency(matchingTotal, settings.currencySymbol)})` : ''}
                    </Button>
                </div>
            </div>
        </div>
    );
}
