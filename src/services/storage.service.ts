import { getDownloadURL, ref, uploadBytes } from "firebase/storage";
import { storage } from "@/config/firebase";
import type { ImageReferenceType, ReportImage } from "@shared/types";

const ALLOWED_IMAGE_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
]);
const MAX_UPLOAD_BYTES = 8 * 1024 * 1024;

export function validateImageFile(file: File): void {
  if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
    throw new Error("Only JPEG, PNG, WebP, or GIF images are permitted.");
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    throw new Error("Image exceeds the 8 MB upload limit.");
  }
}

/**
 * Resizes and compresses an image client-side for fast, token-efficient Gemini analysis.
 */
export async function fileToResizedBase64(
  file: File,
  maxDimension = 1024,
  quality = 0.84,
): Promise<{ base64: string; mimeType: string; dataUrl: string }> {
  validateImageFile(file);

  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("Could not read image file."));
    reader.readAsDataURL(file);
  });

  if (typeof Image === "undefined") {
    return {
      base64: dataUrl.replace(/^data:[^;]+;base64,/, ""),
      mimeType: file.type,
      dataUrl,
    };
  }

  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, maxDimension / Math.max(img.width, img.height));
      const width = Math.max(1, Math.round(img.width * scale));
      const height = Math.max(1, Math.round(img.height * scale));
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        resolve({
          base64: dataUrl.replace(/^data:[^;]+;base64,/, ""),
          mimeType: file.type,
          dataUrl,
        });
        return;
      }
      ctx.drawImage(img, 0, 0, width, height);
      const outMime =
        file.type === "image/png" && quality >= 0.8
          ? "image/png"
          : "image/jpeg";
      const compressedUrl = canvas.toDataURL(outMime, quality);
      resolve({
        base64: compressedUrl.replace(/^data:[^;]+;base64,/, ""),
        mimeType: outMime,
        dataUrl: compressedUrl,
      });
    };
    img.onerror = () =>
      resolve({
        base64: dataUrl.replace(/^data:[^;]+;base64,/, ""),
        mimeType: file.type,
        dataUrl,
      });
    img.src = dataUrl;
  });
}

export async function uploadImageToStorage(
  folder: "reports" | "sightings" | "claims",
  uid: string,
  file: File,
  referenceType: ImageReferenceType,
): Promise<ReportImage> {
  validateImageFile(file);

  const useInlineOnly =
    (import.meta.env.USE_INLINE_IMAGES ||
      import.meta.env.VITE_USE_INLINE_IMAGES) === 'true';

  if (storage && !useInlineOnly) {
    try {
      const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 64);
      const storagePath = `${folder}/${uid}/${Date.now()}_${safeName}`;
      const storageRef = ref(storage, storagePath);

      await uploadBytes(storageRef, file, { contentType: file.type });
      const url = await getDownloadURL(storageRef);

      return {
        url,
        storagePath,
        referenceType,
      };
    } catch {
      // Gracefully fall back to compact compressed data URL on Spark plan without Storage bucket
    }
  }

  const compact = await fileToResizedBase64(file, 640, 0.72);
  return {
    url: compact.dataUrl,
    referenceType,
  };
}

export async function dataUrlToFile(
  dataUrl: string,
  filename = "sketch.png",
): Promise<File> {
  const res = await fetch(dataUrl);
  const blob = await res.blob();
  return new File([blob], filename, { type: blob.type || "image/png" });
}
