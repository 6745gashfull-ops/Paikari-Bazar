import {
  computeContainedDimensions,
  computeProgressiveResizeSteps,
  resolveGitHubImageTarget,
} from './githubImageCore';

const PASSTHROUGH_MIME_TYPES = new Set(['image/svg+xml', 'image/gif']);
const MAX_PASSTHROUGH_WEBP_BYTES = 3.5 * 1024 * 1024;

function loadHtmlImageFromFile(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Failed to decode image in browser'));
    };
    img.src = url;
  });
}

function canvasToWebpBlob(canvas, qualityRatio) {
  return new Promise((resolve, reject) => {
    if (typeof canvas.toBlob !== 'function') {
      reject(new Error('Canvas toBlob unsupported'));
      return;
    }
    canvas.toBlob(
      (blob) => {
        if (!blob || blob.size === 0) {
          reject(new Error('Empty WebP blob'));
          return;
        }
        resolve(blob);
      },
      'image/webp',
      qualityRatio
    );
  });
}

function drawProgressiveImageToCanvas(source, srcWidth, srcHeight, targetWidth, targetHeight) {
  const steps = computeProgressiveResizeSteps(srcWidth, srcHeight, targetWidth, targetHeight);

  if (steps.length === 0) {
    const canvas = document.createElement('canvas');
    canvas.width = srcWidth;
    canvas.height = srcHeight;
    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) {
      throw new Error('2D canvas unavailable');
    }
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(source, 0, 0, srcWidth, srcHeight);
    return canvas;
  }

  let currentCanvas = document.createElement('canvas');
  currentCanvas.width = steps[0].width;
  currentCanvas.height = steps[0].height;
  let currentCtx = currentCanvas.getContext('2d', { alpha: true });
  if (!currentCtx) {
    throw new Error('2D canvas unavailable');
  }
  currentCtx.imageSmoothingEnabled = true;
  currentCtx.imageSmoothingQuality = 'high';
  currentCtx.drawImage(source, 0, 0, steps[0].width, steps[0].height);

  for (let i = 1; i < steps.length; i += 1) {
    const nextStep = steps[i];
    const nextCanvas = document.createElement('canvas');
    nextCanvas.width = nextStep.width;
    nextCanvas.height = nextStep.height;
    const nextCtx = nextCanvas.getContext('2d', { alpha: true });
    if (!nextCtx) {
      currentCanvas.width = 0;
      currentCanvas.height = 0;
      throw new Error('2D canvas unavailable');
    }
    nextCtx.imageSmoothingEnabled = true;
    nextCtx.imageSmoothingQuality = 'high';
    nextCtx.drawImage(
      currentCanvas,
      0,
      0,
      currentCanvas.width,
      currentCanvas.height,
      0,
      0,
      nextStep.width,
      nextStep.height
    );

    // Explicitly release intermediate GPU/RAM surfaces
    currentCanvas.width = 0;
    currentCanvas.height = 0;
    currentCanvas = nextCanvas;
    currentCtx = nextCtx;
  }

  return currentCanvas;
}

export async function optimizeImageFileClientSide(
  file,
  target = 'product',
  { quality = 0.94, maxImageWidth = null } = {}
) {
  if (!file) {
    throw new Error('কোনো ফাইল পাওয়া যায়নি।');
  }

  const originalSize = Number(file.size) || 0;
  const mime = String(file.type || '').toLowerCase();

  if (typeof document === 'undefined' || PASSTHROUGH_MIME_TYPES.has(mime)) {
    return {
      file,
      originalSize,
      optimizedSize: originalSize,
      width: 0,
      height: 0,
      clientOptimized: false,
    };
  }

  const targetMeta = resolveGitHubImageTarget(target) || resolveGitHubImageTarget('product');
  const maxWidth =
    targetMeta.key === 'product' && Number.isFinite(Number(maxImageWidth))
      ? Math.max(600, Math.min(4000, Math.round(Number(maxImageWidth))))
      : targetMeta.maxWidth;
  const maxHeight = targetMeta.key === 'product' ? maxWidth : targetMeta.maxHeight;
  const qualityRatio = Math.max(0.88, Math.min(0.98, Number(quality) || 0.94));

  let source = null;
  let bitmap = null;
  let srcWidth = 0;
  let srcHeight = 0;

  try {
    if (typeof createImageBitmap === 'function') {
      try {
        bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
      } catch {
        bitmap = await createImageBitmap(file);
      }
      source = bitmap;
      srcWidth = bitmap.width;
      srcHeight = bitmap.height;
    } else {
      const img = await loadHtmlImageFromFile(file);
      source = img;
      srcWidth = img.naturalWidth || img.width;
      srcHeight = img.naturalHeight || img.height;
    }

    if (!srcWidth || !srcHeight) {
      return {
        file,
        originalSize,
        optimizedSize: originalSize,
        width: 0,
        height: 0,
        clientOptimized: false,
      };
    }

    const { width, height, resized } = computeContainedDimensions(
      srcWidth,
      srcHeight,
      maxWidth,
      maxHeight
    );

    // Avoid double lossy re-encoding when the input is already a compliant WebP
    if (!resized && mime === 'image/webp' && originalSize <= MAX_PASSTHROUGH_WEBP_BYTES) {
      return {
        file,
        originalSize,
        optimizedSize: originalSize,
        width: srcWidth,
        height: srcHeight,
        clientOptimized: false,
      };
    }

    const finalCanvas = drawProgressiveImageToCanvas(source, srcWidth, srcHeight, width, height);
    let webpBlob;
    try {
      webpBlob = await canvasToWebpBlob(finalCanvas, qualityRatio);
    } finally {
      finalCanvas.width = 0;
      finalCanvas.height = 0;
    }

    // Ensure browser produced valid WebP (Safari older builds fall back to PNG)
    if (webpBlob.type !== 'image/webp') {
      return {
        file,
        originalSize,
        optimizedSize: originalSize,
        width: srcWidth,
        height: srcHeight,
        clientOptimized: false,
      };
    }

    // If not resized and client re-encoding somehow became bigger on an already-WebP file, keep original
    if (!resized && mime === 'image/webp' && webpBlob.size >= originalSize) {
      return {
        file,
        originalSize,
        optimizedSize: originalSize,
        width: srcWidth,
        height: srcHeight,
        clientOptimized: false,
      };
    }

    const baseName = String(file.name || 'image').replace(/\.[^/.]+$/, '') || 'image';
    const webpFile = new File([webpBlob], `${baseName}.webp`, {
      type: 'image/webp',
      lastModified: Date.now(),
    });

    return {
      file: webpFile,
      originalSize,
      optimizedSize: webpFile.size,
      width,
      height,
      clientOptimized: true,
    };
  } catch {
    // Graceful fallback: let the server sharp pipeline handle unusual codecs (AVIF/HEIC/TIFF/etc.)
    return {
      file,
      originalSize,
      optimizedSize: originalSize,
      width: 0,
      height: 0,
      clientOptimized: false,
    };
  } finally {
    if (bitmap && typeof bitmap.close === 'function') {
      try {
        bitmap.close();
      } catch {
        // Ignore close errors
      }
    }
  }
}
