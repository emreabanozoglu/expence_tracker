import React, { useState, useEffect } from 'react';
import { Expense } from '@/lib/types';
import Modal from '@/components/ui/Modal';
import { formatCurrency, formatDateDynamic, formatOriginalAmount } from '@/lib/utils/formatting';
import { useSettingsContext } from '@/lib/context/SettingsContext';
import { CATEGORY_ICONS, CATEGORY_COLORS } from '@/lib/constants';
import { DEFAULT_INCOME_CATEGORIES } from '@/lib/constants/defaultCategories';
import { getReceiptSignedUrl, isPdfReceiptPath } from '@/lib/utils/receiptStorage';
import { ExternalLink, FileText, X, ZoomIn } from 'lucide-react';

interface TransactionDetailsModalProps {
    isOpen: boolean;
    onClose: () => void;
    expense: Expense | null;
}

export default function TransactionDetailsModal({ isOpen, onClose, expense }: TransactionDetailsModalProps) {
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

    // Find category styling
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
                <div className="pb-2 md:pb-4">
                    {/* Header Section with Icon and Amount */}
                    <div className="flex flex-col items-center mb-3.5 pb-3.5 md:mb-6 md:pb-6 border-b border-base-content/10">
                        <div
                            className="w-12 h-12 md:w-16 md:h-16 rounded-xl md:rounded-2xl flex items-center justify-center text-2xl md:text-3xl shadow-lg mb-2 md:mb-4 text-white"
                            style={{ backgroundColor: categoryColor }}
                        >
                            <span className="drop-shadow-md">{categoryIcon}</span>
                        </div>

                        <h2 className={`text-2xl md:text-3xl font-bold mb-0.5 md:mb-1 ${isIncome ? 'text-success' : 'text-base-content'}`}>
                            {isIncome ? '+' : '-'}{formatCurrency(expense.amount, settings.currencySymbol)}
                        </h2>

                        {expense.originalAmount != null && expense.originalCurrency && (
                            <p className="text-xs md:text-sm font-medium text-base-content/60 mb-1 md:mb-2">
                                ({formatOriginalAmount(expense.originalAmount)} {expense.originalCurrency})
                            </p>
                        )}

                        <span className="text-sm md:text-lg font-medium text-base-content/80">
                            {expense.category}
                        </span>
                    </div>

                    {/* Details Grid */}
                    <div className="flex flex-col gap-2.5 md:gap-5">
                        {/* Date */}
                        <div className="flex justify-between items-center">
                            <span className="text-base-content/60 text-xs md:text-[15px]">Date</span>
                            <span className="text-sm md:text-base font-medium text-base-content">
                                {formatDateDynamic(expense.date, settings.dateFormat)}
                            </span>
                        </div>

                        {/* Original Amount */}
                        {expense.originalAmount != null && expense.originalCurrency && (
                            <div className="flex justify-between items-center">
                                <span className="text-base-content/60 text-xs md:text-[15px]">Original Amount</span>
                                <span className="text-sm md:text-base font-medium text-base-content">
                                    {formatOriginalAmount(expense.originalAmount)} {expense.originalCurrency}
                                </span>
                            </div>
                        )}

                        {/* Type */}
                        <div className="flex justify-between items-center">
                            <span className="text-base-content/60 text-xs md:text-[15px]">Type</span>
                            <span className={`text-sm md:text-base font-medium capitalize ${isIncome ? 'text-success' : 'text-base-content'}`}>
                                {expense.type}
                            </span>
                        </div>

                        {/* Description */}
                        {expense.description && (
                            <div className="flex flex-col gap-1.5 md:gap-2">
                                <span className="text-base-content/60 text-xs md:text-[15px]">Description</span>
                                <div className="bg-base-200 p-2.5 md:p-3 rounded-xl text-xs md:text-[15px] text-base-content leading-relaxed">
                                    {expense.description}
                                </div>
                            </div>
                        )}

                        {/* Bill / Receipt */}
                        {expense.receiptPath && (
                            <div className="flex flex-col gap-1.5 md:gap-2">
                                <div className="flex items-center justify-between">
                                    <span className="text-base-content/60 text-xs md:text-[15px]">Bill / Receipt</span>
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
                                    <div className="h-32 md:h-40 rounded-xl bg-base-200/70 border border-base-300 flex items-center justify-center">
                                        <span className="loading loading-spinner loading-md text-primary"></span>
                                    </div>
                                )}

                                {!isLoadingReceipt && receiptError && (
                                    <div className="rounded-xl bg-base-200/60 border border-base-300 p-3 md:p-4 text-center text-xs md:text-sm text-base-content/60">
                                        Could not load bill image.
                                    </div>
                                )}

                                {!isLoadingReceipt && !receiptError && receiptUrl && isPdf && (
                                    <a
                                        href={receiptUrl}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="flex items-center gap-3 p-3 md:p-4 rounded-xl bg-base-200/60 border border-base-300 hover:border-primary/50 hover:bg-base-200 transition-colors"
                                    >
                                        <FileText size={22} className="text-primary shrink-0" />
                                        <div className="min-w-0 flex-1">
                                            <p className="text-xs md:text-sm font-medium text-base-content m-0">PDF Receipt</p>
                                            <p className="text-[11px] md:text-xs text-base-content/60 m-0">Tap to open in a new tab</p>
                                        </div>
                                        <ExternalLink size={15} className="text-base-content/50 shrink-0" />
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
                                            className="w-full max-h-56 md:max-h-72 object-contain rounded-xl bg-base-200/60 border border-base-300"
                                            data-testid="transaction-receipt-image"
                                        />
                                        <span className="absolute bottom-2 right-2 inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-black/60 text-white text-xs opacity-80 group-hover:opacity-100 transition-opacity">
                                            <ZoomIn size={12} />
                                            Zoom
                                        </span>
                                    </button>
                                )}
                            </div>
                        )}
                    </div>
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
