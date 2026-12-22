// Custom hook for managing expenses with Supabase

'use client';

import { useState, useEffect, useCallback } from 'react';
import { Expense, ExpenseFormData } from '../types';
import { supabase } from '../supabase/client';
import { useAuth } from '../context/AuthContext';
import type { Database } from '../supabase/types';
import { getNextPaydayAfter, toDateKey } from '../utils/salaryCycle';
import { deleteReceiptFile } from '../utils/receiptStorage';

export interface UseExpensesReturn {
    expenses: Expense[];
    addExpense: (data: ExpenseFormData) => Promise<Expense | null>;
    addExpensesBulk: (items: ExpenseFormData[]) => Promise<Expense[]>;
    addRecurringTransaction: (data: ExpenseFormData) => Promise<void>;
    updateExpense: (id: string, data: ExpenseFormData) => Promise<void>;
    deleteExpense: (id: string) => Promise<void>;
    getExpenseById: (id: string) => Expense | undefined;
    isLoading: boolean;
    error: string | null;
}

export function useExpenses(): UseExpensesReturn {
    const { user } = useAuth();
    const [expenses, setExpenses] = useState<Expense[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    // Load expenses from Supabase
    const loadExpenses = useCallback(async () => {
        if (!user) {
            setExpenses([]);
            setIsLoading(false);
            return;
        }

        try {
            setIsLoading(true);
            const { data, error } = await (supabase
                .from('expenses') as any)
                .select('*')
                .eq('user_id', user.id)
                .order('date', { ascending: false });

            if (error) throw error;

            // Transform database format to app format
            const transformedExpenses: Expense[] = (data || []).map((expense: Database['public']['Tables']['expenses']['Row']) => ({
                id: expense.id,
                type: expense.type,
                amount: parseFloat(expense.amount.toString()),
                category: expense.category as any,
                description: expense.description || '',
                date: expense.date,
                originalAmount:
                    expense.original_amount != null
                        ? parseFloat(expense.original_amount.toString())
                        : null,
                originalCurrency: expense.original_currency || null,
                receiptPath: expense.receipt_path || null,
                createdAt: expense.created_at,
                updatedAt: expense.updated_at,
                isRecurring: /(?:^|\s)\(recurring\)|recurring transaction/i.test(expense.description || ''),
            }));

            setExpenses(transformedExpenses);
            setError(null);
        } catch (err) {
            setError('Failed to load expenses');
            console.error('Error loading expenses:', err);
        } finally {
            setIsLoading(false);
        }
    }, [user]);

    // Load expenses on mount and when user changes
    useEffect(() => {
        loadExpenses();
    }, [loadExpenses]);

    // Subscribe to real-time changes
    useEffect(() => {
        if (!user) return;

        const channel = supabase
            .channel('expenses_changes')
            .on(
                'postgres_changes',
                {
                    event: '*',
                    schema: 'public',
                    table: 'expenses',
                    filter: `user_id=eq.${user.id}`,
                },
                () => {
                    // Reload expenses when changes occur
                    loadExpenses();
                }
            )
            .subscribe();

        return () => {
            supabase.removeChannel(channel);
        };
    }, [user, loadExpenses]);

    const addExpense = useCallback(
        async (data: ExpenseFormData): Promise<Expense | null> => {
            if (!user) {
                setError('User not authenticated');
                return null;
            }

            const normalizedOriginalCurrency =
                data.originalCurrency && /^[A-Za-z]{3}$/.test(data.originalCurrency.trim())
                    ? data.originalCurrency.trim().toUpperCase()
                    : null;
            const hasOriginal =
                data.originalAmount != null &&
                Number.isFinite(data.originalAmount) &&
                data.originalAmount > 0 &&
                normalizedOriginalCurrency !== null;

            try {
                const { data: newExpenseData, error } = await (supabase
                    .from('expenses') as any)
                    .insert({
                        user_id: user.id,
                        type: data.type,
                        amount: parseFloat(data.amount),
                        category: data.category,
                        description: data.isRecurring
                            ? `${data.description || ''} (Recurring)`.trim()
                            : (data.description || null),
                        date: data.date,
                        original_amount: hasOriginal ? Math.round(data.originalAmount! * 100) / 100 : null,
                        original_currency: hasOriginal ? normalizedOriginalCurrency : null,
                        receipt_path: data.receiptPath || null,
                    } as any)
                    .select()
                    .single();

                const newExpense = newExpenseData as unknown as Database['public']['Tables']['expenses']['Row'];

                if (error) throw error;

                const expense: Expense = {
                    id: newExpense.id,
                    type: newExpense.type as any, // Cast to any to avoid strict enum check or TransactionType
                    amount: parseFloat(newExpense.amount.toString()),
                    category: newExpense.category as any,
                    description: newExpense.description || '',
                    date: newExpense.date,
                    originalAmount:
                        newExpense.original_amount != null
                            ? parseFloat(newExpense.original_amount.toString())
                            : null,
                    originalCurrency: newExpense.original_currency || null,
                    receiptPath: newExpense.receipt_path || null,
                    createdAt: newExpense.created_at || new Date().toISOString(),
                    updatedAt: newExpense.updated_at || new Date().toISOString(),
                    isRecurring: /(?:^|\s)\(recurring\)|recurring transaction/i.test(newExpense.description || ''),
                };

                setExpenses((prev) => [expense, ...prev]);
                setError(null);
                return expense;
            } catch (err) {
                setError('Failed to add expense');
                console.error('Error adding expense:', err);
                return null;
            }
        },
        [user]
    );

    const addExpensesBulk = useCallback(
        async (items: ExpenseFormData[]): Promise<Expense[]> => {
            if (!user) {
                setError('User not authenticated');
                return [];
            }

            if (items.length === 0) return [];

            try {
                const rows = items.map((data) => {
                    const normalizedOriginalCurrency =
                        data.originalCurrency && /^[A-Za-z]{3}$/.test(data.originalCurrency.trim())
                            ? data.originalCurrency.trim().toUpperCase()
                            : null;
                    const hasOriginal =
                        data.originalAmount != null &&
                        Number.isFinite(data.originalAmount) &&
                        data.originalAmount > 0 &&
                        normalizedOriginalCurrency !== null;

                    return {
                        user_id: user.id,
                        type: data.type,
                        amount: parseFloat(data.amount),
                        category: data.category,
                        description: data.isRecurring
                            ? `${data.description || ''} (Recurring)`.trim()
                            : (data.description || null),
                        date: data.date,
                        original_amount: hasOriginal ? Math.round(data.originalAmount! * 100) / 100 : null,
                        original_currency: hasOriginal ? normalizedOriginalCurrency : null,
                        receipt_path: data.receiptPath || null,
                    };
                });

                const { data: insertedRows, error } = await (supabase
                    .from('expenses') as any)
                    .insert(rows as any)
                    .select();

                if (error) throw error;

                const transformed: Expense[] = (insertedRows || []).map(
                    (newExpense: Database['public']['Tables']['expenses']['Row']) => ({
                        id: newExpense.id,
                        type: newExpense.type as any,
                        amount: parseFloat(newExpense.amount.toString()),
                        category: newExpense.category as any,
                        description: newExpense.description || '',
                        date: newExpense.date,
                        originalAmount:
                            newExpense.original_amount != null
                                ? parseFloat(newExpense.original_amount.toString())
                                : null,
                        originalCurrency: newExpense.original_currency || null,
                        receiptPath: newExpense.receipt_path || null,
                        createdAt: newExpense.created_at || new Date().toISOString(),
                        updatedAt: newExpense.updated_at || new Date().toISOString(),
                        isRecurring: /(?:^|\s)\(recurring\)|recurring transaction/i.test(
                            newExpense.description || ''
                        ),
                    })
                );

                setExpenses((prev) =>
                    [...transformed, ...prev].sort(
                        (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
                    )
                );
                setError(null);
                return transformed;
            } catch (err) {
                setError('Failed to import expenses');
                console.error('Error bulk adding expenses:', err);
                throw err;
            }
        },
        [user]
    );

    const updateExpense = useCallback(
        async (id: string, data: ExpenseFormData) => {
            if (!user) {
                setError('User not authenticated');
                return;
            }

            const normalizedOriginalCurrency =
                data.originalCurrency && /^[A-Za-z]{3}$/.test(data.originalCurrency.trim())
                    ? data.originalCurrency.trim().toUpperCase()
                    : null;
            const hasOriginal =
                data.originalAmount != null &&
                Number.isFinite(data.originalAmount) &&
                data.originalAmount > 0 &&
                normalizedOriginalCurrency !== null;

            const existing = expenses.find((e) => e.id === id);
            const nextReceiptPath =
                data.receiptPath !== undefined ? (data.receiptPath || null) : (existing?.receiptPath ?? null);

            try {
                const { error } = await (supabase
                    .from('expenses') as any)
                    .update({
                        type: data.type,
                        amount: parseFloat(data.amount),
                        category: data.category,
                        description: data.isRecurring
                            ? `${data.description || ''} (Recurring)`.trim()
                            : (data.description || null),
                        date: data.date,
                        original_amount: hasOriginal ? Math.round(data.originalAmount! * 100) / 100 : null,
                        original_currency: hasOriginal ? normalizedOriginalCurrency : null,
                        receipt_path: nextReceiptPath,
                    } as any)
                    .eq('id', id)
                    .eq('user_id', user.id);

                if (error) throw error;

                setExpenses((prev) =>
                    prev.map((expense) =>
                        expense.id === id
                            ? {
                                ...expense,
                                type: data.type,
                                amount: parseFloat(data.amount),
                                category: data.category,
                                description: data.isRecurring
                                    ? `${data.description || ''} (Recurring)`.trim()
                                    : data.description,
                                date: data.date,
                                originalAmount: hasOriginal ? Math.round(data.originalAmount! * 100) / 100 : null,
                                originalCurrency: hasOriginal ? normalizedOriginalCurrency : null,
                                receiptPath: nextReceiptPath,
                                updatedAt: new Date().toISOString(),
                                isRecurring: data.isRecurring,
                            }
                            : expense
                    )
                );
                setError(null);
            } catch (err) {
                setError('Failed to update expense');
                console.error('Error updating expense:', err);
            }
        },
        [user, expenses]
    );

    const addRecurringTransaction = useCallback(
        async (data: ExpenseFormData) => {
            if (!user) {
                setError('User not authenticated');
                return;
            }

            if (!data.isRecurring || !data.frequency) {
                setError('Invalid recurrence data');
                return;
            }

            try {
                // Only one recurring row may carry the payday rule (enforced by a
                // partial unique index), so clear any previous salary first.
                if (data.isSalary) {
                    const { error: clearError } = await (supabase
                        .from('recurring_transactions') as any)
                        .update({ payday_rule: null, payday_day_of_month: null })
                        .eq('user_id', user.id)
                        .not('payday_rule', 'is', null);

                    if (clearError) throw clearError;
                }

                const { error } = await (supabase
                    .from('recurring_transactions') as any)
                    .insert({
                        user_id: user.id,
                        amount: parseFloat(data.amount),
                        category: data.category,
                        description: data.description
                            ? (data.description.toLowerCase().includes('(recurring)') ? data.description : `${data.description} (Recurring)`)
                            : '(Recurring)',
                        type: data.type,
                        frequency: data.frequency,
                        start_date: data.date,
                        next_run: data.isSalary && data.paydayRule
                            ? toDateKey(getNextPaydayAfter(new Date(), {
                                rule: data.paydayRule,
                                dayOfMonth: data.paydayDayOfMonth,
                            }))
                            : data.date,
                        active: true,
                        payday_rule: data.isSalary ? data.paydayRule ?? null : null,
                        payday_day_of_month: data.isSalary ? data.paydayDayOfMonth ?? null : null,
                    } as any);

                if (error) throw error;
                setError(null);
            } catch (err) {
                setError('Failed to add recurring transaction');
                console.error('Error adding recurring transaction:', err);
            }
        },
        [user]
    );

    const deleteExpense = useCallback(
        async (id: string) => {
            if (!user) {
                setError('User not authenticated');
                return;
            }

            const target = expenses.find((expense) => expense.id === id);

            try {
                const { error } = await (supabase
                    .from('expenses') as any)
                    .delete()
                    .eq('id', id)
                    .eq('user_id', user.id);

                if (error) throw error;

                setExpenses((prev) => prev.filter((expense) => expense.id !== id));
                if (target?.receiptPath) {
                    const isReceiptStillReferenced = expenses.some(
                        (expense) => expense.id !== id && expense.receiptPath === target.receiptPath
                    );
                    if (!isReceiptStillReferenced) {
                        void deleteReceiptFile(target.receiptPath);
                    }
                }
                setError(null);
            } catch (err) {
                setError('Failed to delete expense');
                console.error('Error deleting expense:', err);
            }
        },
        [user, expenses]
    );

    const getExpenseById = useCallback(
        (id: string) => {
            return expenses.find((expense) => expense.id === id);
        },
        [expenses]
    );

    return {
        expenses,
        addExpense,
        addExpensesBulk,
        addRecurringTransaction,
        updateExpense,
        deleteExpense,
        getExpenseById,
        isLoading,
        error,
    };
}
