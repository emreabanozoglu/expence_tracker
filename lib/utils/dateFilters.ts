// Date filtering utility functions

import { Expense, DateRangePreset, PaydayConfig } from '../types';
import {
    startOfMonth,
    endOfMonth,
    startOfDay,
    endOfDay,
    subDays,
    subMonths,
    parse,
    isSameMonth,
} from 'date-fns';
import {
    DEFAULT_PAYDAY_CONFIG,
    filterExpensesBySalaryCycle,
    getCurrentCycle,
    parseSalaryCyclePreset,
} from './salaryCycle';

const CUSTOM_RANGE_REGEX = /^custom:(\d{4}-\d{2}-\d{2}):(\d{4}-\d{2}-\d{2})$/;

export function parseCustomDateRange(preset: string): { from: string; to: string } | null {
    const match = preset.match(CUSTOM_RANGE_REGEX);
    if (!match) return null;
    return { from: match[1], to: match[2] };
}

export function filterExpensesByDateRange(
    expenses: Expense[],
    preset: DateRangePreset,
    paydayConfig: PaydayConfig = DEFAULT_PAYDAY_CONFIG
): Expense[] {
    if (preset === 'all') {
        return expenses;
    }

    if (preset === 'currentCycle') {
        return filterExpensesBySalaryCycle(expenses, getCurrentCycle(paydayConfig));
    }

    const cycle = parseSalaryCyclePreset(preset, paydayConfig);
    if (cycle) {
        return filterExpensesBySalaryCycle(expenses, cycle);
    }

    const custom = parseCustomDateRange(preset);
    if (custom) {
        const startDate = startOfDay(parse(custom.from, 'yyyy-MM-dd', new Date()));
        const endDate = endOfDay(parse(custom.to, 'yyyy-MM-dd', new Date()));
        if (Number.isNaN(startDate.getTime()) || Number.isNaN(endDate.getTime())) {
            return expenses;
        }
        return expenses.filter((expense) => {
            const expenseDate = new Date(expense.date);
            return expenseDate >= startDate && expenseDate <= endDate;
        });
    }

    const now = new Date();
    let startDate: Date;
    let endDate: Date;

    if (preset === 'last7Days') {
        startDate = startOfDay(subDays(now, 6));
        endDate = endOfDay(now);
    } else if (preset === 'last30Days') {
        startDate = startOfDay(subDays(now, 29));
        endDate = endOfDay(now);
    } else if (preset === 'thisMonth') {
        startDate = startOfMonth(now);
        endDate = endOfMonth(now);
    } else if (preset === 'lastMonth') {
        const lastMonth = subMonths(now, 1);
        startDate = startOfMonth(lastMonth);
        endDate = endOfMonth(lastMonth);
    } else if (/^\d{4}-\d{2}$/.test(preset)) {
        const targetDate = parse(preset, 'yyyy-MM', new Date());
        return expenses.filter((expense) => {
            const expenseDate = new Date(expense.date);
            return isSameMonth(expenseDate, targetDate);
        });
    } else {
        return expenses;
    }

    return expenses.filter((expense) => {
        const expenseDate = new Date(expense.date);
        return expenseDate >= startDate && expenseDate <= endDate;
    });
}
