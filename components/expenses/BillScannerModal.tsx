'use client';

import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import {
    Upload,
    Camera,
    Sparkles,
    AlertTriangle,
    RotateCcw,
    FileText,
    Clipboard,
    CheckCircle2,
    CreditCard,
    Receipt,
    ArrowLeft,
    ArrowRight,
} from 'lucide-react';
import { format } from 'date-fns';
import toast from 'react-hot-toast';
import Modal from '../ui/Modal';
import Button from '../ui/Button';
import ExpenseForm from './ExpenseForm';
import { useSettingsContext } from '@/lib/context/SettingsContext';
import { useAuth } from '@/lib/context/AuthContext';
import { CATEGORY_COLORS, CATEGORY_ICONS } from '@/lib/constants';
import { DEFAULT_INCOME_CATEGORIES } from '@/lib/constants/defaultCategories';
import { prepareBillFile } from '@/lib/utils/imageCompression';
import { uploadReceiptFile } from '@/lib/utils/receiptStorage';
import { Category, Expense, ExpenseFormData, TransactionType } from '@/lib/types';
import { formatCurrency, formatDateDynamic, formatOriginalAmount } from '@/lib/utils/formatting';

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

interface StatementTxRow {
    id: string;
    date: string;
    originalDate: string;
    description: string;
    amount: number;
    originalAmount: number | null;
    originalCurrency: string | null;
    exchangeRate: number | null;
    conversionFailed: boolean;
    category: string;
    type: TransactionType;
    installment: string;
    isRefund: boolean;
    selected: boolean;
    isPossibleDuplicate: boolean;
}

interface ScannedStatementMeta {
    cardName: string;
    statementCurrency: string;
    statementDate: string;
    statementTotal: number;
    extractedOriginalTotal: number;
    extractedConvertedTotal: number;
}

export interface BillScannerModalProps {
    isOpen: boolean;
    onClose: () => void;
    onSubmit: (data: ExpenseFormData) => Promise<void>;
    onSubmitBulk?: (items: ExpenseFormData[]) => Promise<void>;
    existingExpenses?: Expense[];
}

function daysBetween(dateA: string, dateB: string): number {
    const a = new Date(dateA.slice(0, 10)).getTime();
    const b = new Date(dateB.slice(0, 10)).getTime();
    if (Number.isNaN(a) || Number.isNaN(b)) return 999;
    return Math.abs(a - b) / (1000 * 60 * 60 * 24);
}

function hasWordOverlap(a: string, b: string): boolean {
    const wordsA = a
        .toLowerCase()
        .split(/[^a-z0-9çğıöşü]+/)
        .filter((w) => w.length >= 3);
    const wordsB = b
        .toLowerCase()
        .split(/[^a-z0-9çğıöşü]+/)
        .filter((w) => w.length >= 3);
    if (wordsA.length === 0 || wordsB.length === 0) return false;
    const setB = new Set(wordsB);
    return wordsA.some((w) => setB.has(w));
}

function checkPossibleDuplicate(
    tx: {
        date: string;
        description: string;
        amount: number;
        originalAmount: number | null;
        originalCurrency: string | null;
    },
    existingExpenses: Expense[]
): boolean {
    return existingExpenses.some((existing) => {
        if (daysBetween(existing.date, tx.date) > 1) return false;

        const sameOriginal =
            tx.originalAmount != null &&
            tx.originalCurrency &&
            existing.originalAmount != null &&
            existing.originalCurrency &&
            existing.originalCurrency.toUpperCase() === tx.originalCurrency.toUpperCase() &&
            Math.abs(existing.originalAmount - tx.originalAmount) < 0.02;

        const sameAmount = Math.abs(existing.amount - tx.amount) < 0.05;

        if (!sameOriginal && !sameAmount) return false;
        return hasWordOverlap(existing.description || '', tx.description || '');
    });
}

export default function BillScannerModal({
    isOpen,
    onClose,
    onSubmit,
    onSubmitBulk,
    existingExpenses = [],
}: BillScannerModalProps) {
    const { settings } = useSettingsContext();
    const { user } = useAuth();
    const [mode, setMode] = useState<'single' | 'statement'>('single');
    const [step, setStep] = useState<'upload' | 'analyzing' | 'review' | 'summary'>('upload');
    const [autoSave, setAutoSave] = useState(false);
    const [previewUrl, setPreviewUrl] = useState<string | null>(null);
    const [previewFileName, setPreviewFileName] = useState<string>('');
    const [scannedData, setScannedData] = useState<ScannedBillData | null>(null);
    const [statementMeta, setStatementMeta] = useState<ScannedStatementMeta | null>(null);
    const [statementRows, setStatementRows] = useState<StatementTxRow[]>([]);
    const [useStatementDateForInstallments, setUseStatementDateForInstallments] = useState(true);
    const [attachStatementFile, setAttachStatementFile] = useState(true);
    const [isImporting, setIsImporting] = useState(false);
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
        setStatementMeta(null);
        setStatementRows([]);
        setUseStatementDateForInstallments(true);
        setAttachStatementFile(true);
        setIsImporting(false);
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
            setMode('single');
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

    const handleSingleFileSelected = useCallback(
        async (file: File) => {
            revokePreview();
            preparedFileRef.current = null;
            setError(null);
            setStep('analyzing');
            setPreviewFileName(file.name || 'bill-screenshot');

            const isPdf =
                file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
            if (
                !isPdf &&
                (file.type.startsWith('image/') ||
                    /\.(jpe?g|png|webp|heic|heif)$/i.test(file.name))
            ) {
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

    const handleStatementFilesSelected = useCallback(
        async (files: File[]) => {
            if (files.length === 0) return;

            revokePreview();
            preparedFileRef.current = null;
            setError(null);
            setStep('analyzing');
            setPreviewFileName(
                files.length === 1
                    ? files[0].name || 'statement'
                    : `${files.length} statement pages`
            );

            const first = files[0];
            const isPdf =
                first.type === 'application/pdf' || first.name.toLowerCase().endsWith('.pdf');
            if (
                !isPdf &&
                (first.type.startsWith('image/') ||
                    /\.(jpe?g|png|webp|heic|heif)$/i.test(first.name))
            ) {
                const url = URL.createObjectURL(first);
                previewUrlRef.current = url;
                setPreviewUrl(url);
            }

            try {
                const preparedFiles: File[] = [];
                for (const file of files.slice(0, 6)) {
                    const prepared = await prepareBillFile(file, {
                        maxDimension: 2600,
                        quality: 0.88,
                    });
                    preparedFiles.push(prepared);
                }
                preparedFileRef.current = preparedFiles[0];

                const body = new FormData();
                for (const pf of preparedFiles) {
                    body.append('files', pf);
                }
                body.append('expenseCategories', JSON.stringify(expenseCategories));
                body.append('incomeCategories', JSON.stringify(incomeCategories));
                body.append('currency', settings.currency || 'USD');
                body.append('today', format(new Date(), 'yyyy-MM-dd'));

                const response = await fetch('/api/analyze-statement', {
                    method: 'POST',
                    body,
                });

                const json = await response.json().catch(() => ({}));
                if (!response.ok || !json?.data) {
                    throw new Error(
                        json?.error || 'Failed to analyze statement. Please try again.'
                    );
                }

                const data = json.data as ScannedStatementMeta & {
                    transactions: Array<{
                        id: string;
                        date: string;
                        description: string;
                        amount: number;
                        originalAmount: number | null;
                        originalCurrency: string | null;
                        exchangeRate: number | null;
                        conversionFailed: boolean;
                        category: string;
                        type: TransactionType;
                        installment: string;
                        isRefund: boolean;
                    }>;
                };

                const meta: ScannedStatementMeta = {
                    cardName: data.cardName || '',
                    statementCurrency: data.statementCurrency,
                    statementDate: data.statementDate,
                    statementTotal: data.statementTotal,
                    extractedOriginalTotal: data.extractedOriginalTotal,
                    extractedConvertedTotal: data.extractedConvertedTotal,
                };

                const rows: StatementTxRow[] = data.transactions.map((tx) => {
                    const effectiveDate =
                        tx.installment && data.statementDate ? data.statementDate : tx.date;
                    const isDup = checkPossibleDuplicate(
                        {
                            date: effectiveDate,
                            description: tx.description,
                            amount: tx.amount,
                            originalAmount: tx.originalAmount,
                            originalCurrency: tx.originalCurrency,
                        },
                        existingExpenses
                    );
                    return {
                        id: tx.id,
                        date: effectiveDate,
                        originalDate: tx.date,
                        description: tx.description,
                        amount: tx.amount,
                        originalAmount: tx.originalAmount,
                        originalCurrency: tx.originalCurrency,
                        exchangeRate: tx.exchangeRate,
                        conversionFailed: tx.conversionFailed,
                        category: tx.category,
                        type: tx.type,
                        installment: tx.installment,
                        isRefund: tx.isRefund,
                        selected: !isDup,
                        isPossibleDuplicate: isDup,
                    };
                });

                setStatementMeta(meta);
                setStatementRows(rows);
                setUseStatementDateForInstallments(true);
                setStep('review');
            } catch (err) {
                const message =
                    err instanceof Error
                        ? err.message
                        : 'Failed to analyze statement. Please try again.';
                setError(message);
                setStep('upload');
            }
        },
        [
            revokePreview,
            expenseCategories,
            incomeCategories,
            settings.currency,
            existingExpenses,
        ]
    );

    const handleFilesDispatch = useCallback(
        (files: File[]) => {
            if (files.length === 0) return;
            if (mode === 'statement') {
                void handleStatementFilesSelected(files);
            } else {
                void handleSingleFileSelected(files[0]);
            }
        },
        [mode, handleStatementFilesSelected, handleSingleFileSelected]
    );

    // Listen for pasted screenshots (Cmd+V / Ctrl+V) while in upload step
    useEffect(() => {
        if (!isOpen || step !== 'upload') return;

        const onPaste = (event: ClipboardEvent) => {
            const items = event.clipboardData?.items;
            if (!items) return;

            const pastedFiles: File[] = [];
            for (const item of Array.from(items)) {
                if (item.type.startsWith('image/') || item.type === 'application/pdf') {
                    const file = item.getAsFile();
                    if (file) pastedFiles.push(file);
                }
            }
            if (pastedFiles.length > 0) {
                event.preventDefault();
                handleFilesDispatch(pastedFiles);
            }
        };

        window.addEventListener('paste', onPaste);
        return () => window.removeEventListener('paste', onPaste);
    }, [isOpen, step, handleFilesDispatch]);

    const handleDrop = (event: React.DragEvent<HTMLDivElement>) => {
        event.preventDefault();
        setIsDragging(false);
        const files = Array.from(event.dataTransfer.files || []);
        if (files.length > 0) {
            handleFilesDispatch(files);
        }
    };

    const handleInputChange = (event: React.ChangeEvent<HTMLInputElement>) => {
        const files = Array.from(event.target.files || []);
        if (files.length > 0) {
            handleFilesDispatch(files);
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

    const handleToggleInstallmentDates = (useStmtDate: boolean) => {
        setUseStatementDateForInstallments(useStmtDate);
        if (!statementMeta) return;
        setStatementRows((prev) =>
            prev.map((row) =>
                row.installment
                    ? {
                          ...row,
                          date: useStmtDate ? statementMeta.statementDate : row.originalDate,
                      }
                    : row
            )
        );
    };

    const updateStatementRow = (id: string, patch: Partial<StatementTxRow>) => {
        setStatementRows((prev) => prev.map((row) => (row.id === id ? { ...row, ...patch } : row)));
    };

    const selectedRows = useMemo(
        () => statementRows.filter((row) => row.selected && Number.isFinite(row.amount) && row.amount > 0),
        [statementRows]
    );
    const allSelected =
        statementRows.length > 0 && statementRows.every((row) => row.selected);
    const selectedConvertedTotal = useMemo(
        () =>
            selectedRows
                .filter((row) => row.type === 'expense')
                .reduce((sum, row) => sum + row.amount, 0),
        [selectedRows]
    );
    const hasInstallmentDateDiff = useMemo(
        () =>
            Boolean(
                statementMeta &&
                    statementRows.some(
                        (row) => row.installment && row.originalDate !== statementMeta.statementDate
                    )
            ),
        [statementMeta, statementRows]
    );
    const statementMatchesTotal = useMemo(() => {
        if (!statementMeta || statementMeta.statementTotal <= 0) return null;
        return Math.abs(statementMeta.extractedOriginalTotal - statementMeta.statementTotal) <= 0.05;
    }, [statementMeta]);

    const selectedSkippedCount = statementRows.length - selectedRows.length;
    const selectedInstallmentCount = useMemo(
        () => selectedRows.filter((row) => Boolean(row.installment)).length,
        [selectedRows]
    );
    const selectedIncomeTotal = useMemo(
        () =>
            selectedRows
                .filter((row) => row.type === 'income')
                .reduce((sum, row) => sum + row.amount, 0),
        [selectedRows]
    );
    const selectedOriginalTotalsByCurrency = useMemo(() => {
        const totals = new Map<string, number>();
        for (const row of selectedRows) {
            if (row.type === 'expense' && row.originalAmount != null && row.originalCurrency) {
                const curr = row.originalCurrency.toUpperCase();
                totals.set(curr, Math.round(((totals.get(curr) || 0) + row.originalAmount) * 100) / 100);
            }
        }
        return Array.from(totals.entries());
    }, [selectedRows]);
    const selectedDateSpan = useMemo(() => {
        if (selectedRows.length === 0) return null;
        const dates = selectedRows.map((row) => row.date).filter(Boolean).sort();
        if (dates.length === 0) return null;
        return { min: dates[0], max: dates[dates.length - 1] };
    }, [selectedRows]);
    const categorySummary = useMemo(() => {
        const groups = new Map<
            string,
            {
                category: string;
                count: number;
                total: number;
                originalMap: Map<string, number>;
            }
        >();

        for (const row of selectedRows) {
            const key = row.category;
            let entry = groups.get(key);
            if (!entry) {
                entry = {
                    category: key,
                    count: 0,
                    total: 0,
                    originalMap: new Map<string, number>(),
                };
                groups.set(key, entry);
            }
            entry.count += 1;
            entry.total = Math.round((entry.total + row.amount) * 100) / 100;
            if (row.originalAmount != null && row.originalCurrency) {
                const curr = row.originalCurrency.toUpperCase();
                entry.originalMap.set(
                    curr,
                    Math.round(((entry.originalMap.get(curr) || 0) + row.originalAmount) * 100) / 100
                );
            }
        }

        const grandTotal = Array.from(groups.values()).reduce((sum, g) => sum + g.total, 0);

        return Array.from(groups.values())
            .sort((a, b) => b.total - a.total)
            .map((entry) => {
                const catObj =
                    settings.categories.find((c) => c.name === entry.category) ||
                    DEFAULT_INCOME_CATEGORIES.find((c) => c.name === entry.category);
                const color =
                    catObj?.color ||
                    CATEGORY_COLORS[entry.category as keyof typeof CATEGORY_COLORS] ||
                    CATEGORY_COLORS.Other;
                const icon =
                    catObj?.icon ||
                    CATEGORY_ICONS[entry.category as keyof typeof CATEGORY_ICONS] ||
                    CATEGORY_ICONS.Other;
                return {
                    category: entry.category,
                    count: entry.count,
                    total: entry.total,
                    originalTotals: Array.from(entry.originalMap.entries()),
                    color,
                    icon,
                    percentage: grandTotal > 0 ? (entry.total / grandTotal) * 100 : 0,
                };
            });
    }, [selectedRows, settings.categories]);

    const handleImportStatement = async () => {
        if (selectedRows.length === 0 || isImporting) return;
        setIsImporting(true);
        try {
            const receiptPath = attachStatementFile ? await uploadPreparedReceipt() : null;
            const payload: ExpenseFormData[] = selectedRows.map((row) => ({
                type: row.type,
                amount: String(Math.round(row.amount * 100) / 100),
                category: row.category as Category,
                description: row.description.trim().slice(0, 200),
                date: new Date(row.date).toISOString(),
                originalAmount: row.originalAmount,
                originalCurrency: row.originalCurrency,
                receiptPath,
                isRecurring: false,
                frequency: 'monthly',
            }));

            if (onSubmitBulk) {
                await onSubmitBulk(payload);
            } else {
                for (const item of payload) {
                    await onSubmit(item);
                }
            }

            toast.success(
                `Imported ${payload.length} transaction${payload.length === 1 ? '' : 's'}`
            );
            handleClose();
        } catch (err) {
            console.error('Failed to import statement transactions:', err);
            toast.error('Failed to import transactions. Please try again.');
        } finally {
            setIsImporting(false);
        }
    };

    const title =
        step === 'analyzing'
            ? mode === 'statement'
                ? 'Analyzing Statement...'
                : 'Analyzing Bill...'
            : step === 'summary'
              ? 'Import Summary'
              : step === 'review'
                ? mode === 'statement'
                    ? 'Review Statement Transactions'
                    : 'Review Scanned Bill'
                : mode === 'statement'
                  ? 'Import Card Statement'
                  : 'Scan Bill or Receipt';

    return (
        <Modal
            isOpen={isOpen}
            onClose={handleClose}
            title={title}
            size={mode === 'statement' && (step === 'review' || step === 'summary') ? 'lg' : 'md'}
        >
            {step === 'upload' && (
                <div className="flex flex-col gap-3 md:gap-5">
                    {/* Mode Switcher */}
                    <div className="flex p-1 bg-base-200 rounded-xl gap-1 border border-base-300">
                        <button
                            type="button"
                            className={`flex-1 flex items-center justify-center gap-1.5 md:gap-2 py-1.5 md:py-2 rounded-lg text-xs md:text-sm font-medium transition-all ${
                                mode === 'single'
                                    ? 'bg-base-100 text-primary shadow-sm font-semibold'
                                    : 'text-base-content/60 hover:text-base-content'
                            }`}
                            onClick={() => {
                                setMode('single');
                                setError(null);
                            }}
                            data-testid="scan-mode-single"
                        >
                            <Receipt size={15} />
                            Single Bill
                        </button>
                        <button
                            type="button"
                            className={`flex-1 flex items-center justify-center gap-1.5 md:gap-2 py-1.5 md:py-2 rounded-lg text-xs md:text-sm font-medium transition-all ${
                                mode === 'statement'
                                    ? 'bg-base-100 text-primary shadow-sm font-semibold'
                                    : 'text-base-content/60 hover:text-base-content'
                            }`}
                            onClick={() => {
                                setMode('statement');
                                setError(null);
                            }}
                            data-testid="scan-mode-statement"
                        >
                            <CreditCard size={15} />
                            Card Statement
                        </button>
                    </div>

                    {error && (
                        <div className="alert alert-error text-xs md:text-sm py-2 md:py-3" role="alert">
                            <AlertTriangle size={16} className="shrink-0" />
                            <span>{error}</span>
                        </div>
                    )}

                    {/* Drag & drop / Click to upload */}
                    <div
                        className={`flex flex-col items-center justify-center gap-2 md:gap-3 p-5 md:p-8 rounded-xl md:rounded-2xl border-2 border-dashed cursor-pointer transition-all text-center ${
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
                        <div className="w-11 h-11 md:w-14 md:h-14 rounded-xl md:rounded-2xl bg-primary/10 text-primary flex items-center justify-center">
                            <Upload className="w-5 h-5 md:w-[26px] md:h-[26px]" />
                        </div>
                        <div>
                            <p className="text-sm md:text-base font-semibold text-base-content m-0">
                                {mode === 'statement'
                                    ? 'Drop credit card statement PDF or screenshots'
                                    : 'Drop a bill screenshot or click to upload'}
                            </p>
                            <p className="text-xs md:text-sm text-base-content/60 mt-1 mb-0">
                                {mode === 'statement'
                                    ? 'Up to 6 pages (PDF, PNG, JPEG, WebP) — extracts all purchases & skips payments'
                                    : 'Supports PNG, JPEG, WebP, HEIC, or PDF'}
                            </p>
                        </div>
                        <div className="hidden sm:inline-flex items-center gap-1.5 text-xs text-base-content/60 bg-base-100 border border-base-300 px-3 py-1.5 rounded-full mt-1">
                            <Clipboard size={12} />
                            Tip: Press Cmd+V / Ctrl+V to paste a screenshot
                        </div>
                    </div>

                    <input
                        ref={fileInputRef}
                        type="file"
                        accept="image/*,application/pdf"
                        multiple={mode === 'statement'}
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

                    {mode === 'single' && (
                        <>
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

                            <div className="flex items-center justify-between gap-3 md:gap-4 p-3 md:p-4 rounded-xl bg-base-200/40 border border-base-200">
                                <div>
                                    <p className="text-xs md:text-sm font-semibold text-base-content m-0">
                                        Auto-save without review
                                    </p>
                                    <p className="text-[11px] md:text-xs text-base-content/60 mt-0.5 mb-0">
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
                        </>
                    )}
                </div>
            )}

            {step === 'analyzing' && (
                <div className="flex flex-col items-center justify-center gap-3 md:gap-5 py-5 md:py-8 text-center">
                    {previewUrl ? (
                        <div className="relative w-24 h-24 md:w-32 md:h-32 rounded-xl overflow-hidden border border-base-300 shadow-sm">
                            <img
                                src={previewUrl}
                                alt="Selected preview"
                                className="w-full h-full object-cover opacity-80"
                            />
                            <div className="absolute inset-0 bg-primary/10 flex items-center justify-center">
                                <span className="loading loading-spinner loading-lg text-primary"></span>
                            </div>
                        </div>
                    ) : (
                        <div className="w-16 h-16 md:w-20 md:h-20 rounded-2xl bg-primary/10 text-primary flex items-center justify-center">
                            <span className="loading loading-spinner loading-lg"></span>
                        </div>
                    )}

                    <div className="flex flex-col items-center gap-1">
                        <p className="text-sm md:text-base font-semibold text-base-content flex items-center gap-2 m-0">
                            <Sparkles size={15} className="text-primary" />
                            {mode === 'statement'
                                ? 'Reading statement transactions with Gemini Flash...'
                                : 'Reading bill with Gemini Flash...'}
                        </p>
                        <p className="text-xs md:text-sm text-base-content/60 m-0">
                            {mode === 'statement'
                                ? 'Extracting purchases, skipping payments & converting currencies'
                                : 'Extracting amount, date, merchant, and category'}
                        </p>
                    </div>
                </div>
            )}

            {step === 'review' && mode === 'single' && scannedData && (
                <div className="flex flex-col gap-2.5 md:gap-4">
                    <div className="flex items-center justify-between gap-2 md:gap-3 p-2.5 md:p-3 rounded-xl bg-base-200/50 border border-base-200">
                        <div className="flex items-center gap-2.5 md:gap-3 min-w-0">
                            {previewUrl ? (
                                <img
                                    src={previewUrl}
                                    alt="Scanned bill thumbnail"
                                    className="w-10 h-10 md:w-12 md:h-12 rounded-lg object-cover border border-base-300 shrink-0"
                                />
                            ) : (
                                <div className="w-10 h-10 md:w-12 md:h-12 rounded-lg bg-base-100 border border-base-300 flex items-center justify-center shrink-0 text-base-content/60">
                                    <FileText size={18} />
                                </div>
                            )}
                            <div className="min-w-0">
                                <p className="text-xs md:text-sm font-medium text-base-content truncate m-0">
                                    {previewFileName}
                                </p>
                                <p className="text-[11px] md:text-xs text-base-content/60 m-0">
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
                            <div className="alert alert-info text-xs md:text-sm py-2" role="status">
                                <span>
                                    Converted{' '}
                                    <strong>
                                        {formatOriginalAmount(scannedData.originalAmount)}{' '}
                                        {scannedData.originalCurrency}
                                    </strong>{' '}
                                    →{' '}
                                    <strong>
                                        {formatCurrency(
                                            scannedData.amount,
                                            settings.currencySymbol
                                        )}
                                    </strong>
                                    {scannedData.exchangeRate != null
                                        ? ` (rate: ${scannedData.exchangeRate.toFixed(4)})`
                                        : ''}
                                </span>
                            </div>
                        )}

                    {scannedData.notes && (
                        <div className="alert alert-warning text-xs md:text-sm py-2" role="status">
                            <AlertTriangle size={15} className="shrink-0" />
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

            {step === 'review' && mode === 'statement' && statementMeta && (
                <div className="flex flex-col gap-2.5 md:gap-4">
                    {/* Header / Summary */}
                    <div className="flex items-center justify-between gap-2 md:gap-3 p-2.5 md:p-3 rounded-xl bg-base-200/50 border border-base-200">
                        <div className="flex items-center gap-2.5 md:gap-3 min-w-0">
                            {previewUrl ? (
                                <img
                                    src={previewUrl}
                                    alt="Statement thumbnail"
                                    className="w-10 h-10 md:w-12 md:h-12 rounded-lg object-cover border border-base-300 shrink-0"
                                />
                            ) : (
                                <div className="w-10 h-10 md:w-12 md:h-12 rounded-lg bg-base-100 border border-base-300 flex items-center justify-center shrink-0 text-base-content/60">
                                    <FileText size={18} />
                                </div>
                            )}
                            <div className="min-w-0">
                                <p className="text-xs md:text-sm font-semibold text-base-content truncate m-0">
                                    {statementMeta.cardName || previewFileName}
                                </p>
                                <p className="text-[11px] md:text-xs text-base-content/60 m-0">
                                    Found {statementRows.length} spending transactions (
                                    {formatOriginalAmount(statementMeta.extractedOriginalTotal)}{' '}
                                    {statementMeta.statementCurrency})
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

                    {/* Checksum banner */}
                    {statementMatchesTotal === true && (
                        <div
                            className="alert alert-success text-xs md:text-sm py-2"
                            role="status"
                            data-testid="statement-checksum-match"
                        >
                            <CheckCircle2 size={15} className="shrink-0" />
                            <span>
                                Matches statement total:{' '}
                                <strong>
                                    {formatOriginalAmount(statementMeta.statementTotal)}{' '}
                                    {statementMeta.statementCurrency}
                                </strong>
                            </span>
                        </div>
                    )}
                    {statementMatchesTotal === false && (
                        <div
                            className="alert alert-warning text-xs md:text-sm py-2"
                            role="status"
                            data-testid="statement-checksum-mismatch"
                        >
                            <AlertTriangle size={15} className="shrink-0" />
                            <span>
                                Extracted{' '}
                                <strong>
                                    {formatOriginalAmount(statementMeta.extractedOriginalTotal)}{' '}
                                    {statementMeta.statementCurrency}
                                </strong>{' '}
                                vs statement total{' '}
                                <strong>
                                    {formatOriginalAmount(statementMeta.statementTotal)}{' '}
                                    {statementMeta.statementCurrency}
                                </strong>{' '}
                                — please review rows below.
                            </span>
                        </div>
                    )}

                    {/* Controls row */}
                    <div className="flex flex-wrap items-center justify-between gap-3 px-1">
                        <label className="flex items-center gap-2 cursor-pointer text-sm font-medium text-base-content">
                            <input
                                type="checkbox"
                                className="checkbox checkbox-primary checkbox-sm"
                                checked={allSelected}
                                onChange={(e) => {
                                    const checked = e.target.checked;
                                    setStatementRows((prev) =>
                                        prev.map((row) => ({ ...row, selected: checked }))
                                    );
                                }}
                            />
                            <span>
                                {selectedRows.length} of {statementRows.length} selected
                            </span>
                        </label>
                        <span className="text-sm font-bold text-base-content">
                            Total: {formatCurrency(selectedConvertedTotal, settings.currencySymbol)}
                        </span>
                    </div>

                    {/* Smart toggles */}
                    <div className="flex flex-col gap-2">
                        {hasInstallmentDateDiff && (
                            <label className="flex items-center justify-between gap-3 px-3 py-2 rounded-lg bg-base-200/40 border border-base-200 cursor-pointer">
                                <span className="text-xs text-base-content/80">
                                    Use statement date (<strong>{statementMeta.statementDate}</strong>) for
                                    installment rows
                                </span>
                                <input
                                    type="checkbox"
                                    className="toggle toggle-primary toggle-xs shrink-0"
                                    checked={useStatementDateForInstallments}
                                    onChange={(e) => handleToggleInstallmentDates(e.target.checked)}
                                />
                            </label>
                        )}
                        <label className="flex items-center justify-between gap-3 px-3 py-2 rounded-lg bg-base-200/40 border border-base-200 cursor-pointer">
                            <span className="text-xs text-base-content/80">
                                Attach statement image to imported transactions
                            </span>
                            <input
                                type="checkbox"
                                className="toggle toggle-primary toggle-xs shrink-0"
                                checked={attachStatementFile}
                                onChange={(e) => setAttachStatementFile(e.target.checked)}
                            />
                        </label>
                    </div>

                    {/* Scrollable Editable List */}
                    <div
                        className="flex flex-col gap-1.5 md:gap-2 max-h-[44dvh] overflow-y-auto pr-1"
                        data-testid="statement-rows-list"
                    >
                        {statementRows.map((row) => {
                            const cats =
                                row.type === 'income' ? incomeCategories : expenseCategories;
                            return (
                                <div
                                    key={row.id}
                                    className={`flex flex-col gap-1.5 md:gap-2 p-2 md:p-3 rounded-xl border transition-colors ${
                                        row.selected
                                            ? 'bg-base-100 border-base-300'
                                            : 'bg-base-200/30 border-base-200 opacity-60'
                                    }`}
                                    data-testid="statement-tx-row"
                                >
                                    <div className="flex items-center gap-2">
                                        <input
                                            type="checkbox"
                                            className="checkbox checkbox-primary checkbox-sm shrink-0"
                                            checked={row.selected}
                                            onChange={(e) =>
                                                updateStatementRow(row.id, {
                                                    selected: e.target.checked,
                                                })
                                            }
                                        />
                                        <input
                                            type="text"
                                            className="input input-bordered input-xs flex-1 min-w-0 font-medium"
                                            value={row.description}
                                            onChange={(e) =>
                                                updateStatementRow(row.id, {
                                                    description: e.target.value,
                                                })
                                            }
                                            maxLength={200}
                                        />
                                        <div className="flex items-center gap-1 shrink-0">
                                            <input
                                                type="number"
                                                step="0.01"
                                                min="0"
                                                className={`input input-bordered input-xs w-20 md:w-24 text-right font-semibold ${
                                                    row.conversionFailed ? 'input-warning' : ''
                                                }`}
                                                value={row.amount}
                                                onChange={(e) =>
                                                    updateStatementRow(row.id, {
                                                        amount: parseFloat(e.target.value) || 0,
                                                    })
                                                }
                                            />
                                        </div>
                                    </div>

                                    <div className="flex flex-wrap items-center gap-2 pl-7">
                                        <input
                                            type="date"
                                            className="input input-bordered input-xs"
                                            value={row.date}
                                            onChange={(e) =>
                                                updateStatementRow(row.id, { date: e.target.value })
                                            }
                                        />
                                        <select
                                            className="select select-bordered select-xs"
                                            value={row.category}
                                            onChange={(e) =>
                                                updateStatementRow(row.id, {
                                                    category: e.target.value,
                                                })
                                            }
                                        >
                                            {cats.map((cat) => (
                                                <option key={cat} value={cat}>
                                                    {cat}
                                                </option>
                                            ))}
                                        </select>
                                        {row.originalAmount != null && row.originalCurrency && (
                                            <span className="text-[11px] text-base-content/60 font-medium">
                                                ({formatOriginalAmount(row.originalAmount)}{' '}
                                                {row.originalCurrency})
                                            </span>
                                        )}
                                        {row.installment && (
                                            <span className="badge badge-xs badge-outline">
                                                {row.installment}
                                            </span>
                                        )}
                                        {row.isPossibleDuplicate && (
                                            <span className="badge badge-xs badge-warning">
                                                Possible duplicate
                                            </span>
                                        )}
                                        {row.conversionFailed && (
                                            <span className="badge badge-xs badge-error">
                                                Convert manually
                                            </span>
                                        )}
                                    </div>
                                </div>
                            );
                        })}
                    </div>

                    {/* Footer Actions */}
                    <div className="grid grid-cols-2 gap-2 pt-2.5 border-t border-base-200 sm:flex sm:justify-end sm:gap-3 sm:pt-3">
                        <Button
                            type="button"
                            variant="ghost"
                            onClick={handleClose}
                            disabled={isImporting}
                            className="w-full sm:w-auto"
                        >
                            Cancel
                        </Button>
                        <Button
                            type="button"
                            variant="primary"
                            onClick={() => setStep('summary')}
                            disabled={selectedRows.length === 0 || isImporting}
                            className="w-full sm:w-auto"
                            data-testid="statement-review-summary-button"
                        >
                            Review Summary
                            <ArrowRight size={16} />
                        </Button>
                    </div>
                </div>
            )}

            {step === 'summary' && mode === 'statement' && statementMeta && (
                <div className="flex flex-col gap-3 md:gap-4" data-testid="statement-summary-view">
                    {/* Header */}
                    <div className="flex items-center justify-between gap-2 md:gap-3 px-0.5 md:px-1">
                        <div>
                            <p className="text-xs md:text-sm font-semibold text-base-content m-0">
                                {statementMeta.cardName || previewFileName}
                            </p>
                            <p className="text-[11px] md:text-xs text-base-content/60 m-0">
                                Ready to add these transactions to your dashboard
                            </p>
                        </div>
                        {statementMatchesTotal === true && (
                            <span className="badge badge-success gap-1 text-xs py-2.5">
                                <CheckCircle2 size={12} />
                                Matches total
                            </span>
                        )}
                        {statementMatchesTotal === false && (
                            <span className="badge badge-warning gap-1 text-xs py-2.5">
                                <AlertTriangle size={12} />
                                Total differs
                            </span>
                        )}
                    </div>

                    {/* KPI Cards */}
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 md:gap-3">
                        <div className="p-2.5 md:p-4 rounded-xl bg-base-200/50 border border-base-200 flex flex-col gap-0.5 md:gap-1">
                            <span className="text-[11px] md:text-xs font-medium text-base-content/60 uppercase tracking-wide">
                                Transactions
                            </span>
                            <span className="text-lg md:text-2xl font-bold text-base-content">
                                {selectedRows.length}
                            </span>
                            <span className="text-[11px] md:text-xs text-base-content/60">
                                {selectedSkippedCount > 0 ? `${selectedSkippedCount} skipped` : 'All selected'}
                                {selectedInstallmentCount > 0 ? ` • ${selectedInstallmentCount} taksit` : ''}
                            </span>
                        </div>

                        <div className="p-2.5 md:p-4 rounded-xl bg-base-200/50 border border-base-200 flex flex-col gap-0.5 md:gap-1">
                            <span className="text-[11px] md:text-xs font-medium text-base-content/60 uppercase tracking-wide">
                                Total Spending
                            </span>
                            <span className="text-lg md:text-2xl font-bold text-base-content">
                                {formatCurrency(selectedConvertedTotal, settings.currencySymbol)}
                            </span>
                            <span className="text-[11px] md:text-xs text-base-content/60">
                                {selectedOriginalTotalsByCurrency.length > 0
                                    ? selectedOriginalTotalsByCurrency
                                          .map(([curr, amt]) => `${formatOriginalAmount(amt)} ${curr}`)
                                          .join(' + ')
                                    : settings.currency}
                                {selectedIncomeTotal > 0
                                    ? ` • +${formatCurrency(selectedIncomeTotal, settings.currencySymbol)} refund`
                                    : ''}
                            </span>
                        </div>

                        <div className="col-span-2 sm:col-span-1 p-2.5 md:p-4 rounded-xl bg-base-200/50 border border-base-200 flex flex-col gap-0.5 md:gap-1">
                            <span className="text-[11px] md:text-xs font-medium text-base-content/60 uppercase tracking-wide">
                                Date Range
                            </span>
                            <span className="text-xs md:text-sm font-bold text-base-content mt-0.5 md:mt-1">
                                {selectedDateSpan
                                    ? selectedDateSpan.min === selectedDateSpan.max
                                        ? formatDateDynamic(selectedDateSpan.min, settings.dateFormat)
                                        : `${formatDateDynamic(selectedDateSpan.min, settings.dateFormat)} – ${formatDateDynamic(selectedDateSpan.max, settings.dateFormat)}`
                                    : '-'}
                            </span>
                            <span className="text-[11px] md:text-xs text-base-content/60 mt-auto">
                                {attachStatementFile ? 'Statement image attached' : 'No attachment'}
                            </span>
                        </div>
                    </div>

                    {/* Checksum mismatch warning reminder */}
                    {statementMatchesTotal === false && (
                        <div className="alert alert-warning text-xs py-2" role="status">
                            <AlertTriangle size={15} className="shrink-0" />
                            <span>
                                Extracted total ({formatOriginalAmount(statementMeta.extractedOriginalTotal)}{' '}
                                {statementMeta.statementCurrency}) differs from printed statement total (
                                {formatOriginalAmount(statementMeta.statementTotal)}{' '}
                                {statementMeta.statementCurrency}).
                            </span>
                        </div>
                    )}

                    {/* Category Breakdown */}
                    <div className="flex flex-col gap-1.5 md:gap-2" data-testid="statement-summary-categories">
                        <h4 className="text-[11px] md:text-xs font-bold uppercase tracking-wide text-base-content/60 m-0 px-0.5 md:px-1">
                            Breakdown by Category
                        </h4>
                        <div className="flex flex-col gap-1.5 md:gap-2 max-h-[30dvh] overflow-y-auto pr-1">
                            {categorySummary.map((cat) => (
                                <div
                                    key={cat.category}
                                    className="relative overflow-hidden flex items-center gap-2 md:gap-3 p-2 md:p-3 rounded-xl bg-base-100 border border-base-200"
                                >
                                    <div
                                        className="absolute left-0 top-0 bottom-0 z-0 opacity-10 transition-[width] duration-300"
                                        style={{
                                            width: `${Math.max(4, cat.percentage)}%`,
                                            backgroundColor: cat.color,
                                        }}
                                    />
                                    <div
                                        className="relative z-[1] w-7 h-7 md:w-9 md:h-9 rounded-lg flex items-center justify-center text-sm md:text-lg bg-base-200/80 shrink-0"
                                        style={{ color: cat.color }}
                                    >
                                        {cat.icon}
                                    </div>
                                    <div className="relative z-[1] flex-1 min-w-0">
                                        <div className="flex items-center justify-between gap-2">
                                            <span className="text-xs md:text-sm font-semibold text-base-content truncate">
                                                {cat.category}
                                            </span>
                                            <span className="text-xs md:text-sm font-bold text-base-content whitespace-nowrap">
                                                {formatCurrency(cat.total, settings.currencySymbol)}
                                            </span>
                                        </div>
                                        <div className="flex items-center justify-between gap-2 text-[11px] md:text-xs text-base-content/60">
                                            <span>
                                                {cat.count} txn{cat.count === 1 ? '' : 's'} •{' '}
                                                {cat.percentage.toFixed(1)}%
                                            </span>
                                            {cat.originalTotals.length > 0 && (
                                                <span className="whitespace-nowrap">
                                                    (
                                                    {cat.originalTotals
                                                        .map(
                                                            ([curr, amt]) =>
                                                                `${formatOriginalAmount(amt)} ${curr}`
                                                        )
                                                        .join(' + ')}
                                                    )
                                                </span>
                                            )}
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>

                    {/* Expandable full item list */}
                    <details className="rounded-xl bg-base-200/40 border border-base-200">
                        <summary className="cursor-pointer px-3 py-2 md:px-4 md:py-2.5 text-xs font-semibold text-base-content/80 hover:text-base-content select-none">
                            View all {selectedRows.length} transaction
                            {selectedRows.length === 1 ? '' : 's'} to be imported
                        </summary>
                        <div className="max-h-48 overflow-y-auto px-3 pb-3 flex flex-col gap-1.5 border-t border-base-200 pt-2">
                            {selectedRows.map((row) => (
                                <div
                                    key={row.id}
                                    className="flex items-center justify-between gap-3 text-xs py-1 border-b border-base-200/70 last:border-none"
                                >
                                    <div className="min-w-0 flex-1">
                                        <span className="font-medium text-base-content truncate block">
                                            {row.description}
                                        </span>
                                        <span className="text-base-content/60">
                                            {formatDateDynamic(row.date, settings.dateFormat)} •{' '}
                                            {row.category}
                                        </span>
                                    </div>
                                    <div className="text-right shrink-0">
                                        <span className="font-semibold text-base-content block whitespace-nowrap">
                                            {row.type === 'income' ? '+' : '-'}
                                            {formatCurrency(row.amount, settings.currencySymbol)}
                                        </span>
                                        {row.originalAmount != null && row.originalCurrency && (
                                            <span className="text-[11px] text-base-content/60 whitespace-nowrap">
                                                ({formatOriginalAmount(row.originalAmount)}{' '}
                                                {row.originalCurrency})
                                            </span>
                                        )}
                                    </div>
                                </div>
                            ))}
                        </div>
                    </details>

                    {/* Footer Actions */}
                    <div className="grid grid-cols-2 gap-2 pt-2.5 border-t border-base-200 sm:flex sm:justify-between sm:gap-3 sm:pt-3">
                        <Button
                            type="button"
                            variant="ghost"
                            onClick={() => setStep('review')}
                            disabled={isImporting}
                            className="w-full sm:w-auto"
                            data-testid="statement-back-to-edit-button"
                        >
                            <ArrowLeft size={16} />
                            Back to Edit
                        </Button>
                        <Button
                            type="button"
                            variant="primary"
                            onClick={handleImportStatement}
                            disabled={selectedRows.length === 0 || isImporting}
                            className="w-full sm:w-auto"
                            data-testid="import-statement-button"
                        >
                            {isImporting && (
                                <span className="loading loading-spinner loading-xs"></span>
                            )}
                            {isImporting
                                ? 'Importing...'
                                : `Confirm & Import ${selectedRows.length} Transaction${selectedRows.length === 1 ? '' : 's'}`}
                        </Button>
                    </div>
                </div>
            )}
        </Modal>
    );
}
