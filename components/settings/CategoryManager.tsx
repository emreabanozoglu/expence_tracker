// Category Manager Component

'use client';

import React, { useState, useMemo } from 'react';
import { CustomCategory, TransactionType } from '@/lib/types';
import { DEFAULT_INCOME_CATEGORIES } from '@/lib/constants/defaultCategories';
import Button from '@/components/ui/Button';
import { Plus, Edit2, Trash2, RotateCcw, Search, X } from 'lucide-react';

export interface CategoryManagerProps {
    categories: CustomCategory[];
    onAddCategory: () => void;
    onEditCategory: (category: CustomCategory) => void;
    onDeleteCategory: (id: string) => void;
    onResetCategories: () => void;
}

export default function CategoryManager({
    categories,
    onAddCategory,
    onEditCategory,
    onDeleteCategory,
    onResetCategories,
}: CategoryManagerProps) {
    const [confirmReset, setConfirmReset] = useState(false);
    const [activeTab, setActiveTab] = useState<TransactionType>('expense');
    const [searchQuery, setSearchQuery] = useState('');

    const handleReset = () => {
        if (confirmReset) {
            onResetCategories();
            setConfirmReset(false);
        } else {
            setConfirmReset(true);
            setTimeout(() => setConfirmReset(false), 3000);
        }
    };

    const expenseCategories = useMemo(
        () => categories.filter(c => c.type === 'expense' || !c.type),
        [categories]
    );

    const incomeCategories = useMemo(() => {
        const customIncome = categories.filter(c => c.type === 'income');
        return customIncome.length === 0 ? DEFAULT_INCOME_CATEGORIES : customIncome;
    }, [categories]);

    const displayedCategories = useMemo(() => {
        const base = activeTab === 'expense' ? expenseCategories : incomeCategories;
        const q = searchQuery.trim().toLowerCase();
        if (!q) return base;
        return base.filter((c) => c.name.toLowerCase().includes(q));
    }, [activeTab, expenseCategories, incomeCategories, searchQuery]);

    return (
        <div className="w-full">
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-3 md:gap-4 mb-4 md:mb-6">
                <div>
                    <h3 className="text-sm md:text-lg font-bold text-base-content mb-0.5">Categories</h3>
                    <p className="text-xs md:text-sm text-base-content/60 m-0">
                        {expenseCategories.length} expense and {incomeCategories.length} income categories
                    </p>
                </div>
                <div className="flex gap-2 w-full md:w-auto">
                    <Button
                        variant="ghost"
                        onClick={handleReset}
                        className={`flex-1 md:flex-none border border-[var(--border-color)] ${confirmReset ? 'bg-warning text-warning-content border-warning' : ''}`}
                        data-testid="reset-categories-button"
                    >
                        <RotateCcw size={15} />
                        {confirmReset ? 'Confirm?' : 'Reset'}
                    </Button>
                    <Button variant="primary" onClick={onAddCategory} className="flex-1 md:flex-none" data-testid="add-category-button">
                        <Plus size={15} />
                        Add Category
                    </Button>
                </div>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 mb-4">
                <div className="flex gap-1 border-b border-[var(--border-color)] sm:border-b-0">
                    <button
                        type="button"
                        className={`
                            px-3 py-1.5 text-xs md:text-sm font-medium border-b-2 transition-colors cursor-pointer touch-manipulation
                            ${activeTab === 'expense'
                                ? 'text-primary border-primary font-semibold'
                                : 'text-base-content/60 border-transparent hover:text-base-content'
                            }
                        `}
                        onClick={() => setActiveTab('expense')}
                        data-testid="category-tab-expense"
                    >
                        Expense <span className="text-[11px] opacity-70 tabular-nums">({expenseCategories.length})</span>
                    </button>
                    <button
                        type="button"
                        className={`
                            px-3 py-1.5 text-xs md:text-sm font-medium border-b-2 transition-colors cursor-pointer touch-manipulation
                            ${activeTab === 'income'
                                ? 'text-primary border-primary font-semibold'
                                : 'text-base-content/60 border-transparent hover:text-base-content'
                            }
                        `}
                        onClick={() => setActiveTab('income')}
                        data-testid="category-tab-income"
                    >
                        Income <span className="text-[11px] opacity-70 tabular-nums">({incomeCategories.length})</span>
                    </button>
                </div>

                <div className="relative w-full sm:w-56">
                    <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-base-content/45 pointer-events-none" />
                    <input
                        type="search"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Filter categories..."
                        aria-label="Filter categories"
                        className="w-full h-9 pl-8 pr-8 rounded-xl bg-[var(--card-bg)] border border-[var(--border-color)] text-base sm:text-xs text-base-content placeholder:text-base-content/45 focus:outline-none focus:border-primary"
                        data-testid="category-search-input"
                    />
                    {searchQuery && (
                        <button
                            type="button"
                            onPointerDown={(e) => {
                                e.preventDefault();
                                setSearchQuery('');
                            }}
                            aria-label="Clear category search"
                            className="absolute right-2 top-1/2 -translate-y-1/2 p-1 rounded-md text-base-content/50 hover:text-base-content"
                        >
                            <X size={13} />
                        </button>
                    )}
                </div>
            </div>

            {displayedCategories.length === 0 ? (
                <div className="text-center py-8 px-4 rounded-2xl bg-[var(--card-bg)] border border-[var(--border-color)] text-sm text-base-content/60">
                    No categories match &ldquo;{searchQuery}&rdquo;
                </div>
            ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 md:gap-3" data-testid="category-list">
                    {displayedCategories.map((category) => (
                        <div key={category.id} className="flex items-center justify-between px-3 py-2.5 md:p-3 bg-[var(--card-bg)] border border-[var(--border-color)] rounded-2xl hover:border-primary/40 transition-colors" data-testid="category-card">
                            <div className="flex items-center gap-2.5 overflow-hidden flex-1 min-w-0">
                                <div
                                    className="w-8 h-8 md:w-9 md:h-9 rounded-xl flex items-center justify-center text-base md:text-lg shrink-0"
                                    style={{
                                        backgroundColor: `color-mix(in srgb, ${category.color} 14%, transparent)`,
                                        border: `1px solid color-mix(in srgb, ${category.color} 22%, transparent)`,
                                    }}
                                    aria-hidden="true"
                                >
                                    {category.icon}
                                </div>
                                <div className="flex flex-col overflow-hidden min-w-0">
                                    <div className="text-sm font-semibold text-base-content truncate">{category.name}</div>
                                    {category.isDefault && (
                                        <span className="text-[11px] text-base-content/50 font-medium">Built-in</span>
                                    )}
                                </div>
                            </div>
                            <div className="flex gap-0.5 shrink-0">
                                <button
                                    type="button"
                                    className="btn btn-ghost btn-xs btn-square h-8 w-8 min-h-0 text-base-content/55 hover:text-primary hover:bg-primary/10"
                                    onClick={() => onEditCategory(category)}
                                    aria-label={`Edit ${category.name}`}
                                    data-testid="edit-category-button"
                                >
                                    <Edit2 className="w-3.5 h-3.5" />
                                </button>
                                {!category.isDefault && (
                                    <button
                                        type="button"
                                        className="btn btn-ghost btn-xs btn-square h-8 w-8 min-h-0 text-base-content/55 hover:text-error hover:bg-error/10"
                                        onClick={() => onDeleteCategory(category.id)}
                                        aria-label={`Delete ${category.name}`}
                                        data-testid="delete-category-button"
                                    >
                                        <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                )}
                            </div>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
}
