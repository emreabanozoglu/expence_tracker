'use client';

import React, { useState, useEffect } from 'react';
import { Expense } from '@/lib/types';
import Modal from '@/components/ui/Modal';
import Button from '@/components/ui/Button';
import { formatCurrency, formatDateDynamic, formatOriginalAmount } from '@/lib/utils/formatting';
import { useSettingsContext } from '@/lib/context/SettingsContext';
import { CATEGORY_ICONS, CATEGORY_COLORS } from '@/lib/constants';
import { DEFAULT_INCOME_CATEGORIES } from '@/lib/constants/defaultCategories';
import { getReceiptSignedUrl, isPdfReceiptPath } from '@/lib/utils/receiptStorage';
import { ExternalLink, FileText, X, ZoomIn, Edit2, Trash2 } from 'lucide-react';

interface TransactionDetailsModalProps {
    isOpen: boolean;
    onClose: () => void;
    expense: Expense | null;
    onEdit?: (expense: Expense) => void;
    onDelete?: (expense: Expense) => void;
}

export default function TransactionDetailsModal({
    isOpen,
    onClose,
    expense,
    onEdit,
    onDelete,
}: TransactionDetailsModalProps) {
    const { settings } = useSettingsContext();
    const [receiptUrl, setReceiptUrl] = useState<string | null>(null);
    const [isLoadingReceipt, setIsLoadingReceipt] = useState(false);
    const [receiptError, setReceiptError] = useState(false);
    const [isZoomed, setIsZoomed] = useState(false);

    useEffect(() => {
        setIsZoomed(false);

        if (!isOpen || !expense?.receiptPath) {
            setReceiptUrl(null);
            setIsLoadingReceipt(false);
            setReceiptError(false);
            return;
        }

        let cancelled = false;
        setIsLoadingReceipt(true);
        setReceiptError(false);

        getReceiptSignedUrl(expense.receiptPath)
            .then((url) => {
                if (cancelled) return;
                if (url) {
                    setReceiptUrl(url);
                } else {
                    setReceiptUrl(null);
                    setReceiptError(true);
                }
            })
            .catch(() => {
                if (cancelled) return;
                setReceiptUrl(null);
                setReceiptError(true);
            })
            .finally(() => {
                if (!cancelled) {
                    setIsLoadingReceipt(false);
                }
            });

        return () => {
            cancelled = true;
        };
    }, [isOpen, expense?.id, expense?.receiptPath]);

    if (!expense) return null;

    const isIncome = expense.type === 'income';
    const isPdf = expense.receiptPath ? isPdfReceiptPath(expense.receiptPath) : false;

    const categoryObj =
        settings.categories.find(c => c.name === expense.category) ||
        DEFAULT_INCOME_CATEGORIES.find(c => c.name === expense.category);

    const categoryColor = categoryObj?.color || CATEGORY_COLORS[expense.category as keyof typeof CATEGORY_COLORS] || CATEGORY_COLORS.Other;
    const categoryIcon = categoryObj?.icon || CATEGORY_ICONS[expense.category as keyof typeof CATEGORY_ICONS] || CATEGORY_ICONS.Other;

    return (
        <>
            <Modal
                isOpen={isOpen}
                onClose={onClose}
                title="Transaction Details"
                size="sm"
            >
                <div className="flex flex-col gap-3.5 md:gap-4 pb-1">
                    {/* Header Section */}
                    <div className="flex flex-col items-center text-center pt-1 pb-2">
                        <div
                            className="w-12 h-12 md:w-14 md:h-14 rounded-2xl flex items-center justify-center text-2xl md:text-3xl mb-2.5"
                            style={{
                                backgroundColor: `color-mix(in srgb, ${categoryColor} 15%, transparent)`,
                                border: `1px solid color-mix(in srgb, ${categoryColor} 24%, transparent)`,
                            }}
                        >
                            <span>{categoryIcon}</span>
                        </div>

                        <h2 className={`text-2xl md:text-3xl font-extrabold tracking-tight tabular-nums m-0 ${isIncome ? 'text-success' : 'text-base-content'}`}>
                            {isIncome ? '+' : '-'}{formatCurrency(expense.amount, settings.currencySymbol)}
                        </h2>

                        {expense.originalAmount != null && expense.originalCurrency && (
                            <p className="text-xs md:text-sm font-medium text-base-content/55 tabular-nums mt-0.5 mb-0">
                                ({formatOriginalAmount(expense.originalAmount)} {expense.originalCurrency})
                            </p>
                        )}

                        <span className="text-sm font-medium text-base-content/75 mt-1">
                            {expense.category}
                        </span>
                    </div>

                    {/* Hairline-bordered Details List */}
                    <div className="bg-base-200/40 border border-[var(--border-color)] rounded-xl divide-y divide-[var(--border-color)] text-sm">
                        <div className="flex justify-between items-center px-3 py-2.5">
                            <span className="text-base-content/60 text-xs md:text-sm">Date</span>
                            <span className="font-medium text-base-content tabular-nums text-xs md:text-sm">
                                {formatDateDynamic(expense.date, settings.dateFormat)}
                            </span>
                        </div>

                        {expense.originalAmount != null && expense.originalCurrency && (
                            <div className="flex justify-between items-center px-3 py-2.5">
                                <span className="text-base-content/60 text-xs md:text-sm">Original amount</span>
                                <span className="font-medium text-base-content tabular-nums text-xs md:text-sm">
                                    {formatOriginalAmount(expense.originalAmount)} {expense.originalCurrency}
                                </span>
                            </div>
                        )}

                        <div className="flex justify-between items-center px-3 py-2.5">
                            <span className="text-base-content/60 text-xs md:text-sm">Type</span>
                            <span className={`font-semibold capitalize text-xs md:text-sm ${isIncome ? 'text-success' : 'text-base-content'}`}>
                                {expense.type}
                            </span>
                        </div>

                        {expense.description && (
                            <div className="flex flex-col gap-1 px-3 py-2.5">
                                <span className="text-base-content/60 text-xs">Note</span>
                                <span className="text-xs md:text-sm text-base-content leading-relaxed">
                                    {expense.description}
                                </span>
                            </div>
                        )}
                    </div>

                    {/* Bill / Receipt */}
                    {expense.receiptPath && (
                        <div className="flex flex-col gap-1.5">
                            <div className="flex items-center justify-between px-0.5">
                                <span className="text-xs font-medium text-base-content/60">Bill / Receipt</span>
                                {receiptUrl && (
                                    <a
                                        href={receiptUrl}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                                    >
                                        Open full size
                                        <ExternalLink size={12} />
                                    </a>
                                )}
                            </div>

                            {isLoadingReceipt && (
                                <div className="h-32 md:h-40 rounded-xl bg-base-200/60 border border-[var(--border-color)] flex items-center justify-center">
                                    <span className="loading loading-spinner loading-md text-primary" />
                                </div>
                            )}

                            {!isLoadingReceipt && receiptError && (
                                <div className="rounded-xl bg-base-200/50 border border-[var(--border-color)] p-3 text-center text-xs text-base-content/60">
                                    Could not load bill image.
                                </div>
                            )}

                            {!isLoadingReceipt && !receiptError && receiptUrl && isPdf && (
                                <a
                                    href={receiptUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="flex items-center gap-3 p-3 rounded-xl bg-base-200/50 border border-[var(--border-color)] hover:border-primary/40 hover:bg-base-200 transition-colors"
                                >
                                    <FileText size={20} className="text-primary shrink-0" />
                                    <div className="min-w-0 flex-1">
                                        <p className="text-xs md:text-sm font-medium text-base-content m-0">PDF Receipt</p>
                                        <p className="text-[11px] text-base-content/60 m-0">Tap to open in a new tab</p>
                                    </div>
                                    <ExternalLink size={14} className="text-base-content/50 shrink-0" />
                                </a>
                            )}

                            {!isLoadingReceipt && !receiptError && receiptUrl && !isPdf && (
                                <button
                                    type="button"
                                    className="group relative w-full p-0 bg-transparent border-none rounded-xl overflow-hidden cursor-zoom-in focus:outline-none focus:ring-2 focus:ring-primary"
                                    onClick={() => setIsZoomed(true)}
                                    aria-label="Zoom bill image"
                                >
                                    <img
                                        src={receiptUrl}
                                        alt="Transaction bill receipt"
                                        className="w-full max-h-56 md:max-h-72 object-contain rounded-xl bg-base-200/60 border border-[var(--border-color)]"
                                        data-testid="transaction-receipt-image"
                                    />
                                    <span className="absolute bottom-2 right-2 inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-black/65 text-white text-xs opacity-85 group-hover:opacity-100 transition-opacity">
                                        <ZoomIn size={12} />
                                        Zoom
                                    </span>
                                </button>
                            )}
                        </div>
                    )}

                    {/* Actionable Footer */}
                    {(onEdit || onDelete) && (
                        <div className="grid grid-cols-2 gap-2 pt-3 border-t border-[var(--border-color)]">
                            {onEdit ? (
                                <Button
                                    type="button"
                                    variant="secondary"
                                    onClick={() => onEdit(expense)}
                                    className="w-full"
                                    data-testid="details-edit-button"
                                >
                                    <Edit2 size={15} />
                                    Edit
                                </Button>
                            ) : <div />}
                            {onDelete && (
                                <Button
                                    type="button"
                                    variant="ghost"
                                    onClick={() => onDelete(expense)}
                                    className="w-full text-error hover:bg-error/10 border border-[var(--border-color)] hover:border-error/25"
                                    data-testid="details-delete-button"
                                >
                                    <Trash2 size={15} />
                                    Delete
                                </Button>
                            )}
                        </div>
                    )}
                </div>
            </Modal>

            {isZoomed && receiptUrl && !isPdf && (
                <div
                    className="fixed inset-0 z-[3000] bg-black/85 flex items-center justify-center p-4"
                    onClick={() => setIsZoomed(false)}
                    role="dialog"
                    aria-modal="true"
                    aria-label="Full size bill image"
                >
                    <button
                        type="button"
                        className="btn btn-circle btn-sm bg-base-100/90 border-none text-base-content absolute top-4 right-4 hover:bg-base-100"
                        onClick={() => setIsZoomed(false)}
                        aria-label="Close full size image"
                    >
                        <X size={18} />
                    </button>
                    <img
                        src={receiptUrl}
                        alt="Full size transaction bill receipt"
                        className="max-w-full max-h-[90vh] object-contain rounded-lg shadow-2xl"
                        onClick={(e) => e.stopPropagation()}
                    />
                </div>
            )}
        </>
    );
}
