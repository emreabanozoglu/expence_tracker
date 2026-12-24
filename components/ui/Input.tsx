// Reusable Input Component

import React from 'react';

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
    label?: string;
    error?: string;
    fullWidth?: boolean;
}

export default function Input({
    label,
    error,
    fullWidth = false,
    className = '',
    id,
    ...props
}: InputProps) {
    const inputId = id || `input-${Math.random().toString(36).substr(2, 9)}`;

    return (
        <div className={`flex flex-col gap-0.5 md:gap-1 ${fullWidth ? 'w-full' : ''}`}>
            {label && (
                <label htmlFor={inputId} className="text-xs md:text-sm font-semibold text-base-content mb-0.5 md:mb-1">
                    {label}
                </label>
            )}
            <input
                id={inputId}
                className={`
                    input input-bordered h-9 md:h-11 min-h-9 px-2.5 md:px-3 text-base md:text-sm w-full transition-all
                    ${error ? 'input-error' : ''} 
                    ${className}
                `}
                {...props}
            />
            {error && <span className="text-error text-xs md:text-sm mt-0.5">{error}</span>}
        </div>
    );
}
