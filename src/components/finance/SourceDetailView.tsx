import { useState } from "react";
import { ArrowLeft, Loader2, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { TypeStatusIcon } from "@/components/finance/Icons";
import type { SourceItem } from "@/types/finance";

interface SourceDetailViewProps {
  source: SourceItem | null;
  saving: boolean;
  onBack: () => void;
  onSave: (payload: {
    id?: string;
    name: string;
    currentBalance: number;
    type: "Spendable" | "Savings";
  }) => void;
  onDelete: (idOrName: string) => void;
}

export function SourceDetailView({
  source,
  saving,
  onBack,
  onSave,
  onDelete,
}: SourceDetailViewProps) {
  const isNew = !source;
  const [name, setName] = useState(source?.name ?? "");
  const [balance, setBalance] = useState(
    source ? String(source.currentBalance ?? 0) : "",
  );
  const [type, setType] = useState<"Spendable" | "Savings">(
    source?.type ?? "Spendable",
  );

  const handleReset = () => {
    setName(source?.name ?? "");
    setBalance(source ? String(source.currentBalance ?? 0) : "");
    setType(source?.type ?? "Spendable");
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;
    onSave({
      id: source?.id,
      name: trimmed,
      currentBalance: Number(balance) || 0,
      type,
    });
  };

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-[432px] flex-col gap-4 px-4 pt-3 pb-28">
      <header className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-foreground">
            {isNew ? "New Source" : "Edit Source"}
          </h1>
          <p className="text-xs font-medium text-muted-foreground">
            {isNew ? "Add account or wallet" : source.name}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="icon"
            onClick={onBack}
            title="Back"
            aria-label="Back"
          >
            <ArrowLeft className="size-4" />
          </Button>
          <Button
            type="button"
            variant="outline"
            size="icon"
            onClick={handleReset}
            title="Reset"
            aria-label="Reset"
          >
            <RotateCcw className="size-4" />
          </Button>
        </div>
      </header>

      <form id="sourceForm" onSubmit={handleSubmit} className="flex flex-col gap-4">
        <Card>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="editSourceBalance">Current Balance</Label>
            <div className="flex items-center gap-2 rounded-md border border-border bg-card px-3.5 py-2.5 shadow-2xs focus-within:border-ring focus-within:outline-2 focus-within:-outline-offset-1 focus-within:outline-ring/40">
              <span className="text-2xl font-semibold text-muted-foreground">₱</span>
              <input
                id="editSourceBalance"
                type="number"
                step="0.01"
                min="0"
                inputMode="decimal"
                placeholder="0.00"
                value={balance}
                onChange={(e) => setBalance(e.target.value)}
                className="tabular-nums w-full bg-transparent text-3xl font-semibold tracking-tight text-foreground outline-none placeholder:text-[#a1a1a6]"
              />
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <Label>Type</Label>
            <Select
              value={type}
              onValueChange={(v) => setType(v as "Spendable" | "Savings")}
            >
              <SelectTrigger>
                <div className="flex items-center gap-2">
                  <TypeStatusIcon value={type} />
                  <SelectValue />
                </div>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="Spendable">Spendable</SelectItem>
                <SelectItem value="Savings">Savings</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Details</CardTitle>
          </CardHeader>
          <Field>
            <FieldLabel>Source Name</FieldLabel>
            <Input
              placeholder="e.g. MariBank, GCash"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
          </Field>
        </Card>

        <div
          className={`fixed right-0 bottom-0 left-0 z-40 mx-auto grid max-w-[432px] gap-2.5 bg-gradient-to-t from-background via-background/95 to-transparent px-4 pt-4 pb-5 ${
            isNew ? "grid-cols-2" : "grid-cols-3"
          }`}
        >
          {!isNew && (
            <Button
              type="button"
              variant="destructive"
              className="w-full"
              disabled={saving}
              onClick={() => onDelete(source.id || source.name)}
            >
              Delete
            </Button>
          )}
          <Button
            type="button"
            variant="secondary"
            className="w-full"
            disabled={saving}
            onClick={handleReset}
          >
            Reset
          </Button>
          <Button type="submit" className="w-full" disabled={saving}>
            {saving ? (
              <>
                <Loader2 className="size-4 animate-spin" />
                Saving...
              </>
            ) : (
              "Save"
            )}
          </Button>
        </div>
      </form>
    </div>
  );
}
