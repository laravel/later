/**
 * The largest file the server accepts, matching the rule in DayController.
 */
export const MAX_ATTACHMENT_BYTES = 10 * 1024 * 1024;

/**
 * The longest side of a photo once it is shrunk. Plenty for reading a screenshot or a receipt.
 */
const MAX_PHOTO_SIDE = 2048;

/**
 * Screenshots under this size keep their sharp PNG text instead of becoming a JPEG.
 */
const MAX_PNG_BYTES = 1024 * 1024;

/**
 * Whether the file is a photo from a phone or camera, which may carry the place it was taken.
 */
function isPhoto(file: File): boolean {
    return (
        /^image\/(jpeg|heic|heif)$/.test(file.type) ||
        /\.(heic|heif)$/i.test(file.name)
    );
}

/**
 * Get the file to upload: photos are shrunk to 2048px and saved as JPEG, which drops their location data and turns an
 * iPhone's HEIC into a format every browser shows. Other files, and photos this browser cannot read, go as they are.
 */
export async function prepareAttachment(file: File): Promise<File> {
    const isLargePng = file.type === 'image/png' && file.size > MAX_PNG_BYTES;

    if (!isPhoto(file) && !isLargePng) {
        return file;
    }

    try {
        const bitmap = await createImageBitmap(file);
        const scale = Math.min(
            1,
            MAX_PHOTO_SIDE / Math.max(bitmap.width, bitmap.height),
        );
        const canvas = document.createElement('canvas');

        canvas.width = Math.round(bitmap.width * scale);
        canvas.height = Math.round(bitmap.height * scale);
        const context = canvas.getContext('2d');

        if (!context) {
            return file;
        }

        context.fillStyle = '#ffffff';
        context.fillRect(0, 0, canvas.width, canvas.height);
        context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
        bitmap.close();

        const blob = await new Promise<Blob | null>((resolve) =>
            canvas.toBlob(resolve, 'image/jpeg', 0.85),
        );

        if (!blob) {
            return file;
        }

        const name = `${file.name.replace(/\.[^.]+$/, '') || 'photo'}.jpg`;

        return new File([blob], name, {
            type: 'image/jpeg',
            lastModified: file.lastModified,
        });
    } catch {
        return file;
    }
}
