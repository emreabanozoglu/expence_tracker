// Reusable Card Component

import React from 'react';

export interface CardProps {
    children: React.ReactNode;
    className?: string;
    hoverable?: boolean;
    onClick?: () => void;
}

export default function Card({ children, className = '', hoverable = false, onClick }: CardProps) {
    const classes = [
        'bg-[var(--card-bg)] rounded-2xl p-3.5 md:p-5 border border-[var(--border-color)]',
        hoverable ? 'hover:border-primary/40 transition-colors duration-150' : '',
        onClick ? 'cursor-pointer active:scale-[0.99] touch-manipulation' : '',
        className,
    ]
        .filter(Boolean)
        .join(' ');

    return (
        <div className={classes} onClick={onClick}>
            {children}
        </div>
    );
}
