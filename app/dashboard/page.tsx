// Main Expense Tracker Page

'use client';

import React, { useState, useMemo, useEffect, useRef } from 'react';
import { Expense, ExpenseFormData, DateRangePreset } from '@/lib/types';
import { useExpenses } from '@/lib/hooks/useExpenses';
import { filterExpensesByDateRange } from '@/lib/utils/dateFilters';
import { getDateRangeLabel } from '@/lib/utils/monthFilters';
import { formatCurrency } from '@/lib/utils/formatting';
import ProtectedRoute from '@/components/auth/ProtectedRoute';
import ExpenseList from '@/components/expenses/ExpenseList';
import ExpenseForm from '@/components/expenses/ExpenseForm';
import BillScannerModal from '@/components/expenses/BillScannerModal';

import SummaryStrip from '@/components/dashboard/SummaryStrip';
import DashboardSkeleton from '@/components/dashboard/DashboardSkeleton';
import CategoryBreakdown from '@/components/dashboard/CategoryBreakdown';
import FilterDrawer from '@/components/dashboard/FilterDrawer';
import { RecurringFilterType } from '@/components/dashboard/RecurringFilter';
import Modal from '@/components/ui/Modal';
import ConfirmDialog from '@/components/ui/ConfirmDialog';
import Button from '@/components/ui/Button';
import BottomNav from '@/components/ui/BottomNav';
import ThemeToggle from '@/components/ui/ThemeToggle';
import BudgetGoalsModal from '@/components/dashboard/BudgetGoalsModal';
import TransactionDetailsModal from '@/components/dashboard/TransactionDetailsModal';
import { Plus, Settings, Inbox, X, Target, SlidersHorizontal, ScanLine, Search } from 'lucide-react';
import Link from 'next/link';
import Image from 'next/image';
import { useSettingsContext } from '@/lib/context/SettingsContext';
import { usePaydayContext } from '@/lib/context/PaydayContext';

const PAGE_SIZE = 15;

const QUICK_PERIODS: { value: DateRangePreset; label: string }[] = [
  { value: 'currentCycle', label: 'Cycle' },
  { value: 'thisMonth', label: 'This month' },
  { value: 'all', label: 'All' },
];

export default function Home() {
  const { expenses, addExpense, addExpensesBulk, addRecurringTransaction, updateExpense, deleteExpense, isLoading } = useExpenses();
  const { settings } = useSettingsContext();
  const { paydayConfig } = usePaydayContext();

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isScanModalOpen, setIsScanModalOpen] = useState(false);
  const [isBudgetModalOpen, setIsBudgetModalOpen] = useState(false);
  const [viewingExpense, setViewingExpense] = useState<Expense | null>(null);
  const [editingExpense, setEditingExpense] = useState<Expense | undefined>(undefined);
  const [deletingExpense, setDeletingExpense] = useState<Expense | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [dateRange, setDateRange] = useState<DateRangePreset>('currentCycle');
  const [filterType, setFilterType] = useState<'all' | 'expense' | 'income'>('all');
  const [recurringFilter, setRecurringFilter] = useState<RecurringFilterType>('all');
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [isFilterDrawerOpen, setIsFilterDrawerOpen] = useState(false);

  const handleResetFilters = () => {
    setDateRange('currentCycle');
    setFilterType('all');
    setRecurringFilter('all');
    setSelectedCategory(null);
    setSearchQuery('');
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

  // 1. Filter by Date (Base for SummaryStrip & everything else)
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

  // 3. Filter by Recurring
  const recurringFilteredExpenses = useMemo(() => {
    if (recurringFilter === 'all') return typeFilteredExpenses;
    if (recurringFilter === 'recurring') return typeFilteredExpenses.filter(t => t.isRecurring);
    if (recurringFilter === 'non-recurring') return typeFilteredExpenses.filter(t => !t.isRecurring);
    return typeFilteredExpenses;
  }, [typeFilteredExpenses, recurringFilter]);

  // 4. Filter by Category
  const categoryFilteredExpenses = useMemo(() => {
    if (!selectedCategory) return recurringFilteredExpenses;

    if (filterType === 'all') {
      if (selectedCategory === 'Expense') return recurringFilteredExpenses.filter(t => t.type === 'expense');
      if (selectedCategory === 'Income') return recurringFilteredExpenses.filter(t => t.type === 'income');
    }

    return recurringFilteredExpenses.filter(t => t.category === selectedCategory);
  }, [recurringFilteredExpenses, selectedCategory, filterType]);

  // 5. Filter by Search Query
  const searchedExpenses = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return categoryFilteredExpenses;

    return categoryFilteredExpenses.filter((t) => {
      const desc = (t.description || '').toLowerCase();
      const cat = (t.category || '').toLowerCase();
      const origCurr = (t.originalCurrency || '').toLowerCase();
      const amt = t.amount.toFixed(2);
      const origAmt = t.originalAmount != null ? String(t.originalAmount) : '';
      return (
        desc.includes(q) ||
        cat.includes(q) ||
        origCurr.includes(q) ||
        amt.includes(q) ||
        origAmt.includes(q)
      );
    });
  }, [categoryFilteredExpenses, searchQuery]);

  // 6. Infinite Scroll Logic
  const totalItems = searchedExpenses.length;
  const visibleExpenses = useMemo(() => {
    return searchedExpenses.slice(0, visibleCount);
  }, [searchedExpenses, visibleCount]);
  const hasMore = visibleCount < totalItems;

  // Reset visible count when filters or search change
  useEffect(() => {
    setVisibleCount(PAGE_SIZE);
  }, [dateRange, filterType, recurringFilter, selectedCategory, searchQuery]);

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

  const hasNonDefaultFilters =
    filterType !== 'all' ||
    dateRange !== 'currentCycle' ||
    recurringFilter !== 'all' ||
    selectedCategory !== null ||
    searchQuery.trim().length > 0;

  const hasAdvancedFilterActive =
    recurringFilter !== 'all' ||
    (dateRange !== 'currentCycle' && dateRange !== 'thisMonth' && dateRange !== 'all');

  const handleCategorySelect = (category: string | null) => {
    setSelectedCategory(category);
  };

  const clearCategoryFilter = () => setSelectedCategory(null);

  const handleAddExpense = () => {
    setEditingExpense(undefined);
    setIsModalOpen(true);
  };

  const handleEditExpense = (expense: Expense) => {
    setViewingExpense(null);
    setEditingExpense(expense);
    setIsModalOpen(true);
  };

  const handleRequestDeleteById = (id: string) => {
    const target = expenses.find((e) => e.id === id) || null;
    if (target) {
      setDeletingExpense(target);
    }
  };

  const handleRequestDeleteExpense = (expense: Expense) => {
    setDeletingExpense(expense);
  };

  const handleConfirmDelete = async () => {
    if (!deletingExpense || isDeleting) return;
    setIsDeleting(true);
    try {
      await deleteExpense(deletingExpense.id);
      if (viewingExpense?.id === deletingExpense.id) {
        setViewingExpense(null);
      }
      setDeletingExpense(null);
    } finally {
      setIsDeleting(false);
    }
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
    return <DashboardSkeleton />;
  }

  return (
    <ProtectedRoute>
      <div className="min-h-screen flex flex-col bg-base-100">
        <header className="bg-[var(--card-bg)]/90 backdrop-blur-md border-b border-[var(--border-color)] py-2 md:py-3 sticky top-0 z-50">
          <div className="w-full max-w-6xl mx-auto px-3 md:px-8 flex justify-between items-center gap-3">
            <Link href="/dashboard" className="flex items-center gap-2 md:gap-2.5 text-base-content hover:text-base-content">
              <Image src="/logo.png" alt="Bibudget Logo" width={28} height={28} className="w-6 h-6 md:w-7 md:h-7 rounded-md" priority />
              <h1 className="text-lg md:text-xl font-extrabold tracking-tight m-0 text-base-content">
                Bibudget
              </h1>
            </Link>

            <div className="flex items-center gap-1.5 md:gap-2">
              <ThemeToggle />

              {/* Desktop Navigation */}
              <div className="hidden md:flex items-center gap-2 ml-1">
                <Button variant="ghost" size="sm" onClick={() => setIsBudgetModalOpen(true)} className="h-9 px-3 text-base-content/75 hover:text-base-content">
                  <Target size={16} />
                  Budget
                </Button>
                <Link href="/settings">
                  <Button variant="ghost" size="sm" className="h-9 px-3 text-base-content/75 hover:text-base-content">
                    <Settings size={16} />
                    Settings
                  </Button>
                </Link>
                <Button variant="secondary" size="sm" onClick={() => setIsScanModalOpen(true)} data-testid="scan-bill-button" className="h-9 px-3.5">
                  <ScanLine size={16} />
                  Scan Bill
                </Button>
                <Button onClick={handleAddExpense} variant="primary" size="sm" data-testid="add-expense-button" className="h-9 px-3.5">
                  <Plus size={16} />
                  Add
                </Button>
              </div>
            </div>
          </div>
        </header>

        <main className="flex-1 py-3 md:py-6" style={{ paddingBottom: 'calc(68px + env(safe-area-inset-bottom, 0px))' }}>
          <div className="w-full max-w-6xl mx-auto px-3 md:px-8 flex flex-col gap-3.5 md:gap-5">

            {/* At-a-glance Summary Strip */}
            {expenses.length > 0 && (
              <SummaryStrip
                expenses={dateFilteredExpenses}
                filterType={filterType}
                onFilterTypeChange={setFilterType}
                currencySymbol={settings.currencySymbol}
                expenseTarget={settings.expenseTarget}
                onBudgetClick={() => setIsBudgetModalOpen(true)}
              />
            )}

            {/* Inline Quick Controls Row */}
            {expenses.length > 0 && (
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div
                  className="inline-flex items-center p-0.5 rounded-xl bg-base-200/80 border border-[var(--border-color)]"
                  role="group"
                  aria-label="Quick date range"
                >
                  {QUICK_PERIODS.map((period) => {
                    const isActive = dateRange === period.value;
                    return (
                      <button
                        key={period.value}
                        type="button"
                        onClick={() => setDateRange(period.value)}
                        className={`px-2.5 md:px-3.5 py-1.5 rounded-[10px] text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                          isActive
                            ? 'bg-[var(--card-bg)] text-base-content font-semibold border border-[var(--border-color)]'
                            : 'text-base-content/60 hover:text-base-content border border-transparent'
                        }`}
                        data-testid={`quick-period-${period.value}`}
                        aria-pressed={isActive}
                      >
                        {period.label}
                      </button>
                    );
                  })}
                </div>

                <div className="flex items-center gap-1.5">
                  {hasNonDefaultFilters && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={handleResetFilters}
                      className="text-xs h-8 px-2.5 text-base-content/65 hover:text-base-content"
                    >
                      Reset
                    </Button>
                  )}
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setIsFilterDrawerOpen(true)}
                    className={`relative h-8 px-2.5 md:px-3 text-xs rounded-xl border transition-colors ${
                      hasAdvancedFilterActive || filterType !== 'all'
                        ? 'bg-primary/8 text-primary border-primary/25 hover:bg-primary/12'
                        : 'bg-[var(--card-bg)] border-[var(--border-color)] text-base-content/80 hover:bg-base-200/70'
                    }`}
                  >
                    <SlidersHorizontal size={13} className="mr-1.5" />
                    Filters
                    {hasAdvancedFilterActive && (
                      <span
                        className="ml-1.5 inline-block w-1.5 h-1.5 rounded-full bg-primary"
                        aria-hidden="true"
                      />
                    )}
                  </Button>
                </div>
              </div>
            )}

            {/* Truly Empty Period State */}
            {dateFilteredExpenses.length === 0 && (
              <div data-testid="empty-state" className="flex flex-col items-center justify-center py-10 px-4 md:py-14 md:px-6 text-center text-base-content/60 bg-[var(--card-bg)] border border-[var(--border-color)] rounded-2xl">
                <div className="bg-base-200 w-12 h-12 rounded-2xl flex items-center justify-center mb-3 text-base-content/50">
                  <Inbox size={22} strokeWidth={1.7} />
                </div>
                <h3 className="text-base md:text-lg font-semibold text-base-content mb-1">
                  No transactions in this period
                </h3>
                <p className="text-xs md:text-sm max-w-xs mx-auto mb-5 text-base-content/60">
                  Switch to a different date range, scan a receipt, or add a transaction manually.
                </p>
                <div className="flex flex-wrap items-center justify-center gap-2">
                  <Button variant="secondary" onClick={() => setIsScanModalOpen(true)} data-testid="scan-bill-button-empty">
                    <ScanLine size={16} />
                    Scan Bill
                  </Button>
                  <Button variant="primary" onClick={handleAddExpense} data-testid="add-expense-button-empty">
                    <Plus size={16} />
                    Add Transaction
                  </Button>
                </div>
              </div>
            )}

            {/* Main 12-Column Responsive Split */}
            {dateFilteredExpenses.length > 0 && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-6 items-start">
                {/* Left Column: Breakdown Chart */}
                <div className="lg:col-span-5 lg:sticky lg:top-20" data-testid="category-chart">
                  <CategoryBreakdown
                    expenses={recurringFilteredExpenses}
                    filterType={filterType}
                    selectedCategory={selectedCategory}
                    onCategorySelect={handleCategorySelect}
                  />
                </div>

                {/* Right Column: Search & Date-Grouped Ledger */}
                <div className="lg:col-span-7 flex flex-col gap-2.5 md:gap-3.5" data-testid="expense-list-section">
                  <div className="flex items-center justify-between gap-2 px-0.5">
                    <div className="flex items-center gap-2 min-w-0">
                      <h2 className="text-sm md:text-base font-bold m-0 text-base-content truncate tracking-tight">
                        {getDateRangeLabel(dateRange, paydayConfig)}
                      </h2>
                      <span className="text-[11px] font-medium px-1.5 py-0.5 rounded-md bg-base-200 text-base-content/65 tabular-nums shrink-0">
                        {totalItems}
                      </span>
                    </div>
                    {selectedCategory && (
                      <button
                        type="button"
                        onClick={clearCategoryFilter}
                        className="inline-flex items-center gap-1 text-xs font-medium px-2 py-1 rounded-lg bg-primary/10 text-primary hover:bg-primary/15 transition-colors cursor-pointer shrink-0"
                      >
                        {selectedCategory}
                        <X size={12} />
                      </button>
                    )}
                  </div>

                  {/* Live Search Input */}
                  <div className="relative">
                    <Search
                      size={15}
                      className="absolute left-3 top-1/2 -translate-y-1/2 text-base-content/45 pointer-events-none"
                      aria-hidden="true"
                    />
                    <input
                      type="search"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Search merchant, category, or note..."
                      aria-label="Search transactions"
                      className="w-full h-9 md:h-10 pl-9 pr-9 rounded-xl bg-[var(--card-bg)] border border-[var(--border-color)] text-base md:text-sm text-base-content placeholder:text-base-content/45 focus:outline-none focus:border-primary transition-colors"
                      data-testid="transaction-search-input"
                    />
                    {searchQuery && (
                      <button
                        type="button"
                        onClick={() => setSearchQuery('')}
                        aria-label="Clear search"
                        className="absolute right-2 top-1/2 -translate-y-1/2 p-1 rounded-md text-base-content/50 hover:text-base-content hover:bg-base-200 cursor-pointer"
                        data-testid="transaction-search-clear"
                      >
                        <X size={14} />
                      </button>
                    )}
                  </div>

                  {/* Filtered Empty State vs Ledger */}
                  {searchedExpenses.length === 0 ? (
                    <div
                      className="flex flex-col items-center justify-center py-8 px-4 text-center bg-[var(--card-bg)] border border-[var(--border-color)] rounded-2xl"
                      data-testid="search-empty-state"
                    >
                      <p className="text-sm font-semibold text-base-content mb-1">
                        No matching transactions
                      </p>
                      <p className="text-xs text-base-content/60 mb-3.5">
                        Try a different search term or reset your active filters.
                      </p>
                      <Button variant="secondary" size="sm" onClick={handleResetFilters}>
                        Clear filters
                      </Button>
                    </div>
                  ) : (
                    <>
                      <ExpenseList
                        expenses={visibleExpenses}
                        onEdit={handleEditExpense}
                        onDelete={handleRequestDeleteById}
                        onItemClick={handleViewExpense}
                      />
                      {hasMore ? (
                        <div
                          ref={loadMoreRef}
                          className="flex items-center justify-center gap-2 py-3 text-xs text-base-content/55 tabular-nums"
                          data-testid="infinite-scroll-sentinel"
                        >
                          <span className="loading loading-spinner loading-xs text-primary" />
                          <span>
                            Showing {visibleExpenses.length} of {totalItems}
                          </span>
                        </div>
                      ) : totalItems > PAGE_SIZE ? (
                        <p
                          className="text-center text-xs text-base-content/45 py-2 m-0 tabular-nums"
                          data-testid="infinite-scroll-end"
                        >
                          All {totalItems} transactions loaded
                        </p>
                      ) : null}
                    </>
                  )}
                </div>
              </div>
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
          onEdit={handleEditExpense}
          onDelete={handleRequestDeleteExpense}
        />

        {/* Safe Delete Confirmation Dialog */}
        <ConfirmDialog
          isOpen={!!deletingExpense}
          title="Delete transaction?"
          message="This removes the transaction from your ledger. If it has a receipt attached, it will only be deleted when no other transaction uses it."
          detail={
            deletingExpense
              ? `${deletingExpense.description?.trim() || deletingExpense.category} · ${
                  deletingExpense.type === 'income' ? '+' : '-'
                }${formatCurrency(deletingExpense.amount, settings.currencySymbol)}`
              : undefined
          }
          confirmLabel="Delete"
          variant="danger"
          isLoading={isDeleting}
          onConfirm={handleConfirmDelete}
          onCancel={() => !isDeleting && setDeletingExpense(null)}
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
