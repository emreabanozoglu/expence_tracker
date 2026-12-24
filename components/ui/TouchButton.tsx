"use client";

import React, { ButtonHTMLAttributes } from 'react';

interface TouchButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
    onTap?: () => void;
    children: React.ReactNode;
}

/**
 * Native button optimized for touch devices (including iOS 120Hz Safari).
 * Relies on native `click` + `touch-action: manipulation` instead of manual
 * touchstart/touchend coordinate heuristics that silently drop taps or
 * double-fire on real iPhones.
 */
export const TouchButton: React.FC<TouchButtonProps> = ({
    onTap,
    onClick,
    children,
    className,
    disabled,
    type = 'button',
    style,
    ...props
}) => {
    const handleClick = (e: React.MouseEvent<HTMLButtonElement>) => {
        if (disabled) return;
        if (onClick) {
            onClick(e);
        } else if (onTap) {
            onTap();
        }
    };

    return (
        <button
            {...props}
            type={type}
            disabled={disabled}
            className={className}
            onClick={handleClick}
            style={{
                touchAction: 'manipulation',
                WebkitTapHighlightColor: 'transparent',
                userSelect: 'none',
                WebkitUserSelect: 'none',
                ...style,
            }}
        >
            {children}
        </button>
    );
};
