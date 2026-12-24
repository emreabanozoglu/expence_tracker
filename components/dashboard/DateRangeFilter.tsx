// Date Range Filter Component - Salary Cycle, Calendar Month, Quick & Custom modes

'use client';

import React, { useMemo, useState, useEffect } from 'react';
import { format, subDays } from 'date-fns';
import { DateRangePreset, PaydayConfig, Expense } from '@/lib/types';
import { getAvailableMonths } from '@/lib/utils/monthFilters';
import { parseCustomDateRange } from '@/lib/utils/dateFilters';
import {
    DEFAULT_PAYDAY_CONFIG,
    describePaydayConfig,
    getAvailableSalaryCycles,
    getCurrentCycle,
    isSalaryCyclePreset,
} from '@/lib/utils/salaryCycle';
import { Calendar, ChevronDown, Wallet, CalendarRange } from 'lucide-react';

export interface DateRangeFilterProps {
    selected: DateRangePreset;
    onSelect: (preset: DateRangePreset) => void;
    expenses: Expense[];
    paydayConfig?: PaydayConfig;
}

type FilterMode = 'cycle' | 'month' | 'custom';

const modeOf = (preset: DateRangePreset): FilterMode => {
    if (parseCustomDateRange(preset)) return 'custom';
    if (preset === 'currentCycle' || isSalaryCyclePreset(preset)) return 'cycle';
    return 'month';
};

export default function DateRangeFilter({
    selected,
    onSelect,
    expenses,
    paydayConfig = DEFAULT_PAYDAY_CONFIG,
}: DateRangeFilterProps) {
    const [mode, setMode] = useState<FilterMode>(() => modeOf(selected));
    const parsedCustom = parseCustomDateRange(selected);
    const [customFrom, setCustomFrom] = useState(
        () => parsedCustom?.from || format(subDays(new Date(), 30), 'yyyy-MM-dd')
    );
    const [customTo, setCustomTo] = useState(
        () => parsedCustom?.to || format(new Date(), 'yyyy-MM-dd')
    );

    useEffect(() => {
        setMode(modeOf(selected));
        const custom = parseCustomDateRange(selected);
        if (custom) {
            setCustomFrom(custom.from);
            setCustomTo(custom.to);
        }
    }, [selected]);

    const availableMonths = useMemo(() => getAvailableMonths(expenses), [expenses]);
    const availableCycles = useMemo(
        () => getAvailableSalaryCycles(expenses, paydayConfig),
        [expenses, paydayConfig]
    );
    const currentCycleValue = useMemo(
        () => getCurrentCycle(paydayConfig).value,
        [paydayConfig]
    );

    const quickChips: { value: DateRangePreset; label: string }[] = [
        { value: 'currentCycle', label: 'Current Cycle' },
        { value: 'last7Days', label: 'Last 7d' },
        { value: 'last30Days', label: 'Last 30d' },
        { value: 'thisMonth', label: 'This Month' },
        { value: 'lastMonth', label: 'Last Month' },
        { value: 'all', label: 'All Time' },
    ];

    const handleModeChange = (next: FilterMode) => {
        setMode(next);
        if (next === 'cycle') {
            onSelect('currentCycle');
        } else if (next === 'month') {
            onSelect('thisMonth');
        } else if (customFrom && customTo && customFrom <= customTo) {
            onSelect(`custom:${customFrom}:${customTo}`);
        }
    };

    const handleCustomChange = (nextFrom: string, nextTo: string) => {
        setCustomFrom(nextFrom);
        setCustomTo(nextTo);
        if (nextFrom && nextTo && nextFrom <= nextTo) {
            onSelect(`custom:${nextFrom}:${nextTo}`);
        }
    };

    const isExplicitCycle = isSalaryCyclePreset(selected);
    const isMonthSelected = /^\d{4}-\d{2}$/.test(selected);

    const modes: { value: FilterMode; label: string; icon: React.ReactNode }[] = [
        { value: 'cycle', label: 'Cycle', icon: <Wallet size={13} /> },
        { value: 'month', label: 'Month', icon: <Calendar size={13} /> },
        { value: 'custom', label: 'Custom', icon: <CalendarRange size={13} /> },
    ];

    return (
        <div className="flex flex-col gap-2.5 w-full">
            {/* Quick Range Chips */}
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Quick date presets">
                {quickChips.map((chip) => {
                    const active = selected === chip.value;
                    return (
                        <button
                            key={chip.value}
                            type="button"
                            onClick={() => onSelect(chip.value)}
                            className={`px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer touch-manipulation ${
                                active
                                    ? 'bg-primary text-primary-content border-primary font-semibold'
                                    : 'bg-base-200/60 text-base-content/75 border-[var(--border-color)] hover:bg-base-200'
                            }`}
                            aria-pressed={active}
                            data-testid={`drawer-date-chip-${chip.value}`}
                        >
                            {chip.label}
                        </button>
                    );
                })}
            </div>

            {/* Mode Switch */}
            <div className="grid grid-cols-3 bg-base-200/70 p-0.5 rounded-xl border border-[var(--border-color)]">
                {modes.map((option) => (
                    <button
                        key={option.value}
                        type="button"
                        className={`
                            py-1.5 px-2 gap-1 text-xs font-medium rounded-[10px] transition-colors border cursor-pointer flex items-center justify-center touch-manipulation
                            ${mode === option.value
                                ? 'bg-[var(--card-bg)] text-base-content font-semibold border-[var(--border-color)]'
                                : 'text-base-content/60 border-transparent hover:text-base-content'
                            }
                        `}
                        onClick={() => handleModeChange(option.value)}
                        aria-pressed={mode === option.value}
                        data-testid={`drawer-date-mode-${option.value}`}
                    >
                        {option.icon}
                        {option.label}
                    </button>
                ))}
            </div>

            {mode === 'cycle' && (
                <div className="w-full">
                    <div className="relative w-full">
                        <select
                            className={`
                                w-full h-10 pl-3 pr-9 text-base sm:text-xs font-medium rounded-xl bg-[var(--card-bg)] appearance-none cursor-pointer transition-colors
                                focus:outline-none focus:border-primary
                                ${isExplicitCycle ? 'text-primary font-semibold bg-primary/5 border border-primary/35' : 'text-base-content/85 border border-[var(--border-color)] hover:bg-base-200/50'}
                            `}
                            value={isExplicitCycle ? selected : ''}
                            onChange={(e) => e.target.value && onSelect(e.target.value)}
                            aria-label="Select salary cycle"
                        >
                            <option value="">Select specific cycle...</option>
                            {availableCycles.map((cycle) => (
                                <option key={cycle.value} value={cycle.value}>
                                    {cycle.label}
                                    {cycle.value === currentCycleValue ? ' (current)' : ''}
                                </option>
                            ))}
                        </select>
                        <ChevronDown size={15} className={`absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none ${isExplicitCycle ? 'text-primary' : 'text-base-content/50'}`} />
                    </div>
                    <p className="text-[11px] text-base-content/55 mt-1.5 mb-0">
                        Payday: {describePaydayConfig(paydayConfig)}
                    </p>
                </div>
            )}

            {mode === 'month' && availableMonths.length > 0 && (
                <div className="relative w-full">
                    <select
                        className={`
                            w-full h-10 pl-3 pr-9 text-base sm:text-xs font-medium rounded-xl bg-[var(--card-bg)] appearance-none cursor-pointer transition-colors
                            focus:outline-none focus:border-primary
                            ${isMonthSelected ? 'text-primary font-semibold bg-primary/5 border border-primary/35' : 'text-base-content/85 border border-[var(--border-color)] hover:bg-base-200/50'}
                        `}
                        value={isMonthSelected ? selected : ''}
                        onChange={(e) => e.target.value && onSelect(e.target.value)}
                        aria-label="Select month"
                    >
                        <option value="">Select specific month...</option>
                        {availableMonths.map((month) => (
                            <option key={month.value} value={month.value}>
                                {month.label}
                            </option>
                        ))}
                    </select>
                    <ChevronDown size={15} className={`absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none ${isMonthSelected ? 'text-primary' : 'text-base-content/50'}`} />
                </div>
            )}

            {mode === 'custom' && (
                <div className="grid grid-cols-2 gap-2">
                    <label className="flex flex-col gap-1">
                        <span className="text-[11px] font-medium text-base-content/60">From</span>
                        <input
                            type="date"
                            value={customFrom}
                            max={customTo}
                            onChange={(e) => handleCustomChange(e.target.value, customTo)}
                            className="input input-bordered h-9 min-h-9 px-2.5 text-base sm:text-xs w-full bg-[var(--card-bg)] border-[var(--border-color)]"
                            data-testid="custom-date-from"
                        />
                    </label>
                    <label className="flex flex-col gap-1">
                        <span className="text-[11px] font-medium text-base-content/60">To</span>
                        <input
                            type="date"
                            value={customTo}
                            min={customFrom}
                            onChange={(e) => handleCustomChange(customFrom, e.target.value)}
                            className="input input-bordered h-9 min-h-9 px-2.5 text-base sm:text-xs w-full bg-[var(--card-bg)] border-[var(--border-color)]"
                            data-testid="custom-date-to"
                        />
                    </label>
                </div>
            )}
        </div>
    );
}
