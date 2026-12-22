export interface ConversionResult {
    convertedAmount: number;
    rate: number;
    rateDate: string;
    provider: 'same' | 'frankfurter' | 'open-er-api';
}

const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

async function fetchFrankfurterRate(
    from: string,
    to: string,
    date?: string
): Promise<{ rate: number; rateDate: string } | null> {
    const urls: string[] = [];
    if (date && DATE_REGEX.test(date)) {
        urls.push(
            `https://api.frankfurter.dev/v1/${encodeURIComponent(date)}?base=${encodeURIComponent(from)}&symbols=${encodeURIComponent(to)}`
        );
    }
    urls.push(
        `https://api.frankfurter.dev/v1/latest?base=${encodeURIComponent(from)}&symbols=${encodeURIComponent(to)}`
    );

    for (const url of urls) {
        try {
            const response = await fetch(url, {
                signal: AbortSignal.timeout(5000),
                cache: 'no-store',
            });
            if (!response.ok) continue;

            const data = await response.json();
            const rate = Number(data?.rates?.[to]);
            if (Number.isFinite(rate) && rate > 0) {
                return {
                    rate,
                    rateDate: typeof data?.date === 'string' ? data.date : date || '',
                };
            }
        } catch {
            // Try next URL / fallback provider
        }
    }

    return null;
}

async function fetchOpenErApiRate(
    from: string,
    to: string
): Promise<{ rate: number; rateDate: string } | null> {
    try {
        const response = await fetch(
            `https://open.er-api.com/v6/latest/${encodeURIComponent(from)}`,
            {
                signal: AbortSignal.timeout(5000),
                cache: 'no-store',
            }
        );
        if (!response.ok) return null;

        const data = await response.json();
        if (data?.result !== 'success') return null;

        const rate = Number(data?.rates?.[to]);
        if (Number.isFinite(rate) && rate > 0) {
            return { rate, rateDate: '' };
        }
    } catch {
        // Return null below
    }

    return null;
}

/**
 * Converts an amount from one 3-letter ISO currency to another using live/historical FX rates.
 * Uses Frankfurter (ECB rates) first, then falls back to ExchangeRate-API open endpoint.
 */
export async function convertCurrency(
    amount: number,
    fromCurrency: string,
    toCurrency: string,
    date?: string
): Promise<ConversionResult | null> {
    const from = fromCurrency.trim().toUpperCase();
    const to = toCurrency.trim().toUpperCase();

    if (!from || !to || !Number.isFinite(amount) || amount <= 0) {
        return null;
    }

    if (from === to) {
        return {
            convertedAmount: Math.round(amount * 100) / 100,
            rate: 1,
            rateDate: date || '',
            provider: 'same',
        };
    }

    const frankfurter = await fetchFrankfurterRate(from, to, date);
    if (frankfurter) {
        return {
            convertedAmount: Math.round(amount * frankfurter.rate * 100) / 100,
            rate: frankfurter.rate,
            rateDate: frankfurter.rateDate,
            provider: 'frankfurter',
        };
    }

    const openEr = await fetchOpenErApiRate(from, to);
    if (openEr) {
        return {
            convertedAmount: Math.round(amount * openEr.rate * 100) / 100,
            rate: openEr.rate,
            rateDate: openEr.rateDate,
            provider: 'open-er-api',
        };
    }

    return null;
}
