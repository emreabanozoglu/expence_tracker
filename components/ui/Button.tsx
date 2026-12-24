// Reusable Button Component

import React from 'react';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
    variant?: 'primary' | 'secondary' | 'danger' | 'ghost';
    size?: 'sm' | 'md' | 'lg';
    fullWidth?: boolean;
    children: React.ReactNode;
}

export default function Button({
    variant = 'primary',
    size = 'md',
    fullWidth = false,
    children,
    className = '',
    ...props
}: ButtonProps) {
    const baseClasses = 'btn';

    // Map internal variants to DaisyUI classes
    const variantClasses = {
        primary: 'btn-primary text-primary-content border-primary shadow-none',
        secondary: 'bg-base-200 hover:bg-base-300 text-base-content border border-[var(--border-color)] shadow-none font-medium',
        danger: 'btn-error text-error-content border-error shadow-none',
        ghost: 'btn-ghost shadow-none',
    };

    // Map internal sizes to DaisyUI classes
    const sizeClasses = {
        sm: 'btn-sm',
        md: 'btn-sm h-9 md:h-auto md:btn-md',
        lg: 'btn-lg',
    };

    const classes = [
        baseClasses,
        variantClasses[variant],
        sizeClasses[size],
        fullWidth ? 'w-full' : '',
        className,
    ]
        .filter(Boolean)
        .join(' ');

    return (
        <button className={classes} {...props}>
            {children}
        </button>
    );
}
