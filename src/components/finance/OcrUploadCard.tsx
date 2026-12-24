import { useRef, useState } from "react";
import { Camera, Loader2, Sparkles } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardTitle } from "@/components/ui/card";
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
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Failed to read image file."));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("Invalid or unsupported image file."));
      img.onload = () => {
        const maxWidth = 1600;
        const maxLongEdge = 2200;
        const longEdge = Math.max(img.width, img.height);
        const scale = Math.min(
          1,
          img.width > maxWidth ? maxWidth / img.width : 1,
          longEdge > maxLongEdge ? maxLongEdge / longEdge : 1,
        );
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          reject(new Error("Canvas not supported."));
          return;
        }
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const dataUrl = canvas.toDataURL("image/jpeg", 0.88);
        const base64 = dataUrl.split(",")[1] || "";
        resolve(base64);
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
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
  const [error, setError] = useState<string | null>(null);
  const [scanSummary, setScanSummary] = useState<{
    count: number;
    hasAmount: boolean;
  } | null>(null);

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    if (file.type && !file.type.startsWith("image/")) {
      setError("Please upload an image file.");
      return;
    }
    setError(null);
    setScanSummary(null);
    setScanning(true);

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
      setScanSummary({
        count: countFilledFields(result),
        hasAmount: result.amount > 0,
      });
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to scan screenshot.",
      );
    } finally {
      setScanning(false);
      if (inputRef.current) {
        inputRef.current.value = "";
      }
    }
  };

  return (
    <Card>
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => void handleFile(e.target.files?.[0])}
      />
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <Sparkles className="size-4 text-primary shrink-0" />
            <CardTitle className="whitespace-nowrap">Scan Receipt</CardTitle>
            {scanSummary && (
              <Badge
                variant={scanSummary.hasAmount ? "success" : "warning"}
                className="shrink-0"
              >
                {scanSummary.hasAmount
                  ? `Auto-filled ${scanSummary.count}`
                  : `Partial scan (${scanSummary.count})`}
              </Badge>
            )}
          </div>
          <p className="text-xs font-medium text-muted-foreground mt-1">
            Upload any receipt, transfer, bill, or order screenshot to pre-fill fields.
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          disabled={scanning}
          onClick={() => inputRef.current?.click()}
          className="shrink-0"
        >
          {scanning ? (
            <>
              <Loader2 className="size-4 animate-spin" />
              Scanning...
            </>
          ) : (
            <>
              <Camera className="size-4" />
              Upload
            </>
          )}
        </Button>
      </div>
      {error && (
        <p className="text-xs text-destructive">{error}</p>
      )}
    </Card>
  );
}
