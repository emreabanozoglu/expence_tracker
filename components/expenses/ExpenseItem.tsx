// ExpenseItem Component - Single expense display

'use client';

import React from 'react';
import { Expense } from '@/lib/types';
import { formatCurrency, formatDateDynamic, formatOriginalAmount } from '@/lib/utils/formatting';
import { useSettingsContext } from '@/lib/context/SettingsContext';
import { CATEGORY_COLORS, CATEGORY_ICONS } from '@/lib/constants';
import { Edit2, Trash2, Paperclip } from 'lucide-react';
import { DEFAULT_INCOME_CATEGORIES } from '@/lib/constants/defaultCategories';

export interface ExpenseItemProps {
    expense: Expense;
    onEdit: (expense: Expense) => void;
    onDelete: (id: string) => void;
    onClick?: (expense: Expense) => void;
}

export default function ExpenseItem({ expense, onEdit, onDelete, onClick }: ExpenseItemProps) {
    const { settings } = useSettingsContext();

    // Determine type (default to expense if missing)
    const isIncome = expense.type === 'income';

    // Find category from settings or default income categories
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
            className={`
                flex gap-2.5 md:gap-4 px-2.5 py-2 md:p-4 rounded-xl md:rounded-2xl animate-[fadeIn_0.3s_ease-out] touch-manipulation
                hover:bg-[var(--hover-bg)] transition-all duration-200
                items-center border-b border-base-content/5 last:border-none
            `}
            data-testid="expense-item"
            onClick={() => onClick && onClick(expense)}
            style={{ cursor: onClick ? 'pointer' : 'default' }}
        >
            <div
                className="flex-shrink-0 w-9 h-9 md:w-12 md:h-12 rounded-xl md:rounded-2xl flex items-center justify-center text-base md:text-2xl shadow-sm bg-base-100"
                style={{ backgroundColor: categoryColor }}
            >
                <span className="drop-shadow-sm">{categoryIcon}</span>
            </div>

            <div className="flex-1 min-w-0">
                <div className="flex justify-between items-start gap-2 md:gap-3 mb-0 md:mb-0.5">
                    <div className="min-w-0">
                        <h3 className="text-sm md:text-base font-semibold md:font-bold text-base-content m-0 leading-tight truncate">{expense.category}</h3>
                        <p className="text-[11px] md:text-xs text-base-content/60 m-0 mt-0.5 font-medium flex items-center gap-1">
                            <span>{formatDateDynamic(expense.date, settings.dateFormat)}</span>
                            {expense.receiptPath && (
                                <Paperclip
                                    size={11}
                                    className="text-base-content/50 shrink-0"
                                    aria-label="Has bill attachment"
                                />
                            )}
                        </p>
                    </div>
                    <div className={`text-sm md:text-base font-bold flex flex-wrap justify-end items-baseline gap-x-1 text-right shrink-0 ${isIncome ? 'text-success' : 'text-base-content'}`}>
                        <span className="whitespace-nowrap">
                            {isIncome ? '+' : '-'}{formatCurrency(expense.amount, settings.currencySymbol)}
                        </span>
                        {expense.originalAmount != null && expense.originalCurrency && (
                            <span
                                className="text-[11px] md:text-xs font-medium text-base-content/60 whitespace-nowrap"
                                data-testid="expense-original-amount"
                            >
                                ({formatOriginalAmount(expense.originalAmount)} {expense.originalCurrency})
                            </span>
                        )}
                    </div>
                </div>

                {expense.description && (
                    <p className="text-xs md:text-sm text-base-content/70 m-0 leading-snug md:leading-relaxed truncate mt-0.5">{expense.description}</p>
                )}
            </div>

            <div className="flex gap-0.5 md:gap-1 flex-shrink-0 ml-0 md:ml-1">
                <button
                    className="btn btn-ghost btn-xs md:btn-sm btn-square h-7 w-7 min-h-0 md:h-8 md:w-8 text-base-content/50 hover:text-primary hover:bg-base-200"
                    onClick={handleEdit}
                    aria-label="Edit expense"
                    title="Edit"
                    data-testid="edit-expense-button"
                >
                    <Edit2 className="w-3.5 h-3.5 md:w-[18px] md:h-[18px]" />
                </button>
                <button
                    className="btn btn-ghost btn-xs md:btn-sm btn-square h-7 w-7 min-h-0 md:h-8 md:w-8 text-base-content/50 hover:text-error hover:bg-error/10"
                    onClick={handleDelete}
                    aria-label="Delete expense"
                    title="Delete"
                    data-testid="delete-expense-button"
                >
                    <Trash2 className="w-3.5 h-3.5 md:w-[18px] md:h-[18px]" />
                </button>
            </div>
        </div>
    );
}
