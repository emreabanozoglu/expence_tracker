'use client';

import React from 'react';
import Modal from './Modal';
import Button from './Button';
import { AlertTriangle } from 'lucide-react';

export interface ConfirmDialogProps {
    isOpen: boolean;
    title: string;
    message: string;
    detail?: string;
    confirmLabel?: string;
    cancelLabel?: string;
    variant?: 'danger' | 'primary';
    isLoading?: boolean;
    onConfirm: () => void | Promise<void>;
    onCancel: () => void;
}

export default function ConfirmDialog({
    isOpen,
    title,
    message,
    detail,
    confirmLabel = 'Delete',
    cancelLabel = 'Cancel',
    variant = 'danger',
    isLoading = false,
    onConfirm,
    onCancel,
}: ConfirmDialogProps) {
    return (
        <Modal isOpen={isOpen} onClose={onCancel} title={title} size="sm">
            <div className="flex flex-col gap-3.5" data-testid="confirm-dialog">
                <div className="flex items-start gap-3">
                    {variant === 'danger' && (
                        <div className="w-9 h-9 rounded-xl bg-error/10 text-error flex items-center justify-center shrink-0 mt-0.5">
                            <AlertTriangle size={18} />
                        </div>
                    )}
                    <div className="flex-1 min-w-0">
                        <p className="text-sm text-base-content/75 m-0 leading-relaxed">
                            {message}
                        </p>
                        {detail && (
                            <div className="mt-2.5 px-3 py-2 rounded-xl bg-base-200/70 border border-[var(--border-color)] text-xs font-semibold text-base-content tabular-nums break-words">
                                {detail}
                            </div>
                        )}
                    </div>
                </div>

                <div className="grid grid-cols-2 gap-2 pt-3 border-t border-[var(--border-color)]">
                    <Button
                        type="button"
                        variant="ghost"
                        onClick={onCancel}
                        disabled={isLoading}
                        data-testid="confirm-dialog-cancel"
                        className="w-full"
                    >
                        {cancelLabel}
                    </Button>
                    <Button
                        type="button"
                        variant={variant}
                        onClick={onConfirm}
                        disabled={isLoading}
                        data-testid="confirm-dialog-confirm"
                        className="w-full"
                    >
                        {isLoading && <span className="loading loading-spinner loading-xs" />}
                        {confirmLabel}
                    </Button>
                </div>
            </div>
        </Modal>
    );
}
