// Formatting utility functions

/**
 * Format a number as currency
 * Uses the currency from settings if available, otherwise defaults to USD
 */
export function formatCurrency(amount: number, currencySymbol: string = '$'): string {
    return `${currencySymbol}${amount.toFixed(2).replace(/\d(?=(\d{3})+\.)/g, '$&,')}`;
}

/**
 * Format an original foreign-currency amount cleanly (omitting ".00" for whole numbers).
 */
export function formatOriginalAmount(amount: number): string {
    if (Math.abs(amount - Math.round(amount)) < 1e-9) {
        return Math.round(amount).toLocaleString('en-US');
    }
    return amount.toLocaleString('en-US', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    });
}

/**
 * Format a date string to a readable format
 */
export function formatDate(dateString: string): string {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
    });
}

/**
 * Format a date string to a short format (MMM DD)
 */
export function formatDateShort(dateString: string): string {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
    });
}

/**
 * Format a number as a percentage
 */
export function formatPercentage(value: number): string {
    return `${value.toFixed(1)}%`;
}

/**
 * Parse an amount string and return a valid number or null
 */
export function parseAmount(value: string): number | null {
    const cleaned = value.replace(/[^0-9.]/g, '');
    const parsed = parseFloat(cleaned);

    if (isNaN(parsed) || parsed <= 0) {
        return null;
    }

    // Round to 2 decimal places
    return Math.round(parsed * 100) / 100;
}

/**
 * Format a date object or string according to the specified format string
 * Supported formats: 'MM/dd/yyyy', 'dd/MM/yyyy', 'yyyy-MM-dd'
 */
export function formatDateDynamic(dateInput: string | Date, formatStr: string): string {
    const date = typeof dateInput === 'string' ? new Date(dateInput) : dateInput;

    // Handle invalid dates
    if (isNaN(date.getTime())) return dateInput.toString();

    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');

    if (formatStr === 'dd/MM/yyyy') {
        return `${d}/${m}/${y}`;
    }

    if (formatStr === 'yyyy-MM-dd') {
        return `${y}-${m}-${d}`;
    }

    // Default to MM/dd/yyyy
    return `${m}/${d}/${y}`;
}
