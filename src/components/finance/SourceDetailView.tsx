import { useState } from "react";
import { ArrowLeft, ArrowRight, Loader2, RotateCcw } from "lucide-react";
import { Badge } from "@/components/ui/badge";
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
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { TypeStatusIcon } from "@/components/finance/Icons";
import { formatPesoCompact } from "@/lib/gas";
import type { SourceItem } from "@/types/finance";

const POSITIVE_REASONS = ["Interest", "Cashback", "Refund", "Adjustment"] as const;
const NEGATIVE_REASONS = ["Missed expense", "Fee", "Adjustment"] as const;

interface SourceDetailViewProps {
  source: SourceItem | null;
  saving: boolean;
  onBack: () => void;
  onSave: (payload: {
    id?: string;
    name: string;
    currentBalance: number;
    type: "Spendable" | "Savings";
    logDiff?: {
      amount: number;
      type: "Income" | "Expense";
      reason: string;
    };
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
  const originalBalance = Number(source?.currentBalance ?? 0);
  const [name, setName] = useState(source?.name ?? "");
  const [balance, setBalance] = useState(
    source ? String(source.currentBalance ?? 0) : "",
  );
  const [type, setType] = useState<"Spendable" | "Savings">(
    source?.type ?? "Spendable",
  );
  const [showLogOptions, setShowLogOptions] = useState(false);
  const [reason, setReason] = useState<string>("Interest");

  const parsedBalance = Number(balance);
  const isValidBalance = balance.trim() !== "" && Number.isFinite(parsedBalance);
  const diff = !isNew && isValidBalance
    ? Math.round((parsedBalance - originalBalance) * 100) / 100
    : 0;
  const hasDiff = Math.abs(diff) >= 0.005;
  const isPositiveDiff = diff > 0;
  const reasonOptions = isPositiveDiff ? POSITIVE_REASONS : NEGATIVE_REASONS;
  const activeReason = (reasonOptions as readonly string[]).includes(reason)
    ? reason
    : reasonOptions[0];
  const diffLabel = `${isPositiveDiff ? "+" : "-"}${formatPesoCompact(Math.abs(diff))}`;

  const handleReset = () => {
    setName(source?.name ?? "");
    setBalance(source ? String(source.currentBalance ?? 0) : "");
    setType(source?.type ?? "Spendable");
    setShowLogOptions(false);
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

  const handleSaveWithLog = () => {
    const trimmed = name.trim();
    if (!trimmed || !hasDiff) return;
    onSave({
      id: source?.id,
      name: trimmed,
      currentBalance: Number(balance) || 0,
      type,
      logDiff: {
        amount: Math.abs(diff),
        type: isPositiveDiff ? "Income" : "Expense",
        reason: activeReason,
      },
    });
  };

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-[432px] flex-col gap-4 px-4 pt-3 pb-8">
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
            <Label htmlFor="editSourceBalance">
              {isNew ? "Current Balance" : "Type what your bank app shows"}
            </Label>
            <div className="flex items-center gap-2 rounded-md border border-border bg-card px-3.5 py-2.5 focus-within:border-ring focus-within:outline-2 focus-within:-outline-offset-1 focus-within:outline-ring/40">
              <span className="text-2xl font-semibold text-muted-foreground">₱</span>
              <input
                id="editSourceBalance"
                type="number"
                step="0.01"
                min="0"
                inputMode="decimal"
                placeholder="0.00"
                value={balance}
                onChange={(e) => {
                  setBalance(e.target.value);
                  if (e.target.value.trim() === "") setShowLogOptions(false);
                }}
                className="tabular-nums w-full bg-transparent text-3xl font-semibold tracking-tight text-foreground outline-none placeholder:text-[var(--ink-3)]"
              />
            </div>
          </div>

          {hasDiff && (
            <div className="flex flex-col gap-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-secondary px-3 py-2.5">
                <div className="flex items-center gap-1.5 text-xs tabular-nums">
                  <span className="text-muted-foreground">
                    {formatPesoCompact(originalBalance)}
                  </span>
                  <ArrowRight className="size-3 text-muted-foreground" />
                  <span className="font-semibold text-foreground">
                    {formatPesoCompact(parsedBalance)}
                  </span>
                </div>
                <Badge
                  variant={isPositiveDiff ? "success" : "primary"}
                  className="tabular-nums"
                >
                  {diffLabel} {isPositiveDiff ? "higher" : "lower"}
                </Badge>
              </div>

              {showLogOptions && (
                <div className="flex flex-col gap-2 rounded-lg border border-border bg-secondary/50 p-2.5">
                  <span className="text-xs font-medium text-muted-foreground">
                    Record {diffLabel} {isPositiveDiff ? "Income" : "Expense"} as:
                  </span>
                  <div className="no-scrollbar flex overflow-x-auto pb-0.5">
                    <ToggleGroup<string>
                      value={[activeReason]}
                      onValueChange={(next) => {
                        const picked = next[0];
                        if (picked) setReason(picked);
                      }}
                      aria-label="Reason for difference"
                    >
                      {reasonOptions.map((item) => (
                        <ToggleGroupItem
                          key={item}
                          value={item}
                          variant={isPositiveDiff ? "income" : "expense"}
                        >
                          {item}
                        </ToggleGroupItem>
                      ))}
                    </ToggleGroup>
                  </div>
                </div>
              )}

              <div className="flex flex-col gap-2">
                <Button
                  type="submit"
                  className="w-full"
                  disabled={saving || !name.trim()}
                >
                  {saving ? (
                    <>
                      <Loader2 className="size-4 animate-spin" />
                      Saving...
                    </>
                  ) : showLogOptions ? (
                    "Update balance only (skip recording)"
                  ) : (
                    "Update balance only"
                  )}
                </Button>

                {showLogOptions ? (
                  <Button
                    type="button"
                    variant="outline"
                    className="w-full"
                    disabled={saving || !name.trim()}
                    onClick={handleSaveWithLog}
                  >
                    {`Confirm: Save + record ${activeReason} (${diffLabel})`}
                  </Button>
                ) : (
                  <Button
                    type="button"
                    variant="outline"
                    className="w-full"
                    disabled={saving}
                    onClick={() => {
                      setReason(isPositiveDiff ? POSITIVE_REASONS[0] : NEGATIVE_REASONS[0]);
                      setShowLogOptions(true);
                    }}
                  >
                    {`Also record ${diffLabel} as ${isPositiveDiff ? "Income" : "Expense"}`}
                  </Button>
                )}

                <p className="text-xs text-muted-foreground">
                  {showLogOptions ? (
                    <>
                      Updates balance to{" "}
                      <span className="font-medium tabular-nums text-foreground">
                        {formatPesoCompact(parsedBalance)}
                      </span>{" "}
                      and logs{" "}
                      <span className="font-medium text-foreground">
                        “{name.trim() || "Source"} {activeReason}”
                      </span>
                      .
                    </>
                  ) : (
                    <>
                      Tap <span className="font-medium text-foreground">Update balance only</span>{" "}
                      to quietly fix the balance with no extra row.
                    </>
                  )}
                </p>
              </div>
            </div>
          )}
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

        {!hasDiff && (
          <Button type="submit" className="w-full" disabled={saving || !name.trim()}>
            {saving ? (
              <>
                <Loader2 className="size-4 animate-spin" />
                Saving...
              </>
            ) : (
              "Save"
            )}
          </Button>
        )}

        <div className={`grid gap-2.5 ${isNew ? "grid-cols-1" : "grid-cols-2"}`}>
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
        </div>
      </form>
    </div>
  );
}
