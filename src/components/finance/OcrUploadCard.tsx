import { useRef, useState } from "react";
import { Camera, Loader2, Sparkles } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { runGas } from "@/lib/gas";
import type { ParsedExpenseResult } from "@/types/finance";

interface OcrUploadCardProps {
  accounts: string[];
  categories: string[];
  today: string;
  onParsed: (result: ParsedExpenseResult) => void;
}

/**
 * Resizes and compresses an image file to JPEG base64 (max 1280px wide)
 * so google.script.run payloads stay small and fast.
 */
async function compressImageToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Failed to read image file."));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("Invalid image file."));
      img.onload = () => {
        const maxWidth = 1280;
        const scale = img.width > maxWidth ? maxWidth / img.width : 1;
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          reject(new Error("Canvas not supported."));
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const dataUrl = canvas.toDataURL("image/jpeg", 0.85);
        const base64 = dataUrl.split(",")[1] || "";
        resolve(base64);
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export function OcrUploadCard({
  accounts,
  categories,
  today,
  onParsed,
}: OcrUploadCardProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [scanning, setScanning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [parsedSuccess, setParsedSuccess] = useState(false);

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    setError(null);
    setParsedSuccess(false);
    setScanning(true);

    try {
      const base64 = await compressImageToBase64(file);
      const result = await runGas<ParsedExpenseResult>(
        "parseExpenseImage",
        base64,
        "image/jpeg",
        { accounts, categories, today },
      );
      onParsed(result);
      setParsedSuccess(true);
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
            <Sparkles className="size-3.5 text-primary shrink-0" />
            <span className="text-[15.5px] font-semibold leading-[1.2] tracking-[-0.045em] text-foreground whitespace-nowrap">
              Scan Receipt
            </span>
            {parsedSuccess && (
              <Badge variant="success" className="text-[10px] shrink-0">
                Auto-filled
              </Badge>
            )}
          </div>
          <p className="text-xs font-medium text-muted-foreground mt-1">
            Upload a MariBank, GCash, or receipt screenshot to pre-fill fields.
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={scanning}
          onClick={() => inputRef.current?.click()}
          className="shrink-0"
        >
          {scanning ? (
            <>
              <Loader2 className="h-4 w-4 mr-1.5 animate-spin" />
              Scanning...
            </>
          ) : (
            <>
              <Camera className="h-4 w-4 mr-1.5" />
              Upload
            </>
          )}
        </Button>
      </div>
      {error && (
        <p className="text-xs text-destructive mt-2">{error}</p>
      )}
    </Card>
  );
}
