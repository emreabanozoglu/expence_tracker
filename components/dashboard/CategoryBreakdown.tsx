// Category Breakdown Chart Component (iOS single-tap safe + multi-category selection)

'use client';

import React, { useState, useMemo, useEffect } from 'react';
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from 'recharts';
import { PieChart as PieChartIcon } from 'lucide-react';
import { Expense } from '@/lib/types';
import { calculateCategoryTotals } from '@/lib/utils/calculations';
import { formatCurrency, formatPercentage } from '@/lib/utils/formatting';
import { useSettingsContext } from '@/lib/context/SettingsContext';
import { CATEGORY_COLORS, CATEGORY_ICONS } from '@/lib/constants';
import { DEFAULT_INCOME_CATEGORIES } from '@/lib/constants/defaultCategories';
import Card from '../ui/Card';

export interface CategoryBreakdownProps {
    expenses: Expense[];
    filterType: 'all' | 'expense' | 'income';
    selectedCategories?: string[];
    onCategoryToggle?: (category: string) => void;
    onClearCategories?: () => void;
}

export default function CategoryBreakdown({
    expenses,
    filterType,
    selectedCategories = [],
    onCategoryToggle,
    onClearCategories,
}: CategoryBreakdownProps) {
    const { settings } = useSettingsContext();
    const [focusedIndex, setFocusedIndex] = useState<number | null>(null);
    const [hasFinePointer, setHasFinePointer] = useState(false);

    useEffect(() => {
        if (typeof window === 'undefined' || !window.matchMedia) return;
        const mq = window.matchMedia('(hover: hover) and (pointer: fine)');
        setHasFinePointer(mq.matches);
        const handler = (event: MediaQueryListEvent) => setHasFinePointer(event.matches);
        mq.addEventListener?.('change', handler);
        return () => mq.removeEventListener?.('change', handler);
    }, []);

    const selectedSet = useMemo(() => new Set(selectedCategories), [selectedCategories]);
    const hasSelection = selectedCategories.length > 0;

    // Calculate data based on filter type
    const chartData = useMemo(() => {
        if (filterType === 'all') {
            const income = expenses
                .filter(t => t.type === 'income')
                .reduce((sum, t) => sum + t.amount, 0);

            const expense = expenses
                .filter(t => t.type === 'expense')
                .reduce((sum, t) => sum + t.amount, 0);

            const data = [];
            if (expense > 0) data.push({ name: 'Expense', value: expense, percentage: 0, count: 0, type: 'expense' });
            if (income > 0) data.push({ name: 'Income', value: income, percentage: 0, count: 0, type: 'income' });

            const total = income + expense;
            return data.map(item => ({
                ...item,
                percentage: total > 0 ? (item.value / total) * 100 : 0,
                count: expenses.filter(t => t.type === item.type).length
            }));
        } else {
            const categoryTotals = calculateCategoryTotals(expenses);
            return categoryTotals
                .filter(cat => cat.total > 0)
                .map(cat => ({
                    name: cat.category,
                    value: cat.total,
                    percentage: cat.percentage,
                    count: cat.count,
                }));
        }
    }, [expenses, filterType]);

    const totalAmount = useMemo(() => chartData.reduce((sum, item) => sum + item.value, 0), [chartData]);

    const handleCategoryClick = (categoryName: string) => {
        onCategoryToggle?.(categoryName);
    };

    const getCategoryStyles = (name: string) => {
        if (filterType === 'all') {
            if (name === 'Income') return { color: '#059669', icon: '↗' };
            if (name === 'Expense') return { color: '#E11D48', icon: '↙' };
        }

        const customCat = settings.categories.find(c => c.name === name) ||
            DEFAULT_INCOME_CATEGORIES.find(c => c.name === name);

        const color = customCat?.color || CATEGORY_COLORS[name as keyof typeof CATEGORY_COLORS] || CATEGORY_COLORS.Other;
        const icon = customCat?.icon || CATEGORY_ICONS[name as keyof typeof CATEGORY_ICONS] || CATEGORY_ICONS.Other;

        return { color, icon };
    };

    const centerInfo = useMemo(() => {
        if (hasFinePointer && focusedIndex !== null && chartData[focusedIndex]) {
            const item = chartData[focusedIndex];
            return {
                label: item.name,
                value: formatCurrency(item.value, settings.currencySymbol)
            };
        }

        if (filterType === 'all') {
            const income = expenses
                .filter(t => t.type === 'income')
                .reduce((sum, t) => sum + t.amount, 0);
            const expense = expenses
                .filter(t => t.type === 'expense')
                .reduce((sum, t) => sum + t.amount, 0);
            return {
                label: 'Net balance',
                value: formatCurrency(income - expense, settings.currencySymbol)
            };
        }

        return {
            label: filterType === 'income' ? 'Total income' : 'Total spent',
            value: formatCurrency(totalAmount, settings.currencySymbol)
        };
    }, [hasFinePointer, focusedIndex, chartData, totalAmount, settings.currencySymbol, filterType, expenses]);

    const getOpacity = (entryName: string, index: number) => {
        if (hasSelection) {
            return selectedSet.has(entryName) ? 1 : 0.28;
        }
        if (hasFinePointer && focusedIndex !== null) {
            return focusedIndex === index ? 1 : 0.55;
        }
        return 1;
    };

    return (
        <Card className="flex flex-col p-0 md:p-0 gap-0 overflow-hidden">
            <div className="flex justify-between items-center px-3.5 py-2.5 md:px-5 md:py-3.5 border-b border-[var(--border-color)] gap-2">
                <h3 className="text-sm md:text-base font-bold tracking-tight m-0 text-base-content">
                    {filterType === 'all' ? 'Cash flow' : filterType === 'income' ? 'Income breakdown' : 'Spending breakdown'}
                </h3>
                {hasSelection && (
                    <button
                        type="button"
                        className="text-xs font-medium px-2 py-0.5 rounded-md bg-base-200 text-base-content/75 hover:text-base-content transition-colors cursor-pointer touch-manipulation"
                        onClick={() => onClearCategories?.()}
                    >
                        Clear ({selectedCategories.length})
                    </button>
                )}
            </div>

            {chartData.length === 0 ? (
                <div className="flex-1 flex flex-col items-center justify-center gap-2 p-8 md:p-10 text-sm text-base-content/55 text-center">
                    <PieChartIcon size={24} strokeWidth={1.5} className="opacity-50" />
                    <p className="m-0">No transactions to visualize</p>
                </div>
            ) : (
                <div className="flex flex-col gap-3 md:gap-4 p-3 md:p-5">
                    {/* Donut Chart */}
                    <div className="h-[185px] md:h-[210px] max-w-[230px] w-full mx-auto relative flex items-center justify-center">
                        <ResponsiveContainer width="100%" height="100%">
                            <PieChart>
                                <Pie
                                    data={chartData}
                                    cx="50%"
                                    cy="50%"
                                    innerRadius="65%"
                                    outerRadius="89%"
                                    paddingAngle={2.5}
                                    dataKey="value"
                                    stroke="none"
                                    onMouseEnter={hasFinePointer ? (_, index) => setFocusedIndex(index) : undefined}
                                    onMouseLeave={hasFinePointer ? () => setFocusedIndex(null) : undefined}
                                >
                                    {chartData.map((entry, index) => {
                                        const { color } = getCategoryStyles(entry.name);
                                        const opacity = getOpacity(entry.name, index);
                                        return (
                                            <Cell
                                                key={`cell-${index}`}
                                                fill={color}
                                                opacity={opacity}
                                                onClick={() => handleCategoryClick(entry.name)}
                                                style={{ cursor: 'pointer', outline: 'none' }}
                                            />
                                        );
                                    })}
                                </Pie>
                                {hasFinePointer && (
                                    <Tooltip
                                        content={() => null}
                                        cursor={false}
                                    />
                                )}
                            </PieChart>
                        </ResponsiveContainer>

                        {/* Center Text */}
                        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 text-center pointer-events-none max-w-[58%]">
                            <div className="text-[11px] font-medium text-base-content/55 mb-0.5 leading-tight">{centerInfo.label}</div>
                            <div className="text-base md:text-lg font-bold tracking-tight tabular-nums text-base-content leading-tight whitespace-nowrap">{centerInfo.value}</div>
                        </div>
                    </div>

                    {/* Interactive Legend List */}
                    <div className="flex flex-col gap-1.5 max-h-[260px] overflow-y-auto pr-0.5 custom-scrollbar">
                        {chartData.map((item, index) => {
                            const { color, icon } = getCategoryStyles(item.name);
                            const isFocused = hasFinePointer && focusedIndex === index;
                            const isSelected = selectedSet.has(item.name);
                            const isDimmed = hasSelection && !isSelected;

                            const maxPercentage = Math.max(...chartData.map(c => c.percentage));
                            const relativeWidth = maxPercentage > 0 ? (item.percentage / maxPercentage) * 100 : 0;

                            return (
                                <button
                                    type="button"
                                    key={item.name}
                                    className={`
                                        w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl border text-left cursor-pointer relative overflow-hidden flex-shrink-0 touch-manipulation active:opacity-80 transition-colors
                                        ${isSelected ? 'border-primary/45 bg-primary/[0.08]' : 'border-transparent bg-base-200/45 hover:bg-base-200/80'}
                                        ${isFocused && !isSelected ? 'bg-base-200/80' : ''}
                                    `}
                                    onPointerEnter={(e) => {
                                        if (e.pointerType === 'mouse' && hasFinePointer) {
                                            setFocusedIndex(index);
                                        }
                                    }}
                                    onPointerLeave={(e) => {
                                        if (e.pointerType === 'mouse' && hasFinePointer) {
                                            setFocusedIndex(null);
                                        }
                                    }}
                                    onClick={() => handleCategoryClick(item.name)}
                                    aria-pressed={isSelected}
                                    style={{
                                        opacity: isDimmed ? 0.45 : 1,
                                    }}
                                    data-testid={`legend-category-${item.name}`}
                                >
                                    {/* Background Proportional Bar */}
                                    <div
                                        className="absolute left-0 top-0 bottom-0 z-0 transition-[width] duration-300 ease-out"
                                        style={{
                                            width: `${relativeWidth}%`,
                                            backgroundColor: color,
                                            opacity: 0.09
                                        }}
                                        aria-hidden="true"
                                    />

                                    <div
                                        className="w-7 h-7 rounded-lg flex items-center justify-center text-sm flex-shrink-0 relative z-[1] font-semibold"
                                        style={{
                                            backgroundColor: `color-mix(in srgb, ${color} 15%, transparent)`,
                                            color,
                                        }}
                                        aria-hidden="true"
                                    >
                                        {icon}
                                    </div>

                                    <div className="flex-1 min-w-0 relative z-[1]">
                                        <div className="flex justify-between items-center gap-2">
                                            <span className="font-semibold text-xs md:text-[13px] text-base-content truncate">{item.name}</span>
                                            <span className="text-xs md:text-[13px] text-base-content font-semibold tabular-nums whitespace-nowrap">{formatCurrency(item.value, settings.currencySymbol)}</span>
                                        </div>
                                        <div className="text-[11px] text-base-content/55 tabular-nums leading-tight">
                                            {formatPercentage(item.percentage)}
                                            {` • ${item.count} ${item.count === 1 ? 'txn' : 'txns'}`}
                                        </div>
                                    </div>
                                </button>
                            );
                        })}
                    </div>
                </div>
            )}
        </Card>
    );
}
