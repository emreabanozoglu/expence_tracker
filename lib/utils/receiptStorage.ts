import { supabase } from '@/lib/supabase/client';

export const BILLS_BUCKET = 'bills';

const MIME_TO_EXT: Record<string, string> = {
    'image/jpeg': 'jpg',
    'image/png': 'png',
    'image/webp': 'webp',
    'image/heic': 'heic',
    'image/heif': 'heif',
    'application/pdf': 'pdf',
};

export function isPdfReceiptPath(receiptPath: string): boolean {
    return receiptPath.toLowerCase().endsWith('.pdf');
}

function resolveExtension(file: File): string {
    const mimeExt = MIME_TO_EXT[file.type.toLowerCase()];
    if (mimeExt) return mimeExt;

    const nameExt = file.name.split('.').pop()?.toLowerCase();
    if (nameExt && ['jpg', 'jpeg', 'png', 'webp', 'heic', 'heif', 'pdf'].includes(nameExt)) {
        return nameExt === 'jpeg' ? 'jpg' : nameExt;
    }

    return 'jpg';
}

export async function uploadReceiptFile(userId: string, file: File): Promise<string> {
    const ext = resolveExtension(file);
    const uniqueId =
        typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
            ? crypto.randomUUID()
            : Math.random().toString(36).slice(2);
    const filePath = `${userId}/${Date.now()}-${uniqueId}.${ext}`;

    const { error } = await supabase.storage.from(BILLS_BUCKET).upload(filePath, file, {
        contentType: file.type || (ext === 'pdf' ? 'application/pdf' : 'image/jpeg'),
        upsert: false,
    });

    if (error) {
        throw error;
    }

    return filePath;
}

export async function getReceiptSignedUrl(
    receiptPath: string,
    expiresInSeconds = 3600
): Promise<string | null> {
    const { data, error } = await supabase.storage
        .from(BILLS_BUCKET)
        .createSignedUrl(receiptPath, expiresInSeconds);

    if (error || !data?.signedUrl) {
        console.error('Error creating signed receipt URL:', error);
        return null;
    }

    return data.signedUrl;
}

export async function deleteReceiptFile(receiptPath: string): Promise<void> {
    const { error } = await supabase.storage.from(BILLS_BUCKET).remove([receiptPath]);
    if (error) {
        console.error('Error deleting receipt file from storage:', error);
    }
}
