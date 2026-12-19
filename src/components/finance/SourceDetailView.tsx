import { useState } from "react";
import { ArrowLeft, ArrowRight, Loader2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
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
import { Separator } from "@/components/ui/separator";
import { Switch } from "@/components/ui/switch";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { TypeStatusIcon } from "@/components/finance/Icons";
import { formatPesoCompact } from "@/lib/gas";
import type { SourceItem } from "@/types/finance";

const POSITIVE_REASONS = ["Interest", "Cashback", "Refund", "Other"] as const;
const NEGATIVE_REASONS = ["Expense", "Fee", "Other"] as const;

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
  const [shouldLog, setShouldLog] = useState(false);
  const [reason, setReason] = useState<string>("Interest");
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  const parsedBalance = Number(balance);
  const isValidBalance = balance.trim() !== "" && Number.isFinite(parsedBalance);
  const diff =
    !isNew && isValidBalance
      ? Math.round((parsedBalance - originalBalance) * 100) / 100
      : 0;
  const hasDiff = Math.abs(diff) >= 0.005;
  const isPositiveDiff = diff > 0;
  const reasonOptions = isPositiveDiff ? POSITIVE_REASONS : NEGATIVE_REASONS;
  const activeReason = (reasonOptions as readonly string[]).includes(reason)
    ? reason
    : reasonOptions[0];
  const diffLabel = `${isPositiveDiff ? "+" : "-"}${formatPesoCompact(Math.abs(diff))}`;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;
    onSave({
      id: source?.id,
      name: trimmed,
      currentBalance: Number(balance) || 0,
      type,
      ...(hasDiff && shouldLog
        ? {
            logDiff: {
              amount: Math.abs(diff),
              type: isPositiveDiff ? "Income" : "Expense",
              reason: activeReason,
            },
          }
        : {}),
    });
  };

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-[432px] flex-col gap-4 px-4 pt-3 pb-8">
      <header className="flex items-center gap-3">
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
        <div className="min-w-0">
          <h1 className="truncate text-xl font-semibold tracking-tight text-foreground">
            {isNew ? "New Source" : source.name}
          </h1>
          <p className="text-xs font-medium text-muted-foreground">
            {isNew ? "Add account or wallet" : "Edit Source"}
          </p>
        </div>
      </header>

      <form id="sourceForm" onSubmit={handleSubmit} className="flex flex-col gap-4">
        <Card>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="editSourceBalance">Balance</Label>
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
                  if (e.target.value.trim() === "") setShouldLog(false);
                }}
                className="tabular-nums w-full bg-transparent text-3xl font-semibold tracking-tight text-foreground outline-none placeholder:text-[var(--ink-3)]"
              />
            </div>
          </div>

          {hasDiff && (
            <div className="flex flex-col gap-2.5 border-t border-border pt-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-xs tabular-nums">
                  <span className="text-muted-foreground">
                    {formatPesoCompact(originalBalance)}
                  </span>
                  <ArrowRight className="size-3 text-muted-foreground" />
                  <Badge
                    variant={isPositiveDiff ? "success" : "primary"}
                    className="tabular-nums"
                  >
                    {diffLabel}
                  </Badge>
                </div>

                <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-foreground">
                  <span>{isPositiveDiff ? "Log Income" : "Log Expense"}</span>
                  <Switch
                    checked={shouldLog}
                    onCheckedChange={(checked) => {
                      const next = Boolean(checked);
                      if (next) {
                        setReason(
                          isPositiveDiff
                            ? POSITIVE_REASONS[0]
                            : NEGATIVE_REASONS[0],
                        );
                      }
                      setShouldLog(next);
                    }}
                  />
                </label>
              </div>

              {shouldLog && (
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
              )}
            </div>
          )}
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Details</CardTitle>
          </CardHeader>
          <Field>
            <FieldLabel>Name</FieldLabel>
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

        <Button type="submit" className="w-full" disabled={saving || !name.trim()}>
          {saving ? (
            <>
              <Loader2 className="size-4 animate-spin" />
              Saving...
            </>
          ) : hasDiff && shouldLog ? (
            `Save & Log ${activeReason}`
          ) : (
            "Save"
          )}
        </Button>

        {!isNew && (
          <div className="flex flex-col gap-2.5 pt-1">
            <Separator />
            <Button
              type="button"
              variant="ghost"
              className="w-full text-destructive hover:bg-[var(--brand-red-tint)] hover:text-destructive"
              disabled={saving}
              onClick={() => setConfirmingDelete(true)}
            >
              Delete
            </Button>
            <Dialog open={confirmingDelete} onOpenChange={setConfirmingDelete}>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Delete {source.name}?</DialogTitle>
                  <DialogDescription>
                    This removes the source permanently.
                  </DialogDescription>
                </DialogHeader>
                <div className="grid grid-cols-2 gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    className="w-full"
                    disabled={saving}
                    onClick={() => setConfirmingDelete(false)}
                  >
                    Cancel
                  </Button>
                  <Button
                    type="button"
                    variant="destructive"
                    className="w-full"
                    disabled={saving}
                    onClick={() => {
                      setConfirmingDelete(false);
                      onDelete(source.id || source.name);
                    }}
                  >
                    Delete
                  </Button>
                </div>
              </DialogContent>
            </Dialog>
          </div>
        )}
      </form>
    </div>
  );
}
