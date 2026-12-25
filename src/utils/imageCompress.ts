export interface CompressedPhoto {
  dataUrl: string;
  originalKb: number;
  compressedKb: number;
}

const MAX_BINARY_BYTES = 195 * 1024; // Strictly under 200 KB binary
const MAX_DATA_URL_LENGTH = 268000; // Matches Firestore rule <= 270000 chars

function estimateBinaryBytes(dataUrl: string): number {
  const comma = dataUrl.indexOf(',');
  const b64 = comma >= 0 ? dataUrl.slice(comma + 1) : dataUrl;
  return Math.round((b64.length * 3) / 4);
}

function drawResized(img: HTMLImageElement, maxDim: number): HTMLCanvasElement {
  let { width, height } = img;
  if (width > maxDim || height > maxDim) {
    if (width >= height) {
      height = Math.max(1, Math.round((height * maxDim) / width));
      width = maxDim;
    } else {
      width = Math.max(1, Math.round((width * maxDim) / height));
      height = maxDim;
    }
  }
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Browser photo compress nahi kar saka.');
  }
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(img, 0, 0, width, height);
  return canvas;
}

export function compressImageFile(file: File): Promise<CompressedPhoto> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) {
      reject(new Error('Sirf photo file (JPG, PNG, WebP) chunein.'));
      return;
    }

    const originalKb = Math.max(1, Math.round(file.size / 1024));
    const reader = new FileReader();

    reader.onerror = () => {
      reject(new Error('Photo parhi nahi ja saki. Dobara koshish karein.'));
    };

    reader.onload = () => {
      const img = new Image();
      img.onerror = () => {
        reject(new Error('Photo kholne mein masla aaya. Doosri photo chunein.'));
      };
      img.onload = () => {
        try {
          const dims = [960, 800, 640, 480, 360];
          const qualities = [0.76, 0.62, 0.5, 0.38, 0.28];

          let bestUrl = '';
          let bestBytes = Infinity;

          for (const maxDim of dims) {
            const canvas = drawResized(img, maxDim);
            for (const q of qualities) {
              const candidate = canvas.toDataURL('image/jpeg', q);
              const bytes = estimateBinaryBytes(candidate);
              if (bytes < bestBytes) {
                bestUrl = candidate;
                bestBytes = bytes;
              }
              if (
                bytes <= MAX_BINARY_BYTES &&
                candidate.length <= MAX_DATA_URL_LENGTH
              ) {
                resolve({
                  dataUrl: candidate,
                  originalKb,
                  compressedKb: Math.max(1, Math.round(bytes / 1024)),
                });
                return;
              }
            }
          }

          if (bestBytes > MAX_BINARY_BYTES || bestUrl.length > MAX_DATA_URL_LENGTH) {
            reject(
              new Error(
                'Photo 200 KB se chhoti nahi ho saki. Doosri ya chhoti photo chunein.'
              )
            );
            return;
          }

          resolve({
            dataUrl: bestUrl,
            originalKb,
            compressedKb: Math.max(1, Math.round(bestBytes / 1024)),
          });
        } catch (err) {
          reject(
            err instanceof Error
              ? err
              : new Error('Photo compress nahi ho saki.')
          );
        }
      };
      img.src = String(reader.result);
    };

    reader.readAsDataURL(file);
  });
}
