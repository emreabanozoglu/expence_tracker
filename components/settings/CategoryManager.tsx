// Category Manager Component

'use client';

import React, { useState, useMemo } from 'react';
import { CustomCategory, TransactionType } from '@/lib/types';
import { DEFAULT_INCOME_CATEGORIES } from '@/lib/constants/defaultCategories';
import Button from '@/components/ui/Button';
import { Plus, Edit2, Trash2, RotateCcw } from 'lucide-react';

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

    const handleReset = () => {
        if (confirmReset) {
            onResetCategories();
            setConfirmReset(false);
        } else {
            setConfirmReset(true);
            setTimeout(() => setConfirmReset(false), 3000);
        }
    };

    const displayedCategories = useMemo(() => {
        if (activeTab === 'expense') {
            return categories.filter(c => c.type === 'expense' || !c.type);
        } else {
            const customIncome = categories.filter(c => c.type === 'income');
            if (customIncome.length === 0) {
                return DEFAULT_INCOME_CATEGORIES;
            }
            return customIncome;
        }
    }, [categories, activeTab]);

    return (
        <div className="w-full">
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-3 md:gap-4 mb-4 md:mb-8">
                <div>
                    <h3 className="text-sm md:text-xl font-bold text-base-content mb-0.5 md:mb-1">Categories</h3>
                    <p className="text-xs md:text-sm text-base-content/60 m-0">
                        Manage your expense categories with custom colors and icons
                    </p>
                </div>
                <div className="flex gap-2 w-full md:w-auto">
                    <Button
                        variant="ghost"
                        onClick={handleReset}
                        className={`flex-1 md:flex-none ${confirmReset ? 'bg-warning text-warning-content hover:bg-warning-focus' : ''}`}
                        data-testid="reset-categories-button"
                    >
                        <RotateCcw size={16} />
                        {confirmReset ? 'Confirm?' : 'Reset'}
                    </Button>
                    <Button variant="primary" onClick={onAddCategory} className="flex-1 md:flex-none" data-testid="add-category-button">
                        <Plus size={16} />
                        Add Category
                    </Button>
                </div>
            </div>

            <div className="flex gap-1 border-b border-base-200 mb-3 md:mb-6">
                <button
                    className={`
                        px-3 md:px-4 py-1.5 md:py-2 text-xs md:text-sm font-medium border-b-2 transition-colors
                        ${activeTab === 'expense'
                            ? 'text-primary border-primary'
                            : 'text-base-content/60 border-transparent hover:text-base-content'
                        }
                    `}
                    onClick={() => setActiveTab('expense')}
                >
                    Expense
                </button>
                <button
                    className={`
                        px-3 md:px-4 py-1.5 md:py-2 text-xs md:text-sm font-medium border-b-2 transition-colors
                        ${activeTab === 'income'
                            ? 'text-primary border-primary'
                            : 'text-base-content/60 border-transparent hover:text-base-content'
                        }
                    `}
                    onClick={() => setActiveTab('income')}
                >
                    Income
                </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2 md:gap-4" data-testid="category-list">
                {displayedCategories.map((category) => (
                    <div key={category.id} className="flex items-center justify-between px-3 py-2 md:p-3.5 bg-[var(--card-bg)] border border-[var(--border-color)] rounded-2xl hover:border-primary/40 transition-colors" data-testid="category-card">
                        <div className="flex items-center gap-2.5 md:gap-3 overflow-hidden flex-1 min-w-0">
                            <div
                                className="w-8 h-8 md:w-9 md:h-9 rounded-xl flex items-center justify-center text-base md:text-lg shrink-0"
                                style={{
                                    backgroundColor: `color-mix(in srgb, ${category.color} 14%, transparent)`,
                                    border: `1px solid color-mix(in srgb, ${category.color} 22%, transparent)`,
                                }}
                            >
                                {category.icon}
                            </div>
                            <div className="flex flex-col overflow-hidden">
                                <div className="text-sm md:text-base font-bold text-base-content truncate">{category.name}</div>
                                {category.isDefault && (
                                    <span className="text-[11px] md:text-xs text-base-content/50 font-medium">Default</span>
                                )}
                            </div>
                        </div>
                        <div className="flex gap-0.5 md:gap-1 shrink-0">
                            <button
                                className="btn btn-ghost btn-xs md:btn-sm btn-square h-7 w-7 min-h-0 md:h-8 md:w-8 text-base-content/60 hover:text-primary"
                                onClick={() => onEditCategory(category)}
                                aria-label="Edit category"
                                data-testid="edit-category-button"
                            >
                                <Edit2 className="w-3.5 h-3.5 md:w-4 md:h-4" />
                            </button>
                            {!category.isDefault && (
                                <button
                                    className="btn btn-ghost btn-xs md:btn-sm btn-square h-7 w-7 min-h-0 md:h-8 md:w-8 text-base-content/60 hover:text-error hover:bg-error/10"
                                    onClick={() => onDeleteCategory(category.id)}
                                    aria-label="Delete category"
                                    data-testid="delete-category-button"
                                >
                                    <Trash2 className="w-3.5 h-3.5 md:w-4 md:h-4" />
                                </button>
                            )}
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
}
