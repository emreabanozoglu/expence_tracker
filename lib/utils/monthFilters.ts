// Month filtering utility functions

import { Expense, PaydayConfig } from '../types';
import { format, parse, isSameMonth } from 'date-fns';
import { DEFAULT_PAYDAY_CONFIG, getCurrentCycle, parseSalaryCyclePreset } from './salaryCycle';
import { parseCustomDateRange } from './dateFilters';

export interface MonthOption {
    value: string; // 'YYYY-MM' format
    label: string; // 'January 2026' format
    year: number;
    month: number;
}

/**
 * Get all unique months that have expenses
 * Returns sorted array of months (most recent first)
 */
export function getAvailableMonths(expenses: Expense[]): MonthOption[] {
    if (expenses.length === 0) return [];

    const monthSet = new Set<string>();

    expenses.forEach((expense) => {
        const date = new Date(expense.date);
        if (!Number.isNaN(date.getTime())) {
            monthSet.add(format(date, 'yyyy-MM'));
        }
    });

    const sortedMonths = Array.from(monthSet).sort((a, b) => b.localeCompare(a));

    return sortedMonths.map((monthKey) => {
        const date = parse(monthKey, 'yyyy-MM', new Date());
        return {
            value: monthKey,
            label: format(date, 'MMMM yyyy'),
            year: date.getFullYear(),
            month: date.getMonth(),
        };
    });
}

/**
 * Filter expenses by a specific month
 */
export function filterExpensesByMonth(
    expenses: Expense[],
    monthKey: string
): Expense[] {
    const targetDate = parse(monthKey, 'yyyy-MM', new Date());

    return expenses.filter((expense) => {
        const expenseDate = new Date(expense.date);
        return isSameMonth(expenseDate, targetDate);
    });
}

/**
 * Get the display label for a date range preset
 */
export function getDateRangeLabel(
    preset: string,
    paydayConfig: PaydayConfig = DEFAULT_PAYDAY_CONFIG
): string {
    if (preset === 'all') return 'All Time';
    if (preset === 'last7Days') return 'Last 7 Days';
    if (preset === 'last30Days') return 'Last 30 Days';
    if (preset === 'thisMonth') return 'This Month';
    if (preset === 'lastMonth') return 'Last Month';
    if (preset === 'currentCycle') return `Current Cycle · ${getCurrentCycle(paydayConfig).label}`;

    const custom = parseCustomDateRange(preset);
    if (custom) {
        const fromDate = parse(custom.from, 'yyyy-MM-dd', new Date());
        const toDate = parse(custom.to, 'yyyy-MM-dd', new Date());
        if (!Number.isNaN(fromDate.getTime()) && !Number.isNaN(toDate.getTime())) {
            const sameYear = fromDate.getFullYear() === toDate.getFullYear();
            return `${format(fromDate, sameYear ? 'd MMM' : 'd MMM yyyy')} – ${format(toDate, 'd MMM yyyy')}`;
        }
    }

    const cycle = parseSalaryCyclePreset(preset, paydayConfig);
    if (cycle) return cycle.label;

    if (/^\d{4}-\d{2}$/.test(preset)) {
        const date = parse(preset, 'yyyy-MM', new Date());
        return format(date, 'MMMM yyyy');
    }

    return preset;
}
