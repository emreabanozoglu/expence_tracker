'use client';

import React from 'react';
import Modal from '@/components/ui/Modal';
import BudgetProgress from './BudgetProgress';
import { Expense } from '@/lib/types';

interface BudgetGoalsModalProps {
    isOpen: boolean;
    onClose: () => void;
    expenses: Expense[];
    expenseTarget?: number;
    savingTarget?: number;
    currencySymbol: string;
}

export default function BudgetGoalsModal({
    isOpen,
    onClose,
    expenses,
    expenseTarget,
    savingTarget,
    currencySymbol
}: BudgetGoalsModalProps) {
    return (
        <Modal
            isOpen={isOpen}
            onClose={onClose}
            title="Budget & Goals"
        >
            <div className="pt-1 md:pt-4">
                <BudgetProgress
                    expenses={expenses}
                    expenseTarget={expenseTarget}
                    savingTarget={savingTarget}
                    currencySymbol={currencySymbol}
                />
            </div>
        </Modal>
    );
}
