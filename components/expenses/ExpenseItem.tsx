// ExpenseItem Component - Single ledger row

'use client';

import React from 'react';
import { Expense } from '@/lib/types';
import { formatCurrency, formatDateDynamic, formatOriginalAmount } from '@/lib/utils/formatting';
import { useSettingsContext } from '@/lib/context/SettingsContext';
import { CATEGORY_COLORS, CATEGORY_ICONS } from '@/lib/constants';
import { Edit2, Trash2, Paperclip, Repeat } from 'lucide-react';
import { DEFAULT_INCOME_CATEGORIES } from '@/lib/constants/defaultCategories';

export interface ExpenseItemProps {
    expense: Expense;
    onEdit: (expense: Expense) => void;
    onDelete: (id: string) => void;
    onClick?: (expense: Expense) => void;
}

export default function ExpenseItem({ expense, onEdit, onDelete, onClick }: ExpenseItemProps) {
    const { settings } = useSettingsContext();

    const isIncome = expense.type === 'income';
    const hasDescription = Boolean(expense.description && expense.description.trim().length > 0);
    const primaryTitle = hasDescription ? expense.description!.trim() : expense.category;
    const secondaryLabel = hasDescription
        ? expense.category
        : formatDateDynamic(expense.date, settings.dateFormat);

    const categoryObj =
        settings.categories.find(c => c.name === expense.category) ||
        DEFAULT_INCOME_CATEGORIES.find(c => c.name === expense.category);

    const categoryColor = categoryObj?.color || CATEGORY_COLORS[expense.category as keyof typeof CATEGORY_COLORS] || CATEGORY_COLORS.Other;
    const categoryIcon = categoryObj?.icon || CATEGORY_ICONS[expense.category as keyof typeof CATEGORY_ICONS] || CATEGORY_ICONS.Other;

    const handleDelete = (e: React.MouseEvent) => {
        e.stopPropagation();
        onDelete(expense.id);
    };

    const handleEdit = (e: React.MouseEvent) => {
        e.stopPropagation();
        onEdit(expense);
    };

    return (
        <div
            className="group flex gap-2.5 md:gap-3.5 px-3 py-2.5 md:px-4 md:py-3 touch-manipulation hover:bg-[var(--hover-bg)]/80 transition-colors duration-150 items-center"
            data-testid="expense-item"
            onClick={() => onClick && onClick(expense)}
            style={{ cursor: onClick ? 'pointer' : 'default' }}
        >
            {/* Soft-tinted Category Icon Badge */}
            <div
                className="flex-shrink-0 w-9 h-9 md:w-10 md:h-10 rounded-xl flex items-center justify-center text-base md:text-lg"
                style={{
                    backgroundColor: `color-mix(in srgb, ${categoryColor} 14%, transparent)`,
                    border: `1px solid color-mix(in srgb, ${categoryColor} 22%, transparent)`,
                }}
                aria-hidden="true"
            >
                <span>{categoryIcon}</span>
            </div>

            {/* Primary & Secondary Info */}
            <div className="flex-1 min-w-0">
                <div className="flex justify-between items-center gap-2">
                    <h3 className="text-sm font-semibold text-base-content m-0 leading-snug truncate">
                        {primaryTitle}
                    </h3>
                    <div className={`text-sm font-bold tabular-nums whitespace-nowrap shrink-0 ${isIncome ? 'text-success' : 'text-base-content'}`}>
                        {isIncome ? '+' : '-'}{formatCurrency(expense.amount, settings.currencySymbol)}
                    </div>
                </div>

                <div className="flex justify-between items-center gap-2 mt-0.5">
                    <p className="text-[11px] md:text-xs text-base-content/55 m-0 font-medium flex items-center gap-1.5 min-w-0">
                        <span className="truncate">{secondaryLabel}</span>
                        {expense.isRecurring && (
                            <Repeat
                                size={11}
                                className="text-primary/80 shrink-0"
                                aria-label="Recurring transaction"
                            />
                        )}
                        {expense.receiptPath && (
                            <Paperclip
                                size={11}
                                className="text-base-content/45 shrink-0"
                                aria-label="Has bill attachment"
                            />
                        )}
                    </p>
                    {expense.originalAmount != null && expense.originalCurrency && (
                        <span
                            className="text-[11px] font-medium text-base-content/50 tabular-nums whitespace-nowrap shrink-0"
                            data-testid="expense-original-amount"
                        >
                            ({formatOriginalAmount(expense.originalAmount)} {expense.originalCurrency})
                        </span>
                    )}
                </div>
            </div>

            {/* Actions */}
            <div className="flex gap-0.5 flex-shrink-0">
                <button
                    type="button"
                    className="btn btn-ghost btn-xs btn-square h-7 w-7 min-h-0 md:h-8 md:w-8 text-base-content/40 hover:text-primary hover:bg-primary/10"
                    onClick={handleEdit}
                    aria-label="Edit expense"
                    title="Edit"
                    data-testid="edit-expense-button"
                >
                    <Edit2 className="w-3.5 h-3.5" />
                </button>
                <button
                    type="button"
                    className="btn btn-ghost btn-xs btn-square h-7 w-7 min-h-0 md:h-8 md:w-8 text-base-content/40 hover:text-error hover:bg-error/10"
                    onClick={handleDelete}
                    aria-label="Delete expense"
                    title="Delete"
                    data-testid="delete-expense-button"
                >
                    <Trash2 className="w-3.5 h-3.5" />
                </button>
            </div>
        </div>
    );
}
