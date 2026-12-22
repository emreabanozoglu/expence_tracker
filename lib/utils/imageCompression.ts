const MAX_DIMENSION = 1600;
const JPEG_QUALITY = 0.82;
const MAX_VERCEL_SAFE_BYTES = 4 * 1024 * 1024;
const COMPRESS_THRESHOLD_BYTES = 600 * 1024;

export interface PrepareBillFileOptions {
    maxDimension?: number;
    quality?: number;
}

function replaceExtensionWithJpg(filename: string): string {
    const dotIndex = filename.lastIndexOf('.');
    const baseName = dotIndex > 0 ? filename.slice(0, dotIndex) : filename || 'bill';
    return `${baseName}.jpg`;
}

async function decodeImage(file: File): Promise<{
    width: number;
    height: number;
    draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void;
    cleanup: () => void;
}> {
    if (typeof createImageBitmap === 'function') {
        try {
            const bitmap = await createImageBitmap(file);
            return {
                width: bitmap.width,
                height: bitmap.height,
                draw: (ctx, w, h) => ctx.drawImage(bitmap, 0, 0, w, h),
                cleanup: () => bitmap.close(),
            };
        } catch {
            // Fall through to Image element fallback
        }
    }

    const objectUrl = URL.createObjectURL(file);
    try {
        const img = await new Promise<HTMLImageElement>((resolve, reject) => {
            const element = new Image();
            element.onload = () => resolve(element);
            element.onerror = () => reject(new Error('Failed to decode image'));
            element.src = objectUrl;
        });

        return {
            width: img.naturalWidth || img.width,
            height: img.naturalHeight || img.height,
            draw: (ctx, w, h) => ctx.drawImage(img, 0, 0, w, h),
            cleanup: () => URL.revokeObjectURL(objectUrl),
        };
    } catch (err) {
        URL.revokeObjectURL(objectUrl);
        throw err;
    }
}

/**
 * Compresses and resizes bill images client-side so uploads stay comfortably
 * below Vercel's 4.5 MB serverless request body limit.
 */
export async function prepareBillFile(
    file: File,
    options?: PrepareBillFileOptions
): Promise<File> {
    const maxDimension = options?.maxDimension ?? MAX_DIMENSION;
    const quality = options?.quality ?? JPEG_QUALITY;
    if (file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')) {
        if (file.size > MAX_VERCEL_SAFE_BYTES) {
            throw new Error('PDF file is too large (max 4 MB). Please upload a screenshot instead.');
        }
        return file;
    }

    const isImage =
        file.type.startsWith('image/') ||
        /\.(jpe?g|png|webp|heic|heif)$/i.test(file.name);

    if (!isImage) {
        throw new Error('Unsupported file type. Please upload an image or PDF.');
    }

    let decoded: Awaited<ReturnType<typeof decodeImage>> | null = null;
    try {
        decoded = await decodeImage(file);
        const { width, height } = decoded;

        if (!width || !height) {
            throw new Error('Invalid image dimensions');
        }

        const maxSide = Math.max(width, height);
        const scale = maxSide > maxDimension ? maxDimension / maxSide : 1;
        const targetWidth = Math.max(1, Math.round(width * scale));
        const targetHeight = Math.max(1, Math.round(height * scale));

        const canvas = document.createElement('canvas');
        canvas.width = targetWidth;
        canvas.height = targetHeight;

        const ctx = canvas.getContext('2d');
        if (!ctx) {
            throw new Error('Canvas 2D context unavailable');
        }

        // Fill with white so transparent PNG screenshots convert cleanly to JPEG
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, targetWidth, targetHeight);
        decoded.draw(ctx, targetWidth, targetHeight);

        const blob = await new Promise<Blob | null>((resolve) =>
            canvas.toBlob(resolve, 'image/jpeg', quality)
        );

        if (
            blob &&
            (blob.size < file.size || file.size > COMPRESS_THRESHOLD_BYTES || scale < 1)
        ) {
            const compressedFile = new File([blob], replaceExtensionWithJpg(file.name), {
                type: 'image/jpeg',
            });
            if (compressedFile.size > MAX_VERCEL_SAFE_BYTES) {
                throw new Error('Image is still too large after compression (max 4 MB). Please crop or lower the resolution.');
            }
            return compressedFile;
        }

        if (file.size > MAX_VERCEL_SAFE_BYTES) {
            throw new Error('Image is too large (max 4 MB). Please upload a smaller screenshot.');
        }

        return file;
    } catch (err) {
        if (err instanceof Error && err.message.includes('too large')) {
            throw err;
        }
        // Fallback for formats the browser cannot decode to canvas (e.g., HEIC in some browsers)
        if (file.size <= MAX_VERCEL_SAFE_BYTES) {
            return file;
        }
        throw new Error('This image format could not be compressed and exceeds 4 MB. Please take a JPEG/PNG screenshot instead.');
    } finally {
        decoded?.cleanup();
    }
}
