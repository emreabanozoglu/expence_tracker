// ExpenseList Component - Date-grouped or ranked transaction ledger

'use client';

import React, { useMemo } from 'react';
import { format, isToday, isYesterday, isSameYear } from 'date-fns';
import { Receipt } from 'lucide-react';
import { Expense } from '@/lib/types';
import { useSettingsContext } from '@/lib/context/SettingsContext';
import { formatCurrency } from '@/lib/utils/formatting';
import ExpenseItem from './ExpenseItem';

export interface ExpenseListProps {
    expenses: Expense[];
    onEdit: (expense: Expense) => void;
    onDelete: (id: string) => void;
    onItemClick?: (expense: Expense) => void;
    groupByDate?: boolean;
}

function getDateGroupLabel(dateStr: string): string {
    const d = new Date(dateStr);
    if (Number.isNaN(d.getTime())) return dateStr;
    if (isToday(d)) return 'Today';
    if (isYesterday(d)) return 'Yesterday';
    if (isSameYear(d, new Date())) return format(d, 'EEE, d MMM');
    return format(d, 'EEE, d MMM yyyy');
}

export default function ExpenseList({
    expenses,
    onEdit,
    onDelete,
    onItemClick,
    groupByDate = true,
}: ExpenseListProps) {
    const { settings } = useSettingsContext();

    const groups = useMemo(() => {
        if (!groupByDate) return [];

        const map = new Map<string, { key: string; label: string; net: number; items: Expense[] }>();

        for (const expense of expenses) {
            const d = new Date(expense.date);
            const key = Number.isNaN(d.getTime()) ? expense.date.slice(0, 10) : format(d, 'yyyy-MM-dd');
            let group = map.get(key);
            if (!group) {
                group = {
                    key,
                    label: getDateGroupLabel(expense.date),
                    net: 0,
                    items: [],
                };
                map.set(key, group);
            }
            group.net += expense.type === 'income' ? expense.amount : -expense.amount;
            group.items.push(expense);
        }

        return Array.from(map.values());
    }, [expenses, groupByDate]);

    if (expenses.length === 0) {
        return (
            <div className="text-center py-10 px-6 bg-[var(--card-bg)] rounded-2xl border border-[var(--border-color)]" data-testid="empty-state">
                <div className="w-12 h-12 rounded-2xl bg-base-200 text-base-content/50 flex items-center justify-center mx-auto mb-3">
                    <Receipt size={22} strokeWidth={1.6} />
                </div>
                <h3 className="text-base font-bold mb-1 text-base-content">No transactions yet</h3>
                <p className="text-xs md:text-sm text-base-content/60 max-w-xs mx-auto m-0">
                    Start tracking your income and expenses by adding or scanning a bill.
                </p>
            </div>
        );
    }

    if (!groupByDate) {
        return (
            <div
                className="bg-[var(--card-bg)] border border-[var(--border-color)] rounded-2xl divide-y divide-[var(--border-color)] overflow-hidden"
                data-testid="expense-flat-list"
            >
                {expenses.map((expense) => (
                    <ExpenseItem
                        key={expense.id}
                        expense={expense}
                        onEdit={onEdit}
                        onDelete={onDelete}
                        onClick={onItemClick}
                        showDate
                    />
                ))}
            </div>
        );
    }

    return (
        <div className="flex flex-col gap-3 md:gap-4">
            {groups.map((group) => {
                const isPositive = group.net > 0;
                const isNegative = group.net < 0;
                return (
                    <section key={group.key} data-testid="expense-date-group" aria-label={group.label}>
                        <div className="flex items-center justify-between px-1 mb-1.5">
                            <span className="text-xs font-semibold text-base-content/60">
                                {group.label}
                            </span>
                            <span
                                className={`text-xs font-semibold tabular-nums ${
                                    isPositive
                                        ? 'text-success'
                                        : isNegative
                                          ? 'text-base-content/65'
                                          : 'text-base-content/50'
                                }`}
                            >
                                {isPositive ? '+' : isNegative ? '-' : ''}
                                {formatCurrency(Math.abs(group.net), settings.currencySymbol)}
                            </span>
                        </div>
                        <div className="bg-[var(--card-bg)] border border-[var(--border-color)] rounded-2xl divide-y divide-[var(--border-color)] overflow-hidden">
                            {group.items.map((expense) => (
                                <ExpenseItem
                                    key={expense.id}
                                    expense={expense}
                                    onEdit={onEdit}
                                    onDelete={onDelete}
                                    onClick={onItemClick}
                                />
                            ))}
                        </div>
                    </section>
                );
            })}
        </div>
    );
}
