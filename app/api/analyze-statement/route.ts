import { NextRequest, NextResponse } from 'next/server';
import { GoogleGenAI, Type } from '@google/genai';
import { createClient } from '@/lib/supabase/server';
import { convertCurrency } from '@/lib/utils/exchangeRate';

export const maxDuration = 60;

const ALLOWED_MIME_TYPES = new Set([
    'image/jpeg',
    'image/png',
    'image/webp',
    'image/heic',
    'image/heif',
    'application/pdf',
]);

const EXTENSION_MIME_MAP: Record<string, string> = {
    jpg: 'image/jpeg',
    jpeg: 'image/jpeg',
    png: 'image/png',
    webp: 'image/webp',
    heic: 'image/heic',
    heif: 'image/heif',
    pdf: 'application/pdf',
};

const DEFAULT_EXPENSE_CATEGORIES = [
    'Food',
    'Groceries',
    'Coffee & Cafes',
    'Transport',
    'Housing & Rent',
    'Utilities & Telecom',
    'Subscriptions',
    'Bills',
    'Shopping',
    'Health',
    'Fitness & Sports',
    'Personal Care',
    'Entertainment',
    'Travel & Flights',
    'Education',
    'Insurance',
    'Gifts & Donations',
    'Pets',
    'Taxes & Fees',
    'Other',
];

const DEFAULT_INCOME_CATEGORIES = [
    'Salary',
    'Freelance',
    'Bonus',
    'Investments',
    'Rental Income',
    'Refund',
    'Gift',
    'Other',
];

const MAX_FILES = 6;
const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024;
const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const SKIP_DESCRIPTION_REGEX = /ödeme\s*-\s*te[sş]ekk[uü]r|önceki\s+dönem\s+bakiye|genel\s+toplam|dönem\s+borcu|asgari\s+ödeme|toplam[ıi]$/i;

function round2(n: number): number {
    return Math.round(n * 100) / 100;
}

function parseCategoryList(raw: FormDataEntryValue | null, fallback: string[]): string[] {
    if (typeof raw !== 'string' || !raw.trim()) return fallback;
    try {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
            const clean = parsed
                .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
                .map((item) => item.trim());
            if (clean.length > 0) return Array.from(new Set(clean));
        }
    } catch {
        // Ignore malformed JSON and fall back to defaults
    }
    return fallback;
}

function resolveMimeType(file: File): string | null {
    const normalized = file.type.toLowerCase().trim();
    if (ALLOWED_MIME_TYPES.has(normalized)) return normalized;
    if (!normalized || normalized === 'application/octet-stream') {
        const ext = file.name.split('.').pop()?.toLowerCase();
        if (ext && EXTENSION_MIME_MAP[ext]) {
            return EXTENSION_MIME_MAP[ext];
        }
    }
    return null;
}

function pickValidCategory(rawCategory: unknown, allowed: string[]): string {
    const candidate = typeof rawCategory === 'string' ? rawCategory.trim().toLowerCase() : '';
    const exactMatch = allowed.find((cat) => cat.toLowerCase() === candidate);
    if (exactMatch) return exactMatch;

    const otherFallback = allowed.find((cat) => cat.toLowerCase() === 'other');
    if (otherFallback) return otherFallback;

    return allowed[0];
}

interface RawStatementTransaction {
    date?: unknown;
    description?: unknown;
    amount?: unknown;
    currency?: unknown;
    category?: unknown;
    type?: unknown;
    installment?: unknown;
    isRefund?: unknown;
}

export async function POST(request: NextRequest) {
    try {
        const supabase = await createClient();
        const {
            data: { user },
        } = await supabase.auth.getUser();

        if (!user) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
        }

        const apiKey = process.env.GEMINI_API_KEY?.trim();
        if (!apiKey) {
            return NextResponse.json(
                {
                    error: 'GEMINI_API_KEY is not configured. Add your Google AI Studio API key to .env.local (and Vercel environment variables).',
                },
                { status: 503 }
            );
        }

        const formData = await request.formData();
        const entries = formData.getAll('files');
        const fallbackSingle = formData.get('file');
        const rawFiles = (entries.length > 0 ? entries : fallbackSingle ? [fallbackSingle] : []).filter(
            (entry): entry is File => entry instanceof File
        );

        if (rawFiles.length === 0) {
            return NextResponse.json(
                { error: 'Please upload at least one credit card statement image or PDF.' },
                { status: 400 }
            );
        }

        if (rawFiles.length > MAX_FILES) {
            return NextResponse.json(
                { error: `Please upload at most ${MAX_FILES} statement pages at once.` },
                { status: 400 }
            );
        }

        const fileParts: Array<{ inlineData: { mimeType: string; data: string } }> = [];
        for (const file of rawFiles) {
            if (file.size === 0) {
                return NextResponse.json({ error: 'One of the uploaded files is empty.' }, { status: 400 });
            }
            if (file.size > MAX_FILE_SIZE_BYTES) {
                return NextResponse.json(
                    { error: 'Each file must be smaller than 10 MB.' },
                    { status: 400 }
                );
            }
            const mimeType = resolveMimeType(file);
            if (!mimeType) {
                return NextResponse.json(
                    { error: 'Unsupported file type. Please upload JPEG, PNG, WebP, HEIC images, or PDF.' },
                    { status: 400 }
                );
            }
            const base64Data = Buffer.from(await file.arrayBuffer()).toString('base64');
            fileParts.push({ inlineData: { mimeType, data: base64Data } });
        }

        const expenseCategories = parseCategoryList(
            formData.get('expenseCategories'),
            DEFAULT_EXPENSE_CATEGORIES
        );
        const incomeCategories = parseCategoryList(
            formData.get('incomeCategories'),
            DEFAULT_INCOME_CATEGORIES
        );

        const rawCurrency = formData.get('currency');
        const appCurrency =
            typeof rawCurrency === 'string' && /^[A-Za-z]{3}$/.test(rawCurrency.trim())
                ? rawCurrency.trim().toUpperCase()
                : 'USD';

        const rawToday = formData.get('today');
        const today =
            typeof rawToday === 'string' && DATE_REGEX.test(rawToday.trim())
                ? rawToday.trim()
                : new Date().toISOString().split('T')[0];

        const prompt = [
            'Analyze this credit card statement (ekstre) and extract EVERY individual spending/purchase line item across ALL pages and ALL card sections (e.g. ASIL KART, SANAL KART, EK KART).',
            `Today's date is ${today}. The user's app currency is ${appCurrency}.`,
            `Allowed expense categories: ${expenseCategories.join(', ')}.`,
            `Allowed income categories: ${incomeCategories.join(', ')}.`,
            '',
            'STRICT EXTRACTION RULES:',
            '- Extract EVERY individual purchase/charge row from every card section. Do NOT skip any row, and do NOT merge distinct rows even if they have the same date and merchant (e.g., multiple Google YouTube Member or Spotify rows on the same day must each be their own entry).',
            '- SKIP all non-spending rows: previous balance ("Önceki Dönem Bakiyeniz", "Devreden Bakiye"), card bill payments ("Ödeme - Teşekkür Ederiz", "Ödeme", "EFT", "Havale", negative payment amounts like -34,715.09), section subtotals ("ASIL KART Toplamı", "SANAL KART Toplamı"), grand totals ("Genel Toplam", "Dönem Borcu", "Asgari Ödeme"), summary tables ("Hesap Özetiniz"), and "ParaPuan" / bonus points columns.',
            '- Do NOT create separate transactions for order-code sub-lines ("Bu alışverişinizin sipariş kodu: ...") or installment interest/tax breakdown lines ("(Ana Para: ... Faiz: ... Bsmv: ... Kkdf: ...)"). Use the main row Tutar column value (e.g. 963.78, not 924.70).',
            '- If a merchant description mentions a foreign currency in parentheses (e.g. "ANTHROPIC* CLAUDE SUB (EUR 22.50)" with Tutar = 1,335.35 on a TL statement), extract the BILLED Tutar amount (1335.35) in the statement billing currency (TRY), NOT the parenthetical memo amount.',
            '- Convert both comma-thousand/dot-decimal (1,250.50) and dot-thousand/comma-decimal (1.250,50) numbers into standard positive JSON numbers (no currency symbols or separators).',
            `- Convert DD/MM/YYYY dates (e.g. 18/11/2026) to YYYY-MM-DD (2026-11-18). If a date is missing or later than ${today}, use ${today}.`,
            '- Keep merchant/description concise and clean (e.g. "TKPAY / AJET", "ÖZEL AVİCENNA HAST", "ANTHROPIC* CLAUDE SUB (EUR 22.50)"). Do NOT include order codes.',
            '- Put the installment progress from the "Taksit" column into the installment field (e.g. "6/6", "4/6", "3/4"), or "" if none.',
            '- Set type to "expense" for charges/purchases. Set type to "income" and isRefund to true ONLY for explicit merchant refunds/credits (never for card bill payments).',
            '- Pick category strictly from the allowed list matching the chosen type.',
            '- Detect statementCurrency as the 3-letter ISO code of the statement billing currency (e.g. "TRY" for Turkish "TL Hesap Ekstresi").',
            '- Set statementTotal to the printed grand total ("Genel Toplam - TL Hesap Ekstresi" or "Dönem Borcu") as a positive number, or 0 if not visible.',
            '- Set statementDate to the statement closing/issue date if visible, otherwise the latest transaction date in YYYY-MM-DD format.',
            '- Set cardName to the bank/card header if visible (e.g. "QNB Kredi Kartı"), otherwise "".',
        ].join('\n');

        const ai = new GoogleGenAI({ apiKey });
        const model = process.env.GEMINI_MODEL?.trim() || 'gemini-3.5-flash';

        const response = await ai.models.generateContent({
            model,
            contents: [
                {
                    role: 'user',
                    parts: [...fileParts, { text: prompt }],
                },
            ],
            config: {
                responseMimeType: 'application/json',
                responseSchema: {
                    type: Type.OBJECT,
                    properties: {
                        cardName: { type: Type.STRING },
                        statementCurrency: { type: Type.STRING },
                        statementDate: { type: Type.STRING },
                        statementTotal: { type: Type.NUMBER },
                        transactions: {
                            type: Type.ARRAY,
                            items: {
                                type: Type.OBJECT,
                                properties: {
                                    date: { type: Type.STRING },
                                    description: { type: Type.STRING },
                                    amount: { type: Type.NUMBER },
                                    currency: { type: Type.STRING },
                                    category: { type: Type.STRING },
                                    type: { type: Type.STRING, enum: ['expense', 'income'] },
                                    installment: { type: Type.STRING },
                                    isRefund: { type: Type.BOOLEAN },
                                },
                                required: [
                                    'date',
                                    'description',
                                    'amount',
                                    'currency',
                                    'category',
                                    'type',
                                    'installment',
                                    'isRefund',
                                ],
                            },
                        },
                    },
                    required: [
                        'cardName',
                        'statementCurrency',
                        'statementDate',
                        'statementTotal',
                        'transactions',
                    ],
                },
            },
        });

        const rawText = response.text?.trim();
        if (!rawText) {
            return NextResponse.json(
                { error: 'Gemini returned an empty response. Please try again.' },
                { status: 502 }
            );
        }

        let parsed: Record<string, unknown>;
        try {
            parsed = JSON.parse(rawText);
        } catch {
            return NextResponse.json(
                { error: 'Could not parse the AI response. Please try again.' },
                { status: 502 }
            );
        }

        const rawStatementCurrency =
            typeof parsed.statementCurrency === 'string'
                ? parsed.statementCurrency.trim().toUpperCase().slice(0, 3)
                : '';
        const statementCurrency = /^[A-Z]{3}$/.test(rawStatementCurrency)
            ? rawStatementCurrency
            : appCurrency;

        const cardName = typeof parsed.cardName === 'string' ? parsed.cardName.trim().slice(0, 80) : '';
        const statementTotalNum = Number(parsed.statementTotal);
        const statementTotal =
            Number.isFinite(statementTotalNum) && statementTotalNum > 0
                ? round2(statementTotalNum)
                : 0;

        const rawTransactions = Array.isArray(parsed.transactions)
            ? (parsed.transactions as RawStatementTransaction[])
            : [];

        const cleaned = rawTransactions
            .map((tx) => {
                const rawDesc =
                    typeof tx.description === 'string' ? tx.description.trim() : '';
                const rawAmt = round2(Number(tx.amount));
                if (!Number.isFinite(rawAmt) || rawAmt <= 0) return null;
                if (SKIP_DESCRIPTION_REGEX.test(rawDesc)) return null;

                const installment =
                    typeof tx.installment === 'string' ? tx.installment.trim() : '';
                const description =
                    installment && !rawDesc.toLowerCase().includes(installment.toLowerCase())
                        ? `${rawDesc} (${installment} Taksit)`.slice(0, 200)
                        : rawDesc.slice(0, 200);

                const type: 'expense' | 'income' = tx.type === 'income' ? 'income' : 'expense';
                const allowed = type === 'income' ? incomeCategories : expenseCategories;
                const category = pickValidCategory(tx.category, allowed);

                const rawDate = typeof tx.date === 'string' ? tx.date.trim() : '';
                const date = DATE_REGEX.test(rawDate) && rawDate <= today ? rawDate : today;

                const rawTxCurr =
                    typeof tx.currency === 'string'
                        ? tx.currency.trim().toUpperCase().slice(0, 3)
                        : '';
                const txCurrency = /^[A-Z]{3}$/.test(rawTxCurr) ? rawTxCurr : statementCurrency;

                return {
                    date,
                    description,
                    rawAmount: rawAmt,
                    txCurrency,
                    category,
                    type,
                    installment,
                    isRefund: Boolean(tx.isRefund),
                };
            })
            .filter((tx): tx is NonNullable<typeof tx> => tx !== null);

        if (cleaned.length === 0) {
            return NextResponse.json(
                { error: 'No spending transactions were found in this statement. Please try a clearer image or PDF.' },
                { status: 422 }
            );
        }

        // Compute statementDate (valid <= today, else latest transaction date)
        const maxTxDate = cleaned.reduce(
            (latest, tx) => (tx.date > latest ? tx.date : latest),
            cleaned[0].date
        );
        const rawStmtDate = typeof parsed.statementDate === 'string' ? parsed.statementDate.trim() : '';
        const statementDate =
            DATE_REGEX.test(rawStmtDate) && rawStmtDate <= today ? rawStmtDate : maxTxDate;

        // Deduplicate unique (currency, date) pairs and fetch FX rates in parallel
        const uniquePairs = new Map<string, { from: string; date: string }>();
        for (const tx of cleaned) {
            if (tx.txCurrency !== appCurrency) {
                const key = `${tx.txCurrency}|${tx.date}`;
                if (!uniquePairs.has(key)) {
                    uniquePairs.set(key, { from: tx.txCurrency, date: tx.date });
                }
            }
        }

        const rateMap = new Map<string, number>();
        await Promise.all(
            Array.from(uniquePairs.entries()).map(async ([key, { from, date }]) => {
                const conversion = await convertCurrency(1, from, appCurrency, date);
                if (conversion && Number.isFinite(conversion.rate) && conversion.rate > 0) {
                    rateMap.set(key, conversion.rate);
                }
            })
        );

        const transactions = cleaned.map((tx, index) => {
            if (tx.txCurrency !== appCurrency) {
                const key = `${tx.txCurrency}|${tx.date}`;
                const rate = rateMap.get(key);
                if (rate != null) {
                    return {
                        id: `stmt-${index}`,
                        date: tx.date,
                        description: tx.description,
                        amount: round2(tx.rawAmount * rate),
                        originalAmount: tx.rawAmount,
                        originalCurrency: tx.txCurrency,
                        exchangeRate: rate,
                        conversionFailed: false,
                        category: tx.category,
                        type: tx.type,
                        installment: tx.installment,
                        isRefund: tx.isRefund,
                    };
                }
                return {
                    id: `stmt-${index}`,
                    date: tx.date,
                    description: tx.description,
                    amount: tx.rawAmount,
                    originalAmount: tx.rawAmount,
                    originalCurrency: tx.txCurrency,
                    exchangeRate: null,
                    conversionFailed: true,
                    category: tx.category,
                    type: tx.type,
                    installment: tx.installment,
                    isRefund: tx.isRefund,
                };
            }

            return {
                id: `stmt-${index}`,
                date: tx.date,
                description: tx.description,
                amount: tx.rawAmount,
                originalAmount: null,
                originalCurrency: null,
                exchangeRate: null,
                conversionFailed: false,
                category: tx.category,
                type: tx.type,
                installment: tx.installment,
                isRefund: tx.isRefund,
            };
        });

        const extractedOriginalTotal = round2(
            cleaned
                .filter((tx) => tx.txCurrency === statementCurrency && tx.type === 'expense')
                .reduce((sum, tx) => sum + tx.rawAmount, 0)
        );
        const extractedConvertedTotal = round2(
            transactions
                .filter((tx) => tx.type === 'expense')
                .reduce((sum, tx) => sum + tx.amount, 0)
        );

        return NextResponse.json({
            data: {
                cardName,
                statementCurrency,
                statementDate,
                statementTotal,
                extractedOriginalTotal,
                extractedConvertedTotal,
                transactions,
            },
        });
    } catch (error) {
        console.error('Error analyzing statement:', error);
        const message =
            error instanceof Error && error.message
                ? error.message
                : 'Failed to analyze statement. Please try again.';
        const safeMessage = process.env.GEMINI_API_KEY
            ? message.replaceAll(process.env.GEMINI_API_KEY, '[REDACTED]')
            : message;
        return NextResponse.json({ error: safeMessage }, { status: 500 });
    }
}
