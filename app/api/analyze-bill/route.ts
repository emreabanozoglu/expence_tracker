import { NextRequest, NextResponse } from 'next/server';
import { GoogleGenAI, Type } from '@google/genai';
import { createClient } from '@/lib/supabase/server';
import { convertCurrency } from '@/lib/utils/exchangeRate';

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

const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024;
const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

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

    const billsFallback = allowed.find((cat) => cat.toLowerCase() === 'bills');
    if (billsFallback) return billsFallback;

    const otherFallback = allowed.find((cat) => cat.toLowerCase() === 'other');
    if (otherFallback) return otherFallback;

    return allowed[0];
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
        const fileEntry = formData.get('file');

        if (!(fileEntry instanceof File)) {
            return NextResponse.json({ error: 'Please upload a bill image or PDF.' }, { status: 400 });
        }

        if (fileEntry.size === 0) {
            return NextResponse.json({ error: 'The uploaded file is empty.' }, { status: 400 });
        }

        if (fileEntry.size > MAX_FILE_SIZE_BYTES) {
            return NextResponse.json(
                { error: 'File is too large. Please upload a file smaller than 10 MB.' },
                { status: 400 }
            );
        }

        const mimeType = resolveMimeType(fileEntry);
        if (!mimeType) {
            return NextResponse.json(
                { error: 'Unsupported file type. Please upload a JPEG, PNG, WebP, HEIC image, or PDF.' },
                { status: 400 }
            );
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
        const currency =
            typeof rawCurrency === 'string' && /^[A-Za-z]{3}$/.test(rawCurrency.trim())
                ? rawCurrency.trim().toUpperCase()
                : 'USD';

        const rawToday = formData.get('today');
        const today =
            typeof rawToday === 'string' && DATE_REGEX.test(rawToday.trim())
                ? rawToday.trim()
                : new Date().toISOString().split('T')[0];

        const base64Data = Buffer.from(await fileEntry.arrayBuffer()).toString('base64');

        const prompt = [
            'Analyze this bill, receipt, invoice, or banking screenshot and extract a single financial transaction record.',
            `Today's date is ${today}. The user's app currency is ${currency}.`,
            `Allowed expense categories: ${expenseCategories.join(', ')}.`,
            `Allowed income categories: ${incomeCategories.join(', ')}.`,
            'Rules:',
            '- Extract the exact original final total amount shown on the bill as a positive decimal number (no currency symbols or thousands separators). Do NOT convert currencies yourself.',
            '- Set type to "expense" for bills, receipts, invoices, and outgoing charges. Set type to "income" only if it is clearly a salary, refund, or incoming transfer.',
            '- Pick category strictly from the allowed list matching the chosen type.',
            '- Write a concise description (merchant/provider + brief item or bill summary, max 150 chars, in the language of the bill or English).',
            `- Extract date in YYYY-MM-DD format using the transaction or invoice date. If missing, unreadable, or later than ${today}, use ${today}.`,
            `- Set detectedCurrency to the 3-letter ISO currency code shown on the bill (e.g. USD, EUR, GBP, SEK, DKK, NOK, TRY). When the receipt only writes "kr", distinguish carefully between SEK, DKK, and NOK using language, merchant/brand (e.g. ICA, Systembolaget, Coop.se -> SEK; Netto, Rema 1000, Føtex, Bilka -> DKK), address, postal code, and VAT/tax labels (Moms/Org.nr -> SEK/NOK, CVR -> DKK). Only default to ${currency} if there are zero country clues.`,
            '- Set notes to a brief warning only if something on the bill was unclear or estimated; otherwise return an empty string. Do NOT warn about currency differences because the server converts currencies automatically.',
        ].join('\n');

        const ai = new GoogleGenAI({ apiKey });
        const model = process.env.GEMINI_MODEL?.trim() || 'gemini-3.5-flash';

        const response = await ai.models.generateContent({
            model,
            contents: [
                {
                    role: 'user',
                    parts: [
                        {
                            inlineData: {
                                mimeType,
                                data: base64Data,
                            },
                        },
                        {
                            text: prompt,
                        },
                    ],
                },
            ],
            config: {
                responseMimeType: 'application/json',
                responseSchema: {
                    type: Type.OBJECT,
                    properties: {
                        type: {
                            type: Type.STRING,
                            enum: ['expense', 'income'],
                        },
                        amount: {
                            type: Type.NUMBER,
                        },
                        category: {
                            type: Type.STRING,
                        },
                        description: {
                            type: Type.STRING,
                        },
                        date: {
                            type: Type.STRING,
                        },
                        detectedCurrency: {
                            type: Type.STRING,
                        },
                        notes: {
                            type: Type.STRING,
                        },
                    },
                    required: [
                        'type',
                        'amount',
                        'category',
                        'description',
                        'date',
                        'detectedCurrency',
                        'notes',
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

        const type: 'expense' | 'income' = parsed.type === 'income' ? 'income' : 'expense';
        const rawAmount = Math.round(Number(parsed.amount) * 100) / 100;

        if (!Number.isFinite(rawAmount) || rawAmount <= 0) {
            return NextResponse.json(
                {
                    error: 'Could not extract a valid amount from this bill. Please try a clearer image.',
                },
                { status: 422 }
            );
        }

        const allowedCategories = type === 'income' ? incomeCategories : expenseCategories;
        const category = pickValidCategory(parsed.category, allowedCategories);

        const rawDate = typeof parsed.date === 'string' ? parsed.date.trim() : '';
        const date = DATE_REGEX.test(rawDate) && rawDate <= today ? rawDate : today;

        const description =
            typeof parsed.description === 'string'
                ? parsed.description.trim().slice(0, 200)
                : '';

        const detectedCurrency =
            typeof parsed.detectedCurrency === 'string'
                ? parsed.detectedCurrency.trim().toUpperCase().slice(0, 3)
                : '';

        let notes = typeof parsed.notes === 'string' ? parsed.notes.trim() : '';
        let amount = rawAmount;
        let originalAmount: number | null = null;
        let originalCurrency: string | null = null;
        let exchangeRate: number | null = null;
        let conversionFailed = false;

        if (detectedCurrency && /^[A-Z]{3}$/.test(detectedCurrency) && detectedCurrency !== currency) {
            const conversion = await convertCurrency(rawAmount, detectedCurrency, currency, date);
            if (conversion) {
                amount = conversion.convertedAmount;
                originalAmount = rawAmount;
                originalCurrency = detectedCurrency;
                exchangeRate = conversion.rate;
            } else {
                originalAmount = rawAmount;
                originalCurrency = detectedCurrency;
                conversionFailed = true;
                const failNote = `Could not automatically convert ${rawAmount} ${detectedCurrency} to ${currency}. Please enter the converted ${currency} amount.`;
                notes = notes ? `${notes} ${failNote}` : failNote;
            }
        }

        return NextResponse.json({
            data: {
                type,
                amount,
                originalAmount,
                originalCurrency,
                exchangeRate,
                conversionFailed,
                category,
                description,
                date,
                detectedCurrency,
                notes,
            },
        });
    } catch (error) {
        console.error('Error analyzing bill:', error);
        const message =
            error instanceof Error && error.message
                ? error.message
                : 'Failed to analyze bill. Please try again.';
        const safeMessage = process.env.GEMINI_API_KEY
            ? message.replaceAll(process.env.GEMINI_API_KEY, '[REDACTED]')
            : message;
        return NextResponse.json({ error: safeMessage }, { status: 500 });
    }
}
