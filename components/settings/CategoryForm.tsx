// Category Form Component - Add/Edit categories

'use client';

import React, { useState } from 'react';
import { CustomCategory, TransactionType } from '@/lib/types';
import Input from '@/components/ui/Input';
import Button from '@/components/ui/Button';

const EMOJI_OPTIONS = [
    '🍔', '🛒', '☕', '🍕', '🚗', '⛽', '🚇', '✈️',
    '🏠', '⚡', '📱', '🔁', '📄', '🛍️', '👕', '💻',
    '⚕️', '🏋️', '🧴', '🎬', '🎮', '📚', '🛡️', '🎁',
    '🐾', '🏛️', '💰', '📈', '🏢', '🎉', '↩️', '📦',
];
const COLOR_OPTIONS = [
    'hsl(24, 85%, 52%)',   // Orange
    'hsl(128, 52%, 44%)',  // Leaf Green
    'hsl(28, 58%, 42%)',   // Espresso
    'hsl(204, 80%, 48%)',  // Blue
    'hsl(224, 64%, 52%)',  // Cobalt
    'hsl(190, 72%, 42%)',  // Teal
    'hsl(258, 72%, 58%)',  // Violet
    'hsl(346, 75%, 52%)',  // Rose
    'hsl(330, 72%, 54%)',  // Pink
    'hsl(156, 65%, 40%)',  // Emerald
    'hsl(42, 88%, 46%)',   // Amber
    'hsl(215, 16%, 47%)',  // Slate
];

export interface CategoryFormProps {
    category?: CustomCategory;
    onSubmit: (category: Omit<CustomCategory, 'id'>) => void;
    onCancel: () => void;
}

export default function CategoryForm({ category, onSubmit, onCancel }: CategoryFormProps) {
    const [name, setName] = useState(category?.name || '');
    const [color, setColor] = useState(category?.color || COLOR_OPTIONS[0]);
    const [icon, setIcon] = useState(category?.icon || EMOJI_OPTIONS[0]);
    const [type, setType] = useState<TransactionType>(category?.type || 'expense');
    const [error, setError] = useState('');

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();

        if (!name.trim()) {
            setError('Category name is required');
            return;
        }

        onSubmit({
            name: name.trim(),
            color,
            icon,
            isDefault: false,
            type,
        });
    };

    return (
        <form className="flex flex-col gap-3.5 md:gap-6" onSubmit={handleSubmit}>
            <div className="flex flex-col gap-1.5 md:gap-2">
                <div className="flex bg-base-200 p-1 rounded-lg gap-1 border border-base-300">
                    <button
                        type="button"
                        className={`
                            flex-1 py-1.5 md:py-2 rounded-md text-xs md:text-sm font-medium transition-all
                            ${type === 'expense'
                                ? 'bg-base-100 text-error shadow-sm font-bold'
                                : 'text-base-content/60 hover:bg-base-100/50 hover:text-base-content'
                            }
                        `}
                        onClick={() => setType('expense')}
                    >
                        Expense
                    </button>
                    <button
                        type="button"
                        className={`
                            flex-1 py-1.5 md:py-2 rounded-md text-xs md:text-sm font-medium transition-all
                            ${type === 'income'
                                ? 'bg-base-100 text-success shadow-sm font-bold'
                                : 'text-base-content/60 hover:bg-base-100/50 hover:text-base-content'
                            }
                        `}
                        onClick={() => setType('income')}
                    >
                        Income
                    </button>
                </div>
            </div>

            <div className="flex flex-col gap-1.5 md:gap-2">
                <label htmlFor="category-name" className="text-xs md:text-sm font-bold text-base-content">
                    Category Name
                </label>
                <Input
                    id="category-name"
                    type="text"
                    value={name}
                    onChange={(e) => {
                        setName(e.target.value);
                        setError('');
                    }}
                    placeholder="e.g., Pets, Gifts, Travel"
                    error={error}
                    data-testid="category-name-input"
                />
            </div>

            <div className="flex flex-col gap-1.5 md:gap-2">
                <label className="text-xs md:text-sm font-bold text-base-content">Icon</label>
                <div className="grid grid-cols-8 gap-1.5 md:gap-2">
                    {EMOJI_OPTIONS.map((emoji) => (
                        <button
                            key={emoji}
                            type="button"
                            className={`
                                aspect-square flex items-center justify-center text-lg md:text-2xl rounded-lg md:rounded-xl transition-all
                                border-2 
                                ${icon === emoji
                                    ? 'border-primary bg-primary/10 scale-105 md:scale-110 shadow-sm'
                                    : 'border-base-200 bg-base-100 hover:border-primary/50 hover:scale-105'
                                }
                            `}
                            onClick={() => setIcon(emoji)}
                        >
                            {emoji}
                        </button>
                    ))}
                </div>
            </div>

            <div className="flex flex-col gap-1.5 md:gap-2">
                <label className="text-xs md:text-sm font-bold text-base-content">Color</label>
                <div className="grid grid-cols-6 sm:grid-cols-12 gap-1.5 md:gap-2">
                    {COLOR_OPTIONS.map((colorOption) => (
                        <button
                            key={colorOption}
                            type="button"
                            className={`
                                aspect-square rounded-full cursor-pointer transition-all border-2
                                ${color === colorOption
                                    ? 'border-base-content scale-110 shadow-md ring-2 ring-base-100'
                                    : 'border-transparent hover:scale-110 hover:shadow-sm'
                                }
                            `}
                            style={{ backgroundColor: colorOption }}
                            onClick={() => setColor(colorOption)}
                            aria-label={`Select color ${colorOption}`}
                        />
                    ))}
                </div>
            </div>

            <div className="flex items-center gap-3 md:gap-4 p-2.5 md:p-4 bg-base-200/50 rounded-xl border border-base-200 mt-1 md:mt-2">
                <span className="text-xs md:text-sm font-medium text-base-content/60">Preview:</span>
                <div
                    className="flex items-center gap-2 px-2.5 py-1 md:px-3 md:py-1.5 rounded-lg text-white shadow-sm"
                    style={{ backgroundColor: color }}
                >
                    <span className="text-base md:text-lg leading-none">{icon}</span>
                    <span className="font-bold text-xs md:text-sm">{name || 'Category Name'}</span>
                </div>
            </div>

            <div className="grid grid-cols-2 gap-2 pt-3 border-t border-base-200 md:flex md:justify-end md:gap-3 md:pt-4">
                <Button type="button" variant="ghost" onClick={onCancel} className="w-full md:w-auto" data-testid="cancel-category-button">
                    Cancel
                </Button>
                <Button type="submit" variant="primary" className="w-full md:w-auto" data-testid="submit-category-button">
                    {category ? 'Update Category' : 'Add Category'}
                </Button>
            </div>
        </form>
    );
}
