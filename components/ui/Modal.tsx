// Reusable Modal Component

'use client';

import React, { useEffect } from 'react';
import { X } from 'lucide-react';

export interface ModalProps {
    isOpen: boolean;
    onClose: () => void;
    title: string;
    children: React.ReactNode;
    size?: 'sm' | 'md' | 'lg';
}

export default function Modal({ isOpen, onClose, title, children, size = 'md' }: ModalProps) {
    useEffect(() => {
        if (isOpen) {
            document.body.style.overflow = 'hidden';
        } else {
            document.body.style.overflow = 'unset';
        }

        return () => {
            document.body.style.overflow = 'unset';
        };
    }, [isOpen]);

    useEffect(() => {
        const handleEscape = (e: KeyboardEvent) => {
            if (e.key === 'Escape') {
                onClose();
            }
        };

        if (isOpen) {
            document.addEventListener('keydown', handleEscape);
        }

        return () => {
            document.removeEventListener('keydown', handleEscape);
        };
    }, [isOpen, onClose]);

    // Don't render anything if not open, but ideally DaisyUI uses opacity transitions.
    // However, to keep same behavior as before (mounting/unmounting), we can return null.
    // Or we can keep it mounted and just toggle classes if we want animations.
    // The previous implementation used `if (!isOpen) return null;` AND had animations defined in CSS.
    // If we return null, we lose exit animations unless we use AnimatePresence or similar.
    // The previous CSS had: `animation: fadeIn` on overlay and `slideUp` on modal.
    // Since we are replacing CSS modules, and `isOpen` controls rendering, we might lose exit animations anyway 
    // without a transition library, but entry animations will work if we use `modal-open`.

    if (!isOpen) return null;

    // Map sizes
    const sizeClasses = {
        sm: 'max-w-sm',
        md: 'max-w-xl',
        lg: 'max-w-3xl',
    };

    return (
        <div className="modal modal-open modal-middle bg-black/55 md:backdrop-blur-xs z-[2000]" onClick={onClose}>
            <div
                className={`modal-box relative w-[calc(100%-1.5rem)] md:w-full ${sizeClasses[size]} bg-[var(--card-bg)] border border-[var(--border-color)] shadow-2xl p-3.5 md:p-5 max-h-[90dvh] md:max-h-[85dvh] rounded-2xl overflow-y-auto !overflow-x-visible`}
                onClick={(e) => e.stopPropagation()}
            >
                <button
                    className="btn btn-sm btn-circle btn-ghost absolute right-2.5 top-2.5 z-10 text-base-content/60 hover:text-base-content"
                    onClick={onClose}
                    aria-label="Close modal"
                >
                    <X size={18} />
                </button>

                <h3 className="font-bold tracking-tight text-base md:text-lg mb-2.5 md:mb-4 pr-8 text-base-content">{title}</h3>

                <div className="pt-0.5 md:pt-1">
                    {children}
                </div>
            </div>
        </div>
    );
}
