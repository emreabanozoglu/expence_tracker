// ThemeToggle Component - Toggle between light and dark mode

'use client';

import React from 'react';
import { useTheme } from '@/lib/hooks/useTheme';
import { Moon, Sun } from 'lucide-react';

export default function ThemeToggle() {
    const { theme, toggleTheme, mounted } = useTheme();

    // Prevent hydration mismatch by rendering a matching placeholder until mounted
    if (!mounted) {
        return (
            <button
                type="button"
                className="btn btn-ghost btn-square h-9 w-9 min-h-9 text-base-content/60"
                aria-label="Toggle theme"
                data-testid="theme-toggle"
            >
                <Sun size={17} />
            </button>
        );
    }

    return (
        <button
            type="button"
            className="btn btn-ghost btn-square h-9 w-9 min-h-9 text-base-content/70 hover:text-base-content hover:bg-base-200"
            onClick={toggleTheme}
            aria-label={`Switch to ${theme === 'light' ? 'dark' : 'light'} mode`}
            title={`Switch to ${theme === 'light' ? 'dark' : 'light'} mode`}
            data-testid="theme-toggle"
        >
            {theme === 'light' ? (
                <Moon size={17} strokeWidth={1.9} />
            ) : (
                <Sun size={17} strokeWidth={1.9} />
            )}
        </button>
    );
}
