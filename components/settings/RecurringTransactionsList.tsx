import { useState } from 'react';
import { useRecurringTransactions, RecurringTransaction } from '@/lib/hooks/useRecurringTransactions';
import { Trash2, Calendar, Repeat, Edit2, Wallet } from 'lucide-react';
import { formatCurrency, formatDateDynamic } from '@/lib/utils/formatting';
import { useSettingsContext } from '@/lib/context/SettingsContext';
import Modal from '@/components/ui/Modal';
import ExpenseForm from '@/components/expenses/ExpenseForm';
import { ExpenseFormData, TransactionType, Category, RecurrenceFrequency } from '@/lib/types';
import { usePaydayContext } from '@/lib/context/PaydayContext';
import { describePaydayConfig, getNextPaydayAfter, toDateKey } from '@/lib/utils/salaryCycle';
import { toast } from 'react-hot-toast';

export default function RecurringTransactionsList() {
    const { recurringTransactions, isLoading, deleteTransaction, updateTransaction, loadTransactions, clearOtherPaydayRules } = useRecurringTransactions();
    const { settings } = useSettingsContext();
    const { reloadPaydayConfig } = usePaydayContext();
    const [editingTransaction, setEditingTransaction] = useState<RecurringTransaction | null>(null);

    const handleEdit = (transaction: RecurringTransaction) => {
        setEditingTransaction(transaction);
    };

    const handleUpdate = async (data: ExpenseFormData) => {
        if (!editingTransaction) return;

        try {
            // Only one recurring row may carry the payday rule, so clear the
            // previous salary before claiming it here.
            if (data.isSalary) {
                await clearOtherPaydayRules(editingTransaction.id);
            }

            // Realign the schedule so next_run lands on the rule's payday.
            const nextRun = data.isSalary && data.paydayRule
                ? toDateKey(getNextPaydayAfter(new Date(), {
                    rule: data.paydayRule,
                    dayOfMonth: data.paydayDayOfMonth,
                }))
                : data.date;

            await updateTransaction(editingTransaction.id, {
                amount: parseFloat(data.amount),
                category: data.category,
                description: data.description,
                type: data.type,
                frequency: data.frequency,
                next_run: nextRun, // ExpenseForm 'date' maps to 'next_run'
                payday_rule: data.isSalary ? data.paydayRule ?? null : null,
                payday_day_of_month: data.isSalary ? data.paydayDayOfMonth ?? null : null,
            } as any);

            setEditingTransaction(null);
            await loadTransactions();
            await reloadPaydayConfig();
            toast.success('Recurring transaction updated');
        } catch (error) {
            console.error('Failed to update transaction:', error);
            toast.error('Failed to update transaction');
        }
    };

    if (isLoading) {
        return <div className="text-center p-8 text-base-content/60">Loading recurring transactions...</div>;
    }

    if (recurringTransactions.length === 0) {
        return (
            <div className="flex flex-col items-center gap-2 text-center p-8 text-base-content/60">
                <Repeat className="text-base-content/40 mb-2 opacity-50" size={48} />
                <p>No recurring transactions found.</p>
                <span className="text-sm text-base-content/40">Add one when creating a new transaction!</span>
            </div>
        );
    }

    const totalIncome = recurringTransactions.filter(t => t.type === 'income').length;
    const totalExpense = recurringTransactions.filter(t => t.type === 'expense').length;

    const totalIncomeValue = recurringTransactions
        .filter(t => t.type === 'income')
        .reduce((sum, t) => sum + t.amount, 0);

    const totalExpenseValue = recurringTransactions
        .filter(t => t.type === 'expense')
        .reduce((sum, t) => sum + t.amount, 0);

    return (
        <>
            <div className="grid grid-cols-2 gap-2.5 md:gap-4 mb-4 md:mb-6">
                <div className="bg-[var(--card-bg)] border border-[var(--border-color)] p-3 md:p-4 rounded-2xl flex flex-col items-center justify-center">
                    <span className="text-lg md:text-2xl font-bold mb-0.5 block text-base-content tabular-nums">{totalIncome}</span>
                    <span className="text-sm md:text-lg font-bold mb-0.5 block text-success tabular-nums">
                        {formatCurrency(totalIncomeValue, settings.currencySymbol)}
                    </span>
                    <span className="text-[11px] md:text-xs text-base-content/60 font-medium text-center">Recurring Incomes</span>
                </div>
                <div className="bg-[var(--card-bg)] border border-[var(--border-color)] p-3 md:p-4 rounded-2xl flex flex-col items-center justify-center">
                    <span className="text-lg md:text-2xl font-bold mb-0.5 block text-base-content tabular-nums">{totalExpense}</span>
                    <span className="text-sm md:text-lg font-bold mb-0.5 block text-error tabular-nums">
                        {formatCurrency(totalExpenseValue, settings.currencySymbol)}
                    </span>
                    <span className="text-[11px] md:text-xs text-base-content/60 font-medium text-center">Recurring Expenses</span>
                </div>
            </div>

            <div className="flex flex-col gap-2 md:gap-3">
                {recurringTransactions.map(transaction => (
                    <div key={transaction.id} className="bg-[var(--card-bg)] border border-[var(--border-color)] rounded-2xl p-3 md:p-4 flex justify-between items-center gap-2 transition-colors hover:border-primary/35" data-testid="recurring-item">
                        <div className="flex-1 min-w-0">
                            <div className="flex justify-between items-center mb-1 pr-1 md:pr-4 gap-2">
                                <span className="font-semibold text-sm md:text-base text-base-content truncate">{transaction.category}</span>
                                <span className={`font-bold text-sm md:text-base whitespace-nowrap tabular-nums ${transaction.type === 'income' ? 'text-success' : 'text-error'}`}>
                                    {transaction.type === 'income' ? '+' : '-'}
                                    {formatCurrency(transaction.amount, settings.currencySymbol)}
                                </span>
                            </div>
                            <div className="flex flex-wrap gap-x-3 gap-y-0.5 mb-0.5 md:mb-1">
                                <span className="flex items-center gap-1 text-[11px] md:text-xs text-base-content/60 capitalize">
                                    <Repeat size={12} /> {transaction.frequency}
                                </span>
                                <span className="flex items-center gap-1 text-[11px] md:text-xs text-base-content/60 capitalize">
                                    <Calendar size={12} /> Next: {formatDateDynamic(transaction.next_run, settings.dateFormat)}
                                </span>
                            </div>
                            {transaction.payday_rule && (
                                <span className="inline-flex items-center gap-1 text-[11px] md:text-xs font-medium text-primary bg-primary/10 rounded-md px-2 py-0.5 mt-1">
                                    <Wallet size={11} />
                                    Salary cycle: {describePaydayConfig({
                                        rule: transaction.payday_rule,
                                        dayOfMonth: transaction.payday_day_of_month ?? undefined,
                                    })}
                                </span>
                            )}
                            {transaction.description && (
                                <div className="italic text-xs md:text-sm text-base-content/60 mt-0.5 md:mt-1 truncate">{transaction.description}</div>
                            )}
                        </div>
                        <div className="flex items-center gap-0.5 md:gap-2 shrink-0">
                            <button
                                className="btn btn-ghost btn-xs md:btn-sm btn-square h-7 w-7 min-h-0 md:h-8 md:w-8 text-base-content/60 hover:text-primary hover:bg-base-200"
                                onClick={() => handleEdit(transaction)}
                                aria-label="Edit recurring transaction"
                            >
                                <Edit2 className="w-3.5 h-3.5 md:w-[18px] md:h-[18px]" />
                            </button>
                            <button
                                className="btn btn-ghost btn-xs md:btn-sm btn-square h-7 w-7 min-h-0 md:h-8 md:w-8 text-base-content/60 hover:text-error hover:bg-error/10"
                                onClick={() => deleteTransaction(transaction.id)}
                                aria-label="Delete recurring transaction"
                            >
                                <Trash2 className="w-3.5 h-3.5 md:w-[18px] md:h-[18px]" />
                            </button>
                        </div>
                    </div>
                ))}
            </div>

            <Modal
                isOpen={!!editingTransaction}
                onClose={() => setEditingTransaction(null)}
                title="Edit Recurring Transaction"
            >
                {editingTransaction && (
                    <ExpenseForm
                        expense={{
                            id: editingTransaction.id,
                            type: editingTransaction.type,
                            amount: editingTransaction.amount,
                            category: editingTransaction.category,
                            description: editingTransaction.description || '',
                            date: editingTransaction.next_run,
                            createdAt: new Date().toISOString(), // Dummy
                            updatedAt: new Date().toISOString(), // Dummy
                        }}
                        initialRecurringState={{
                            isRecurring: true,
                            frequency: editingTransaction.frequency
                        }}
                        initialPaydayState={{
                            isSalary: !!editingTransaction.payday_rule,
                            paydayRule: editingTransaction.payday_rule ?? undefined,
                            paydayDayOfMonth: editingTransaction.payday_day_of_month ?? undefined,
                        }}
                        showRecurringToggle={false}
                        onSubmit={handleUpdate}
                        onCancel={() => setEditingTransaction(null)}
                    // We might need to pass initial recurrence state if ExpenseForm supports it fully
                    // ExpenseForm has local state for isRecurring and frequency.
                    // We can modify ExpenseForm to accept these as props or rely on it inferring from props if we add them.
                    // Since ExpenseForm only takes 'expense' (Transaction), we might need to tweak ExpenseForm props 
                    // OR we can just rely on the user re-setting frequency if they want to change it.
                    // Ideally, we should pass frequency. Let's check ExpenseForm again.
                    // ExpenseForm takes `expense: Expense`. Expense doesn't have frequency.
                    // We should probably extend ExpenseFormProps to accept initialRecurringState.
                    />
                )}
            </Modal>
        </>
    );
}
