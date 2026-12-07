import { MEAL_IMAGE_CONSTANTS } from '../config/constants';
import { computeSquareCenterCrop, type SquareCropRect } from '../core/meal-image';

export interface ProcessedMealImage {
  blob: Blob;
  width: number;
  height: number;
  bytes: number;
  mimeType: string;
}

export interface DecodedImageSource {
  width: number;
  height: number;
  source: CanvasImageSource;
  close?: () => void;
}

export interface CanvasRenderBackend {
  decodeImage: (file: Blob) => Promise<DecodedImageSource>;
  renderSquareWebp: (
    source: CanvasImageSource,
    crop: SquareCropRect,
    quality: number,
  ) => Promise<Blob>;
}

function readBlobAsDataUrl(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Không thể đọc dữ liệu ảnh.'));
      }
    };
    reader.onerror = () => reject(new Error('Không thể đọc tệp ảnh đã chọn.'));
    reader.readAsDataURL(file);
  });
}

function loadHtmlImageFromDataUrl(dataUrl: string): Promise<DecodedImageSource> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      resolve({
        width: img.naturalWidth || img.width,
        height: img.naturalHeight || img.height,
        source: img,
      });
    };
    img.onerror = () => reject(new Error('Định dạng ảnh không được trình duyệt hỗ trợ.'));
    img.src = dataUrl;
  });
}

const defaultCanvasBackend: CanvasRenderBackend = {
  async decodeImage(file: Blob): Promise<DecodedImageSource> {
    if (typeof createImageBitmap === 'function') {
      try {
        const bitmap = await createImageBitmap(file);
        return {
          width: bitmap.width,
          height: bitmap.height,
          source: bitmap,
          close: () => bitmap.close(),
        };
      } catch {
        // Fallback sang FileReader + Image nếu trình duyệt không decode được bằng createImageBitmap
      }
    }
    const dataUrl = await readBlobAsDataUrl(file);
    return loadHtmlImageFromDataUrl(dataUrl);
  },

  async renderSquareWebp(
    source: CanvasImageSource,
    crop: SquareCropRect,
    quality: number,
  ): Promise<Blob> {
    if (typeof document === 'undefined') {
      throw new Error('Trình duyệt không hỗ trợ xử lý ảnh Canvas.');
    }
    const canvas = document.createElement('canvas');
    canvas.width = crop.targetSize;
    canvas.height = crop.targetSize;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Không khởi tạo được bộ vẽ 2D để nén ảnh.');
    }
    ctx.drawImage(
      source,
      crop.sx,
      crop.sy,
      crop.sw,
      crop.sh,
      0,
      0,
      crop.targetSize,
      crop.targetSize,
    );

    const blob = await new Promise<Blob | null>((resolve) => {
      canvas.toBlob(resolve, MEAL_IMAGE_CONSTANTS.CUSTOM_WEBP_MIME, quality);
    });
    if (!blob || blob.size === 0) {
      throw new Error('Không thể xuất ảnh WebP trên thiết bị này.');
    }
    return blob;
  },
};

/**
 * Đọc tệp ảnh người dùng chọn/chụp, cắt vuông 1:1 tại tâm, thu nhỏ tối đa 640×640px
 * và nén WebP dưới 80KB. Chỉ import từ các chunk UI tải lười để giữ Startup JS gọn nhẹ.
 */
export async function processMealImageFile(
  file: Blob,
  options?: {
    maxDimensionPx?: number;
    maxBytes?: number;
    backend?: CanvasRenderBackend;
  },
): Promise<ProcessedMealImage> {
  if (!file || file.size <= 0) {
    throw new Error('Tệp ảnh rỗng hoặc không hợp lệ.');
  }
  if (file.type && !file.type.startsWith('image/')) {
    throw new Error('Vui lòng chọn tệp hình ảnh hợp lệ (JPG, PNG, WebP...).');
  }

  const maxDimensionPx = options?.maxDimensionPx ?? MEAL_IMAGE_CONSTANTS.CUSTOM_MAX_DIMENSION_PX;
  const maxBytes = options?.maxBytes ?? MEAL_IMAGE_CONSTANTS.CUSTOM_MAX_BYTES;
  const backend = options?.backend ?? defaultCanvasBackend;

  const decoded = await backend.decodeImage(file);
  try {
    let crop = computeSquareCenterCrop(decoded.width, decoded.height, maxDimensionPx);

    while (crop.targetSize >= MEAL_IMAGE_CONSTANTS.CUSTOM_MIN_DIMENSION_PX) {
      let quality: number = MEAL_IMAGE_CONSTANTS.CUSTOM_INITIAL_QUALITY;
      while (quality >= MEAL_IMAGE_CONSTANTS.CUSTOM_MIN_QUALITY - 1e-6) {
        const blob = await backend.renderSquareWebp(
          decoded.source,
          crop,
          Number(quality.toFixed(2)),
        );
        if (blob.size < maxBytes) {
          return {
            blob,
            width: crop.targetSize,
            height: crop.targetSize,
            bytes: blob.size,
            mimeType: blob.type || MEAL_IMAGE_CONSTANTS.CUSTOM_WEBP_MIME,
          };
        }
        quality -= MEAL_IMAGE_CONSTANTS.CUSTOM_QUALITY_STEP;
      }

      const nextSize = Math.floor(crop.targetSize * MEAL_IMAGE_CONSTANTS.CUSTOM_DIMENSION_SCALE_STEP);
      if (nextSize < MEAL_IMAGE_CONSTANTS.CUSTOM_MIN_DIMENSION_PX || nextSize >= crop.targetSize) {
        break;
      }
      crop = { ...crop, targetSize: nextSize };
    }

    throw new Error('Ảnh quá lớn, không thể nén dưới 80KB. Vui lòng chọn ảnh khác.');
  } finally {
    decoded.close?.();
  }
}
