import { useRef, useState } from "react";
import { Image as ImageIcon, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { dismissToast, showLoadingToast, showToast } from "@/components/ui/toast";
import { runGas } from "@/lib/gas";
import type { ParsedExpenseResult } from "@/types/finance";

interface OcrUploadCardProps {
  accounts: string[];
  categories: string[];
  categoriesByType?: Record<string, string[]>;
  storePlatforms?: string[];
  types?: string[];
  statuses?: string[];
  today: string;
  onParsed: (result: ParsedExpenseResult) => void;
}

/**
 * Resizes and compresses an image file to JPEG base64 while keeping text sharp
 * on tall phone screenshots and painting a white backdrop for transparent PNGs.
 */
async function compressImageToBase64(file: File): Promise<string> {
  const maxWidth = 1024;
  const maxLongEdge = 1280;

  const drawToBase64 = (source: CanvasImageSource, width: number, height: number): string => {
    const longEdge = Math.max(width, height);
    const scale = Math.min(
      1,
      width > maxWidth ? maxWidth / width : 1,
      longEdge > maxLongEdge ? maxLongEdge / longEdge : 1,
    );
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(width * scale));
    canvas.height = Math.max(1, Math.round(height * scale));
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      throw new Error("Canvas not supported.");
    }
    // eslint-disable-next-line design-system/no-hardcoded-colors -- JPEG receipt photo canvas backdrop before OCR upload
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL("image/jpeg", 0.75);
    return dataUrl.split(",")[1] || "";
  };

  if (typeof createImageBitmap === "function") {
    let bitmap: ImageBitmap | null = null;
    try {
      bitmap = await createImageBitmap(file);
      return drawToBase64(bitmap, bitmap.width, bitmap.height);
    } catch {
      // Fall back to ObjectURL + HTMLImageElement below
    } finally {
      bitmap?.close();
    }
  }

  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error("Invalid or unsupported image file."));
    };
    img.onload = () => {
      try {
        resolve(drawToBase64(img, img.naturalWidth || img.width, img.naturalHeight || img.height));
      } catch (err) {
        reject(err);
      } finally {
        URL.revokeObjectURL(objectUrl);
      }
    };
    img.src = objectUrl;
  });
}

function countFilledFields(result: ParsedExpenseResult): number {
  let count = 0;
  if (result.amount > 0) count++;
  if (result.date) count++;
  if (result.time) count++;
  if (result.deadline) count++;
  if (result.description) count++;
  if (result.account) count++;
  if (result.category) count++;
  if (result.storePlatform) count++;
  if (result.type) count++;
  if (result.status) count++;
  if (result.notes) count++;
  return count;
}

export function OcrUploadCard({
  accounts,
  categories,
  categoriesByType,
  storePlatforms = [],
  types = [],
  statuses = [],
  today,
  onParsed,
}: OcrUploadCardProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [scanning, setScanning] = useState(false);

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    if (file.type && !file.type.startsWith("image/")) {
      showToast("Please upload an image file.", true);
      return;
    }
    const startedAt = performance.now();
    setScanning(true);
    const scanningToastId = showLoadingToast("Scanning receipt...");

    try {
      const base64 = await compressImageToBase64(file);
      const result = await runGas<ParsedExpenseResult>(
        "parseExpenseImage",
        base64,
        "image/jpeg",
        {
          accounts,
          categories,
          categoriesByType,
          storePlatforms,
          types,
          statuses,
          today,
        },
      );
      onParsed(result);
      const count = countFilledFields(result);
      const secs = ((performance.now() - startedAt) / 1000).toFixed(1);
      if (result.amount > 0) {
        showToast(`Scanned in ${secs}s · ${count} field${count === 1 ? "" : "s"} filled`);
      } else {
        showToast(`Partial scan in ${secs}s (${count} field${count === 1 ? "" : "s"} filled)`);
      }
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Failed to scan screenshot.",
        true,
      );
    } finally {
      dismissToast(scanningToastId);
      setScanning(false);
      if (inputRef.current) {
        inputRef.current.value = "";
      }
    }
  };

  return (
    <>
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => void handleFile(e.target.files?.[0])}
      />
      <Button
        type="button"
        variant="outline"
        size="icon"
        disabled={scanning}
        onClick={() => inputRef.current?.click()}
        title="Scan receipt or transfer screenshot"
        aria-label="Scan receipt image"
        className="shrink-0"
      >
        {scanning ? (
          <Loader2 className="size-4 animate-spin" />
        ) : (
          <ImageIcon className="size-4" />
        )}
      </Button>
    </>
  );
}
