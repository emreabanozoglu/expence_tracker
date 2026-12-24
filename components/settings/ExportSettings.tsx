'use client';

import React from 'react';
import { useExpenses } from '@/lib/hooks/useExpenses';
import { useSettingsContext } from '@/lib/context/SettingsContext';
import { exportToCSV } from '@/lib/utils/export';
import { Download, FileText } from 'lucide-react';
import Button from '@/components/ui/Button';

export default function ExportSettings() {
    const { expenses } = useExpenses();
    const { settings } = useSettingsContext();

    const handleExportCSV = () => {
        exportToCSV(expenses, settings.dateFormat);
    };

    return (
        <div className="w-full max-w-2xl">
            <h2 className="text-base md:text-xl font-bold mb-1 md:mb-2 text-base-content">Export Data</h2>
            <p className="text-xs md:text-base text-base-content/60 mb-4 md:mb-8">
                Download your transaction history for backup or external analysis.
            </p>

            <div className="flex flex-col md:flex-row gap-3 md:gap-5 p-3.5 md:p-5 bg-[var(--card-bg)] border border-[var(--border-color)] rounded-2xl items-start">
                <div className="w-9 h-9 md:w-11 md:h-11 rounded-xl bg-primary/12 text-primary flex items-center justify-center shrink-0">
                    <FileText size={18} className="md:w-5 md:h-5" />
                </div>
                <div className="flex-1">
                    <h3 className="text-sm md:text-lg font-bold text-base-content mb-1 md:mb-2">CSV Export</h3>
                    <p className="text-xs md:text-sm text-base-content/60 mb-3 md:mb-6 leading-relaxed">
                        Export all your income and expenses to a CSV file. Compatible with Excel, Google Sheets, and other spreadsheet software.
                    </p>
                    <div className="flex flex-wrap items-center gap-3 md:gap-4">
                        <Button
                            variant="primary"
                            onClick={handleExportCSV}
                            disabled={expenses.length === 0}
                        >
                            <Download size={16} />
                            Download CSV
                        </Button>
                        {expenses.length === 0 && (
                            <p className="text-xs md:text-sm text-base-content/40 italic m-0">No transactions to export yet.</p>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
}
