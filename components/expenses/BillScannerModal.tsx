'use client';

import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { Upload, Camera, Sparkles, AlertTriangle, RotateCcw, FileText, Clipboard } from 'lucide-react';
import { format } from 'date-fns';
import toast from 'react-hot-toast';
import Modal from '../ui/Modal';
import Button from '../ui/Button';
import ExpenseForm from './ExpenseForm';
import { useSettingsContext } from '@/lib/context/SettingsContext';
import { useAuth } from '@/lib/context/AuthContext';
import { DEFAULT_INCOME_CATEGORIES } from '@/lib/constants/defaultCategories';
import { prepareBillFile } from '@/lib/utils/imageCompression';
import { uploadReceiptFile } from '@/lib/utils/receiptStorage';
import { Category, ExpenseFormData, TransactionType } from '@/lib/types';
import { formatCurrency, formatOriginalAmount } from '@/lib/utils/formatting';

const AUTOSAVE_STORAGE_KEY = 'bibudget_scan_autosave';

interface ScannedBillData {
    type: TransactionType;
    amount: number;
    originalAmount: number | null;
    originalCurrency: string | null;
    exchangeRate: number | null;
    conversionFailed: boolean;
    category: string;
    description: string;
    date: string;
    detectedCurrency: string;
    notes: string;
}

export interface BillScannerModalProps {
    isOpen: boolean;
    onClose: () => void;
    onSubmit: (data: ExpenseFormData) => Promise<void>;
}

export default function BillScannerModal({ isOpen, onClose, onSubmit }: BillScannerModalProps) {
    const { settings } = useSettingsContext();
    const { user } = useAuth();
    const [step, setStep] = useState<'upload' | 'analyzing' | 'review'>('upload');
    const [autoSave, setAutoSave] = useState(false);
    const [previewUrl, setPreviewUrl] = useState<string | null>(null);
    const [previewFileName, setPreviewFileName] = useState<string>('');
    const [scannedData, setScannedData] = useState<ScannedBillData | null>(null);
    const [scanId, setScanId] = useState(0);
    const [error, setError] = useState<string | null>(null);
    const [isDragging, setIsDragging] = useState(false);

    const fileInputRef = useRef<HTMLInputElement>(null);
    const cameraInputRef = useRef<HTMLInputElement>(null);
    const previewUrlRef = useRef<string | null>(null);
    const preparedFileRef = useRef<File | null>(null);

    const expenseCategories = useMemo(
        () =>
            Array.from(
                new Set(
                    settings.categories
                        .filter((c) => c.type === 'expense' || !c.type)
                        .map((c) => c.name)
                )
            ),
        [settings.categories]
    );

    const incomeCategories = useMemo(() => {
        const customIncome = settings.categories.filter((c) => c.type === 'income');
        return Array.from(
            new Set([...DEFAULT_INCOME_CATEGORIES, ...customIncome].map((c) => c.name))
        );
    }, [settings.categories]);

    // Load auto-save preference from localStorage
    useEffect(() => {
        try {
            setAutoSave(localStorage.getItem(AUTOSAVE_STORAGE_KEY) === 'true');
        } catch {
            // Ignore storage access errors
        }
    }, []);

    const revokePreview = useCallback(() => {
        if (previewUrlRef.current) {
            URL.revokeObjectURL(previewUrlRef.current);
            previewUrlRef.current = null;
        }
        setPreviewUrl(null);
        setPreviewFileName('');
    }, []);

    const resetState = useCallback(() => {
        revokePreview();
        preparedFileRef.current = null;
        setStep('upload');
        setScannedData(null);
        setError(null);
        setIsDragging(false);
        if (fileInputRef.current) fileInputRef.current.value = '';
        if (cameraInputRef.current) cameraInputRef.current.value = '';
    }, [revokePreview]);

    const handleClose = useCallback(() => {
        resetState();
        onClose();
    }, [resetState, onClose]);

    // Clean up when modal closes externally or unmounts
    useEffect(() => {
        if (!isOpen) {
            resetState();
        }
    }, [isOpen, resetState]);

    useEffect(() => {
        return () => {
            if (previewUrlRef.current) {
                URL.revokeObjectURL(previewUrlRef.current);
                previewUrlRef.current = null;
            }
        };
    }, []);

    const handleToggleAutoSave = (checked: boolean) => {
        setAutoSave(checked);
        try {
            localStorage.setItem(AUTOSAVE_STORAGE_KEY, String(checked));
        } catch {
            // Ignore storage errors
        }
    };

    const uploadPreparedReceipt = useCallback(async (): Promise<string | null> => {
        if (!user || !preparedFileRef.current) return null;
        try {
            return await uploadReceiptFile(user.id, preparedFileRef.current);
        } catch (err) {
            console.error('Failed to upload receipt image:', err);
            toast.error('Saved without receipt image — upload failed');
            return null;
        }
    }, [user]);

    const handleFileSelected = useCallback(
        async (file: File) => {
            revokePreview();
            preparedFileRef.current = null;
            setError(null);
            setStep('analyzing');
            setPreviewFileName(file.name || 'bill-screenshot');

            const isPdf =
                file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
            if (!isPdf && (file.type.startsWith('image/') || /\.(jpe?g|png|webp|heic|heif)$/i.test(file.name))) {
                const url = URL.createObjectURL(file);
                previewUrlRef.current = url;
                setPreviewUrl(url);
            }

            try {
                const preparedFile = await prepareBillFile(file);
                preparedFileRef.current = preparedFile;

                const body = new FormData();
                body.append('file', preparedFile);
                body.append('expenseCategories', JSON.stringify(expenseCategories));
                body.append('incomeCategories', JSON.stringify(incomeCategories));
                body.append('currency', settings.currency || 'USD');
                body.append('today', format(new Date(), 'yyyy-MM-dd'));

                const response = await fetch('/api/analyze-bill', {
                    method: 'POST',
                    body,
                });

                const json = await response.json().catch(() => ({}));
                if (!response.ok || !json?.data) {
                    throw new Error(json?.error || 'Failed to analyze bill. Please try again.');
                }

                const extracted = json.data as ScannedBillData;

                if (autoSave && !extracted.conversionFailed) {
                    const receiptPath = await uploadPreparedReceipt();
                    const expensePayload: ExpenseFormData = {
                        type: extracted.type,
                        amount: String(extracted.amount),
                        category: extracted.category as Category,
                        description: extracted.description,
                        date: new Date(extracted.date).toISOString(),
                        originalAmount: extracted.originalAmount ?? null,
                        originalCurrency: extracted.originalCurrency ?? null,
                        receiptPath,
                        isRecurring: false,
                        frequency: 'monthly',
                    };

                    await onSubmit(expensePayload);
                    const formattedAmount = formatCurrency(extracted.amount, settings.currencySymbol);
                    const origPart =
                        extracted.originalAmount != null && extracted.originalCurrency
                            ? ` (${formatOriginalAmount(extracted.originalAmount)} ${extracted.originalCurrency})`
                            : '';
                    const label = extracted.description ? ` — ${extracted.description}` : '';
                    toast.success(`Added ${formattedAmount}${origPart} (${extracted.category})${label}`);
                    handleClose();
                    return;
                }

                setScannedData(extracted);
                setScanId((prev) => prev + 1);
                setStep('review');
            } catch (err) {
                const message =
                    err instanceof Error ? err.message : 'Failed to analyze bill. Please try again.';
                setError(message);
                setStep('upload');
            }
        },
        [
            revokePreview,
            expenseCategories,
            incomeCategories,
            settings.currency,
            settings.currencySymbol,
            autoSave,
            uploadPreparedReceipt,
            onSubmit,
            handleClose,
        ]
    );

    // Listen for pasted screenshots (Cmd+V / Ctrl+V) while in upload step
    useEffect(() => {
        if (!isOpen || step !== 'upload') return;

        const onPaste = (event: ClipboardEvent) => {
            const items = event.clipboardData?.items;
            if (!items) return;

            for (const item of Array.from(items)) {
                if (item.type.startsWith('image/') || item.type === 'application/pdf') {
                    const file = item.getAsFile();
                    if (file) {
                        event.preventDefault();
                        handleFileSelected(file);
                        return;
                    }
                }
            }
        };

        window.addEventListener('paste', onPaste);
        return () => window.removeEventListener('paste', onPaste);
    }, [isOpen, step, handleFileSelected]);

    const handleDrop = (event: React.DragEvent<HTMLDivElement>) => {
        event.preventDefault();
        setIsDragging(false);
        const file = event.dataTransfer.files?.[0];
        if (file) {
            handleFileSelected(file);
        }
    };

    const handleInputChange = (event: React.ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        if (file) {
            handleFileSelected(file);
        }
    };

    const handleReviewSubmit = async (formData: ExpenseFormData) => {
        const receiptPath = await uploadPreparedReceipt();
        await onSubmit({
            ...formData,
            receiptPath,
        });
        toast.success('Transaction added from bill');
        handleClose();
    };

    const title =
        step === 'analyzing'
            ? 'Analyzing Bill...'
            : step === 'review'
              ? 'Review Scanned Bill'
              : 'Scan Bill or Receipt';

    return (
        <Modal isOpen={isOpen} onClose={handleClose} title={title} size="md">
            {step === 'upload' && (
                <div className="flex flex-col gap-5">
                    {error && (
                        <div className="alert alert-error text-sm py-3" role="alert">
                            <AlertTriangle size={18} className="shrink-0" />
                            <span>{error}</span>
                        </div>
                    )}

                    {/* Drag & drop / Click to upload */}
                    <div
                        className={`flex flex-col items-center justify-center gap-3 p-8 rounded-2xl border-2 border-dashed cursor-pointer transition-all text-center ${
                            isDragging
                                ? 'border-primary bg-primary/10 scale-[1.01]'
                                : 'border-base-300 bg-base-200/40 hover:border-primary/60 hover:bg-base-200/70'
                        }`}
                        onClick={() => fileInputRef.current?.click()}
                        onDragOver={(e) => {
                            e.preventDefault();
                            setIsDragging(true);
                        }}
                        onDragLeave={() => setIsDragging(false)}
                        onDrop={handleDrop}
                        role="button"
                        tabIndex={0}
                        onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault();
                                fileInputRef.current?.click();
                            }
                        }}
                        data-testid="bill-dropzone"
                    >
                        <div className="w-14 h-14 rounded-2xl bg-primary/10 text-primary flex items-center justify-center">
                            <Upload size={26} />
                        </div>
                        <div>
                            <p className="font-semibold text-base-content m-0">
                                Drop a bill screenshot or click to upload
                            </p>
                            <p className="text-sm text-base-content/60 mt-1 mb-0">
                                Supports PNG, JPEG, WebP, HEIC, or PDF
                            </p>
                        </div>
                        <div className="inline-flex items-center gap-1.5 text-xs text-base-content/60 bg-base-100 border border-base-300 px-3 py-1.5 rounded-full mt-1">
                            <Clipboard size={12} />
                            Tip: Press Cmd+V / Ctrl+V to paste a screenshot
                        </div>
                    </div>

                    <input
                        ref={fileInputRef}
                        type="file"
                        accept="image/*,application/pdf"
                        className="hidden"
                        onChange={handleInputChange}
                        data-testid="bill-file-input"
                    />

                    <input
                        ref={cameraInputRef}
                        type="file"
                        accept="image/*"
                        capture="environment"
                        className="hidden"
                        onChange={handleInputChange}
                        data-testid="bill-camera-input"
                    />

                    {/* Mobile / Camera capture button */}
                    <Button
                        type="button"
                        variant="secondary"
                        onClick={() => cameraInputRef.current?.click()}
                        className="w-full"
                        data-testid="bill-camera-button"
                    >
                        <Camera size={18} />
                        Take Photo
                    </Button>

                    {/* Auto-save toggle */}
                    <div className="flex items-center justify-between gap-4 p-4 rounded-xl bg-base-200/40 border border-base-200">
                        <div>
                            <p className="text-sm font-semibold text-base-content m-0">
                                Auto-save without review
                            </p>
                            <p className="text-xs text-base-content/60 mt-0.5 mb-0">
                                Saves directly after scanning (pauses for review only if currency conversion fails).
                            </p>
                        </div>
                        <input
                            type="checkbox"
                            className="toggle toggle-primary toggle-sm shrink-0"
                            checked={autoSave}
                            onChange={(e) => handleToggleAutoSave(e.target.checked)}
                            aria-label="Auto-save without review"
                            data-testid="bill-autosave-toggle"
                        />
                    </div>
                </div>
            )}

            {step === 'analyzing' && (
                <div className="flex flex-col items-center justify-center gap-5 py-8 text-center">
                    {previewUrl ? (
                        <div className="relative w-32 h-32 rounded-xl overflow-hidden border border-base-300 shadow-sm">
                            <img
                                src={previewUrl}
                                alt="Selected bill preview"
                                className="w-full h-full object-cover opacity-80"
                            />
                            <div className="absolute inset-0 bg-primary/10 flex items-center justify-center">
                                <span className="loading loading-spinner loading-lg text-primary"></span>
                            </div>
                        </div>
                    ) : (
                        <div className="w-20 h-20 rounded-2xl bg-primary/10 text-primary flex items-center justify-center">
                            <span className="loading loading-spinner loading-lg"></span>
                        </div>
                    )}

                    <div className="flex flex-col items-center gap-1">
                        <p className="font-semibold text-base-content flex items-center gap-2 m-0">
                            <Sparkles size={16} className="text-primary" />
                            Reading bill with Gemini Flash...
                        </p>
                        <p className="text-sm text-base-content/60 m-0">
                            Extracting amount, date, merchant, and category
                        </p>
                    </div>
                </div>
            )}

            {step === 'review' && scannedData && (
                <div className="flex flex-col gap-4">
                    <div className="flex items-center justify-between gap-3 p-3 rounded-xl bg-base-200/50 border border-base-200">
                        <div className="flex items-center gap-3 min-w-0">
                            {previewUrl ? (
                                <img
                                    src={previewUrl}
                                    alt="Scanned bill thumbnail"
                                    className="w-12 h-12 rounded-lg object-cover border border-base-300 shrink-0"
                                />
                            ) : (
                                <div className="w-12 h-12 rounded-lg bg-base-100 border border-base-300 flex items-center justify-center shrink-0 text-base-content/60">
                                    <FileText size={20} />
                                </div>
                            )}
                            <div className="min-w-0">
                                <p className="text-sm font-medium text-base-content truncate m-0">
                                    {previewFileName}
                                </p>
                                <p className="text-xs text-base-content/60 m-0">
                                    Pre-filled by Gemini Flash — edit if needed
                                </p>
                            </div>
                        </div>
                        <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={resetState}
                            className="shrink-0"
                        >
                            <RotateCcw size={14} />
                            Scan another
                        </Button>
                    </div>

                    {scannedData.originalAmount != null &&
                        scannedData.originalCurrency &&
                        !scannedData.conversionFailed && (
                            <div className="alert alert-info text-sm py-2.5" role="status">
                                <span>
                                    Converted{' '}
                                    <strong>
                                        {formatOriginalAmount(scannedData.originalAmount)} {scannedData.originalCurrency}
                                    </strong>{' '}
                                    →{' '}
                                    <strong>
                                        {formatCurrency(scannedData.amount, settings.currencySymbol)}
                                    </strong>
                                    {scannedData.exchangeRate != null
                                        ? ` (rate: ${scannedData.exchangeRate.toFixed(4)})`
                                        : ''}
                                </span>
                            </div>
                        )}

                    {scannedData.notes && (
                        <div className="alert alert-warning text-sm py-2.5" role="status">
                            <AlertTriangle size={16} className="shrink-0" />
                            <span>{scannedData.notes}</span>
                        </div>
                    )}

                    <ExpenseForm
                        key={scanId}
                        initialValues={{
                            type: scannedData.type,
                            amount: String(scannedData.amount),
                            category: scannedData.category as Category,
                            description: scannedData.description,
                            date: scannedData.date,
                            originalAmount: scannedData.originalAmount,
                            originalCurrency: scannedData.originalCurrency,
                        }}
                        onSubmit={handleReviewSubmit}
                        onCancel={handleClose}
                    />
                </div>
            )}
        </Modal>
    );
}
