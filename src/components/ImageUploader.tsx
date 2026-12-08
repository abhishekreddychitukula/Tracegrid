import React, { useRef, useState } from 'react';
import { Eraser, ImagePlus, Pencil, Trash2, Upload } from 'lucide-react';
import { IMAGE_REFERENCE_TYPE_LABELS } from '@shared/categories.config';
import type { ImageReferenceType } from '@shared/types';
import { dataUrlToFile, fileToResizedBase64 } from '@/services/storage.service';
import { ReferenceTypeBadge } from './Badges';

export interface StagedImage {
  id: string;
  file: File;
  previewUrl: string;
  base64: string;
  mimeType: string;
  referenceType: ImageReferenceType;
}

interface ImageUploaderProps {
  images: StagedImage[];
  onChange: (images: StagedImage[]) => void;
  maxImages?: number;
  defaultReferenceType?: ImageReferenceType;
}

export function ImageUploader({
  images,
  onChange,
  maxImages = 4,
  defaultReferenceType = 'actual_photo',
}: ImageUploaderProps) {
  const [selectedRefType, setSelectedRefType] =
    useState<ImageReferenceType>(defaultReferenceType);
  const [mode, setMode] = useState<'upload' | 'sketch'>('upload');
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [isDrawing, setIsDrawing] = useState(false);

  const handleFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setError(null);
    const remaining = maxImages - images.length;
    if (remaining <= 0) {
      setError(`Maximum ${maxImages} images allowed.`);
      return;
    }

    const nextItems: StagedImage[] = [];
    for (const file of Array.from(fileList).slice(0, remaining)) {
      try {
        const processed = await fileToResizedBase64(file);
        nextItems.push({
          id: `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
          file,
          previewUrl: processed.dataUrl,
          base64: processed.base64,
          mimeType: processed.mimeType,
          referenceType: selectedRefType,
        });
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load image.');
      }
    }

    if (nextItems.length > 0) {
      onChange([...images, ...nextItems]);
    }
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const getPointerPos = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * canvas.width,
      y: ((e.clientY - rect.top) / rect.height) * canvas.height,
    };
  };

  const startStroke = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const pos = getPointerPos(e);
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(pos.x, pos.y);
    setIsDrawing(true);
  };

  const moveStroke = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawing) return;
    const ctx = canvasRef.current?.getContext('2d');
    if (!ctx) return;
    const pos = getPointerPos(e);
    ctx.lineTo(pos.x, pos.y);
    ctx.stroke();
  };

  const endStroke = () => {
    setIsDrawing(false);
  };

  const clearCanvas = () => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  };

  const saveSketch = async () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    if (images.length >= maxImages) {
      setError(`Maximum ${maxImages} images allowed.`);
      return;
    }
    const dataUrl = canvas.toDataURL('image/png');
    const file = await dataUrlToFile(dataUrl, `sketch_${Date.now()}.png`);
    const base64 = dataUrl.replace(/^data:[^;]+;base64,/, '');
    onChange([
      ...images,
      {
        id: `${Date.now()}_sketch`,
        file,
        previewUrl: dataUrl,
        base64,
        mimeType: 'image/png',
        referenceType: 'rough_sketch',
      },
    ]);
    setMode('upload');
  };

  const updateRefType = (id: string, nextType: ImageReferenceType) => {
    onChange(
      images.map((img) =>
        img.id === id ? { ...img, referenceType: nextType } : img,
      ),
    );
  };

  const removeImage = (id: string) => {
    onChange(images.filter((img) => img.id !== id));
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <label
            htmlFor="ref-type-select"
            className="block text-xs font-semibold uppercase tracking-wide text-slate-600"
          >
            Image Reference Type (Required Disclosure)
          </label>
          <select
            id="ref-type-select"
            value={selectedRefType}
            onChange={(e) => setSelectedRefType(e.target.value as ImageReferenceType)}
            className="input-field mt-1 w-64"
          >
            {(Object.keys(IMAGE_REFERENCE_TYPE_LABELS) as ImageReferenceType[]).map(
              (type) => (
                <option key={type} value={type}>
                  {IMAGE_REFERENCE_TYPE_LABELS[type]}
                </option>
              ),
            )}
          </select>
        </div>

        <div className="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-1">
          <button
            type="button"
            aria-pressed={mode === 'upload'}
            onClick={() => setMode('upload')}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium ${
              mode === 'upload'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Upload className="h-3.5 w-3.5" aria-hidden="true" />
            Upload File
          </button>
          <button
            type="button"
            aria-pressed={mode === 'sketch'}
            onClick={() => {
              setMode('sketch');
              setTimeout(clearCanvas, 0);
            }}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium ${
              mode === 'sketch'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
            Draw Rough Sketch
          </button>
        </div>
      </div>

      {mode === 'upload' ? (
        <div className="rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 p-6 text-center transition hover:border-brand-400">
          <ImagePlus className="mx-auto h-8 w-8 text-slate-400" aria-hidden="true" />
          <p className="mt-2 text-sm font-medium text-slate-700">
            Upload actual photo, AI reference image, or sketch file
          </p>
          <p className="mt-1 text-xs text-slate-500">
            JPEG, PNG, WebP, or GIF up to 8 MB ({images.length}/{maxImages} added)
          </p>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif"
            multiple={maxImages > 1}
            onChange={(e) => handleFiles(e.target.files)}
            className="sr-only"
            id="tracegrid-image-upload"
          />
          <label
            htmlFor="tracegrid-image-upload"
            className="btn-secondary mt-4 cursor-pointer"
          >
            Choose Image(s)
          </label>
        </div>
      ) : (
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="mb-2 flex items-center justify-between">
            <span className="text-xs font-medium text-slate-600">
              Sketch shape, stripes, logos, or markings below:
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={clearCanvas}
                className="btn-secondary px-2.5 py-1 text-xs"
              >
                <Eraser className="h-3.5 w-3.5" aria-hidden="true" />
                Clear
              </button>
              <button
                type="button"
                onClick={saveSketch}
                className="btn-primary px-3 py-1 text-xs"
              >
                Attach Sketch
              </button>
            </div>
          </div>
          <canvas
            ref={canvasRef}
            width={520}
            height={260}
            onPointerDown={startStroke}
            onPointerMove={moveStroke}
            onPointerUp={endStroke}
            onPointerLeave={endStroke}
            className="w-full touch-none rounded-lg border border-slate-300 bg-white"
          />
        </div>
      )}

      {error && (
        <p role="alert" className="text-xs font-medium text-rose-600">
          {error}
        </p>
      )}

      {images.length > 0 && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {images.map((img) => (
            <div
              key={img.id}
              className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-2.5"
            >
              <img
                src={img.previewUrl}
                alt={`Uploaded ${IMAGE_REFERENCE_TYPE_LABELS[img.referenceType]}`}
                className="h-16 w-20 shrink-0 rounded-lg object-cover"
              />
              <div className="min-w-0 flex-1 space-y-1.5">
                <ReferenceTypeBadge referenceType={img.referenceType} />
                <select
                  aria-label="Change image reference type"
                  value={img.referenceType}
                  onChange={(e) =>
                    updateRefType(img.id, e.target.value as ImageReferenceType)
                  }
                  className="block w-full rounded border border-slate-200 bg-slate-50 px-2 py-1 text-xs text-slate-700"
                >
                  {(
                    Object.keys(IMAGE_REFERENCE_TYPE_LABELS) as ImageReferenceType[]
                  ).map((type) => (
                    <option key={type} value={type}>
                      {IMAGE_REFERENCE_TYPE_LABELS[type]}
                    </option>
                  ))}
                </select>
              </div>
              <button
                type="button"
                onClick={() => removeImage(img.id)}
                aria-label="Remove image"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
