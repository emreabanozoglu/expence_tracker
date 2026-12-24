// Application constants

import { Category } from '../types';
import { DEFAULT_CATEGORIES } from './defaultCategories';

export const CATEGORIES: Category[] = Array.from(
    new Set(DEFAULT_CATEGORIES.map((c) => c.name))
);

export const CATEGORY_COLORS: Record<string, string> = DEFAULT_CATEGORIES.reduce(
    (acc, cat) => {
        if (!acc[cat.name]) {
            acc[cat.name] = cat.color;
        }
        return acc;
    },
    {} as Record<string, string>
);

export const CATEGORY_ICONS: Record<string, string> = DEFAULT_CATEGORIES.reduce(
    (acc, cat) => {
        if (!acc[cat.name]) {
            acc[cat.name] = cat.icon;
        }
        return acc;
    },
    {} as Record<string, string>
);

export const STORAGE_KEY = 'expense-tracker-data';
export const THEME_STORAGE_KEY = 'expense-tracker-theme';
export const APP_VERSION = '1.0';
