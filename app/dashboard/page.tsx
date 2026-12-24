// Main Expense Tracker Page

'use client';

import React, { useState, useMemo, useEffect, useRef } from 'react';
import { Expense, ExpenseFormData, DateRangePreset } from '@/lib/types';
import { useExpenses } from '@/lib/hooks/useExpenses';
import { filterExpensesByDateRange } from '@/lib/utils/dateFilters';
import { getDateRangeLabel } from '@/lib/utils/monthFilters';
import ProtectedRoute from '@/components/auth/ProtectedRoute';
import ExpenseList from '@/components/expenses/ExpenseList';
import ExpenseForm from '@/components/expenses/ExpenseForm';
import BillScannerModal from '@/components/expenses/BillScannerModal';

import CategoryBreakdown from '@/components/dashboard/CategoryBreakdown';
import FilterDrawer from '@/components/dashboard/FilterDrawer';
import { RecurringFilterType } from '@/components/dashboard/RecurringFilter';
import Modal from '@/components/ui/Modal';
import Button from '@/components/ui/Button';
import BottomNav from '@/components/ui/BottomNav';
import BudgetGoalsModal from '@/components/dashboard/BudgetGoalsModal';
import TransactionDetailsModal from '@/components/dashboard/TransactionDetailsModal';
import { Plus, Settings, Inbox, X, Target, Filter, ScanLine } from 'lucide-react';
import Link from 'next/link';
import Image from 'next/image';
import { useSettingsContext } from '@/lib/context/SettingsContext';
import { usePaydayContext } from '@/lib/context/PaydayContext';

const PAGE_SIZE = 15;

export default function Home() {
  const { expenses, addExpense, addExpensesBulk, addRecurringTransaction, updateExpense, deleteExpense, isLoading } = useExpenses();
  const { settings } = useSettingsContext();
  const { paydayConfig } = usePaydayContext();

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isScanModalOpen, setIsScanModalOpen] = useState(false);
  const [isBudgetModalOpen, setIsBudgetModalOpen] = useState(false);
  const [viewingExpense, setViewingExpense] = useState<Expense | null>(null);
  const [editingExpense, setEditingExpense] = useState<Expense | undefined>(undefined);
  const [dateRange, setDateRange] = useState<DateRangePreset>('currentCycle');
  const [filterType, setFilterType] = useState<'all' | 'expense' | 'income'>('all');
  const [recurringFilter, setRecurringFilter] = useState<RecurringFilterType>('all');
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [isFilterDrawerOpen, setIsFilterDrawerOpen] = useState(false);

  const handleResetFilters = () => {
    setDateRange('currentCycle');
    setFilterType('all');
    setRecurringFilter('all');
    setSelectedCategory(null);
  };

  // Open bill scanner when navigated from settings via /dashboard?scan=1
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('scan') === '1') {
      setIsScanModalOpen(true);
      window.history.replaceState({}, '', '/dashboard');
    }
  }, []);

  // Infinite Scroll State
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const loadMoreRef = useRef<HTMLDivElement | null>(null);

  // 1. Filter by Date (Base for everything)
  const dateFilteredExpenses = useMemo(() => {
    return filterExpensesByDateRange(expenses, dateRange, paydayConfig);
  }, [expenses, dateRange, paydayConfig]);

  // 2. Filter by Type
  const typeFilteredExpenses = useMemo(() => {
    if (filterType === 'all') {
      return dateFilteredExpenses;
    }
    return dateFilteredExpenses.filter(t => t.type === filterType);
  }, [dateFilteredExpenses, filterType]);

  // 3. Filter by Recurring (NEW)
  const recurringFilteredExpenses = useMemo(() => {
    if (recurringFilter === 'all') return typeFilteredExpenses;
    if (recurringFilter === 'recurring') return typeFilteredExpenses.filter(t => t.isRecurring);
    if (recurringFilter === 'non-recurring') return typeFilteredExpenses.filter(t => !t.isRecurring);
    return typeFilteredExpenses;
  }, [typeFilteredExpenses, recurringFilter]);

  // 4. Filter by Category
  const categoryFilteredExpenses = useMemo(() => {
    if (!selectedCategory) return recurringFilteredExpenses;

    // For "Expense"/"Income" pseudo-categories in "All" view
    if (filterType === 'all') {
      if (selectedCategory === 'Expense') return recurringFilteredExpenses.filter(t => t.type === 'expense');
      if (selectedCategory === 'Income') return recurringFilteredExpenses.filter(t => t.type === 'income');
    }

    return recurringFilteredExpenses.filter(t => t.category === selectedCategory);
  }, [recurringFilteredExpenses, selectedCategory, filterType]);

  // 5. Infinite Scroll Logic
  const totalItems = categoryFilteredExpenses.length;
  const visibleExpenses = useMemo(() => {
    return categoryFilteredExpenses.slice(0, visibleCount);
  }, [categoryFilteredExpenses, visibleCount]);
  const hasMore = visibleCount < totalItems;

  // Reset visible count when filters change
  useEffect(() => {
    setVisibleCount(PAGE_SIZE);
  }, [dateRange, filterType, recurringFilter, selectedCategory]);

  // Load more items as the user scrolls near the bottom
  useEffect(() => {
    const sentinel = loadMoreRef.current;
    if (!hasMore || !sentinel) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setVisibleCount((prev) => Math.min(prev + PAGE_SIZE, totalItems));
        }
      },
      { rootMargin: '200px 0px' }
    );

    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [hasMore, visibleCount, totalItems]);

  // Reset category when main filters change
  useEffect(() => {
    setSelectedCategory(null);
  }, [dateRange, filterType, recurringFilter]);

  const handleCategorySelect = (category: string | null) => {
    setSelectedCategory(category);
  };

  const clearCategoryFilter = () => setSelectedCategory(null);

  const handleAddExpense = () => {
    setEditingExpense(undefined);
    setIsModalOpen(true);
  };

  const handleEditExpense = (expense: Expense) => {
    setEditingExpense(expense);
    setIsModalOpen(true);
  };

  const handleSubmit = async (data: ExpenseFormData) => {
    if (editingExpense) {
      await updateExpense(editingExpense.id, data);
    } else if (data.isRecurring) {
      await addRecurringTransaction(data);
    } else {
      await addExpense(data);
    }
    setIsModalOpen(false);
    setEditingExpense(undefined);
  };

  const handleCancel = () => {
    setIsModalOpen(false);
    setEditingExpense(undefined);
  };

  const handleViewExpense = (expense: Expense) => {
    setViewingExpense(expense);
  };

  const handleScanSubmit = async (data: ExpenseFormData) => {
    if (data.isRecurring) {
      await addRecurringTransaction(data);
    } else {
      await addExpense(data);
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-6 text-base-content/60" data-testid="loading-page">
        <span className="loading loading-spinner loading-lg text-primary"></span>
        <p>Loading transactions...</p>
      </div>
    );
  }

  return (
    <ProtectedRoute>
      <div className="min-h-screen flex flex-col bg-base-100">
        <header className="bg-base-100/80 backdrop-blur-md border-b border-base-200 py-2 md:py-4 sticky top-0 z-50">
          <div className="w-full max-w-6xl mx-auto px-3 md:px-8 flex justify-between items-center gap-3 md:gap-4">
            <div className="flex items-center gap-2 md:gap-3">
              <Image src="/logo.png" alt="Bibudget Logo" width={32} height={32} className="w-6 h-6 md:w-8 md:h-8 text-primary" priority />
              <h1 className="text-lg md:text-2xl font-bold m-0 text-transparent bg-clip-text bg-gradient-to-br from-primary to-primary-focus">Bibudget</h1>
            </div>



            {/* Desktop Navigation */}
            <div className="hidden md:flex gap-3">
              <Button variant="ghost" onClick={() => setIsBudgetModalOpen(true)}>
                <Target size={20} />
                Budget
              </Button>
              <Link href="/settings">
                <Button variant="ghost">
                  <Settings size={20} />
                  Settings
                </Button>
              </Link>
              <Button variant="secondary" onClick={() => setIsScanModalOpen(true)} data-testid="scan-bill-button">
                <ScanLine size={20} />
                Scan Bill
              </Button>
              <Button onClick={handleAddExpense} variant="primary" data-testid="add-expense-button">
                <Plus size={20} />
                Add Transaction
              </Button>
            </div>
          </div>
        </header>



        <main className="flex-1 py-3 md:py-8" style={{ paddingBottom: 'calc(64px + env(safe-area-inset-bottom, 0px))' }}>
          <div className="w-full max-w-6xl mx-auto px-3 md:px-8 flex flex-col gap-3.5 md:gap-8">

            {/* Filter Controls Row */}
            {expenses.length > 0 && (
              <div className="flex flex-wrap items-center justify-between gap-2 md:gap-4 bg-[var(--card-bg)] px-3 py-2 md:p-4 rounded-xl md:rounded-2xl shadow-sm border border-base-content/5 mb-0">
                 <div className="flex items-center gap-2 md:gap-3">
                   <h2 className="text-base md:text-xl font-bold m-0 text-base-content">
                     Overview
                   </h2>
                 </div>
                 
                 <div className="flex items-center gap-1.5 md:gap-3">
                    {(filterType !== 'all' || dateRange !== 'currentCycle' || recurringFilter !== 'all' || selectedCategory) && (
                      <Button variant="ghost" size="sm" onClick={handleResetFilters} className="text-xs h-8 px-2 md:h-10 md:px-3 text-base-content/70 hover:text-base-content">
                        <span className="md:hidden">Reset</span>
                        <span className="hidden md:inline">Clear all filters</span>
                      </Button>
                    )}
                    <Button 
                      variant="ghost" 
                      size="sm" 
                      onClick={() => setIsFilterDrawerOpen(true)} 
                      className={`relative h-8 md:h-10 px-2.5 md:px-4 text-xs md:text-sm rounded-lg md:rounded-xl transition-all border border-base-content/10 ${
                        (filterType !== 'all' || dateRange !== 'currentCycle' || recurringFilter !== 'all') 
                          ? 'bg-primary/5 text-primary border-primary/20 hover:bg-primary/10' 
                          : 'hover:bg-base-200'
                      }`}
                    >
                      <Filter size={14} className="mr-1.5 md:mr-2 md:w-4 md:h-4" />
                      Filters
                      {(filterType !== 'all' || dateRange !== 'currentCycle' || recurringFilter !== 'all') && (
                         <span className="absolute -top-1 -right-1 flex h-2.5 w-2.5 md:h-3 md:w-3">
                           <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-primary opacity-75"></span>
                           <span className="relative inline-flex rounded-full h-2.5 w-2.5 md:h-3 md:w-3 bg-primary"></span>
                         </span>
                      )}
                    </Button>
                 </div>
              </div>
            )}

            {/* Empty State */}
            {dateFilteredExpenses.length === 0 && (
              <div data-testid="empty-state" className="flex flex-col items-center justify-center py-8 px-4 md:py-12 md:px-6 text-center text-base-content/60 bg-base-100 border border-base-200 rounded-xl mt-2 md:mt-3">
                <div className="bg-base-200 p-3 md:p-4 rounded-full mb-3 md:mb-4">
                  <Inbox className="w-6 h-6 md:w-8 md:h-8" strokeWidth={1.5} />
                </div>
                <h3 className="text-base md:text-lg font-semibold text-base-content mb-1.5 md:mb-2">
                  No transactions found
                </h3>
                <p className="text-xs md:text-base max-w-xs mx-auto mb-4 md:mb-6">
                  There are no transactions for this period. Try selecting a different date range or add a new transaction.
                </p>
                <div className="flex flex-wrap items-center justify-center gap-2 md:gap-3">
                  <Button variant="secondary" onClick={() => setIsScanModalOpen(true)} data-testid="scan-bill-button-empty">
                    <ScanLine size={16} className="mr-1.5 md:mr-2 md:w-[18px] md:h-[18px]" />
                    Scan Bill
                  </Button>
                  <Button variant="primary" onClick={handleAddExpense} data-testid="add-expense-button-empty">
                    <Plus size={16} className="mr-1.5 md:mr-2 md:w-[18px] md:h-[18px]" />
                    Add Transaction
                  </Button>
                </div>
              </div>
            )}

            {/* Breakdown Section */}
            {dateFilteredExpenses.length > 0 && (
              <>
                <div className="grid grid-cols-1 gap-3.5 md:gap-8">
                  <div className="min-h-0 md:min-h-[400px]" data-testid="category-chart">
                    <CategoryBreakdown
                      expenses={recurringFilteredExpenses}
                      filterType={filterType}
                      selectedCategory={selectedCategory}
                      onCategorySelect={handleCategorySelect}
                    />
                  </div>
                </div>

                <div className="flex flex-col gap-2.5 md:gap-6" data-testid="expense-list-section">
                  <div className="flex items-center justify-between mb-1 md:mb-4">
                    <h2 className="text-base md:text-2xl font-bold m-0 text-base-content">
                      {getDateRangeLabel(dateRange, paydayConfig)}
                    </h2>
                    {selectedCategory && (
                      <Button variant="ghost" size="sm" onClick={clearCategoryFilter} className="text-xs h-7 md:h-8 px-2">
                        {selectedCategory} <X size={13} className="ml-1" />
                      </Button>
                    )}
                  </div>
                  <ExpenseList
                    expenses={visibleExpenses}
                    onEdit={handleEditExpense}
                    onDelete={deleteExpense}
                    onItemClick={handleViewExpense}
                  />
                  {hasMore ? (
                    <div
                      ref={loadMoreRef}
                      className="flex flex-col items-center justify-center gap-2 py-4 text-sm text-base-content/60"
                      data-testid="infinite-scroll-sentinel"
                    >
                      <span className="loading loading-spinner loading-sm text-primary"></span>
                      <span>
                        Showing {visibleExpenses.length} of {totalItems} transactions
                      </span>
                    </div>
                  ) : totalItems > PAGE_SIZE ? (
                    <p
                      className="text-center text-xs text-base-content/50 py-3 m-0"
                      data-testid="infinite-scroll-end"
                    >
                      Showing all {totalItems} transactions
                    </p>
                  ) : null}
                </div>
              </>
            )}
          </div>
        </main>


        {/* Mobile Bottom Navigation */}
        <BottomNav
          activePage="dashboard"
          onAddClick={handleAddExpense}
          onBudgetClick={() => setIsBudgetModalOpen(true)}
          onScanClick={() => setIsScanModalOpen(true)}
        />

        {/* Bill Scanner Modal */}
        <BillScannerModal
          isOpen={isScanModalOpen}
          onClose={() => setIsScanModalOpen(false)}
          onSubmit={handleScanSubmit}
          onSubmitBulk={async (items) => {
            await addExpensesBulk(items);
          }}
          existingExpenses={expenses}
        />

        {/* Budget Goals Modal */}
        <BudgetGoalsModal
          isOpen={isBudgetModalOpen}
          onClose={() => setIsBudgetModalOpen(false)}
          expenses={dateFilteredExpenses}
          expenseTarget={settings.expenseTarget}
          savingTarget={settings.savingTarget}
          currencySymbol={settings.currencySymbol}
        />

        {/* Transaction Details Modal */}
        <TransactionDetailsModal
          isOpen={!!viewingExpense}
          onClose={() => setViewingExpense(null)}
          expense={viewingExpense}
        />

        {/* Add/Edit Modal */}
        <Modal
          isOpen={isModalOpen}
          onClose={handleCancel}
          title={editingExpense ? 'Edit Transaction' : 'Add New Transaction'}
          size="md"
        >
          <ExpenseForm
            expense={editingExpense}
            onSubmit={handleSubmit}
            onCancel={handleCancel}
          />
        </Modal>

        {/* Filter Drawer */}
        <FilterDrawer
          isOpen={isFilterDrawerOpen}
          onClose={() => setIsFilterDrawerOpen(false)}
          dateRange={dateRange}
          setDateRange={setDateRange}
          filterType={filterType}
          setFilterType={setFilterType}
          recurringFilter={recurringFilter}
          setRecurringFilter={setRecurringFilter}
          expenses={expenses}
          paydayConfig={paydayConfig}
          onReset={handleResetFilters}
        />
      </div>
    </ProtectedRoute>
  );
}
