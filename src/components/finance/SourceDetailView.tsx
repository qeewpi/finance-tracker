import { useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Loader2,
  MoreHorizontal,
  Trash2,
} from "lucide-react";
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
import { Switch } from "@/components/ui/switch";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { TypeStatusIcon } from "@/components/finance/Icons";
import { PageHeader } from "@/components/finance/PageHeader";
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
  const [menuOpen, setMenuOpen] = useState(false);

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
  const canSave = name.trim() !== "";
  const isDirty = isNew
    ? true
    : name.trim() !== (source.name || "").trim() ||
      hasDiff ||
      type !== (source.type ?? "Spendable");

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
      <PageHeader
        title={isNew ? "New Source" : source.name}
        left={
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
        }
        right={
          <>
            {!isNew && (
              <Button
                type="button"
                variant="outline"
                size="icon"
                onClick={() => setMenuOpen(true)}
                title="More options"
                aria-label="More options"
              >
                <MoreHorizontal className="size-4" />
              </Button>
            )}
            <Button
              type="submit"
              form="sourceForm"
              size="icon"
              disabled={saving || !canSave || (!isNew && !isDirty)}
              title={
                hasDiff && shouldLog
                  ? `Save & Log ${activeReason}`
                  : isNew
                    ? "Add source"
                    : "Save changes"
              }
              aria-label={
                hasDiff && shouldLog
                  ? `Save & Log ${activeReason}`
                  : isNew
                    ? "Add source"
                    : "Save changes"
              }
            >
              {saving ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <Check className="size-4" />
              )}
            </Button>
          </>
        }
      />

      {!isNew && (
        <>
          <Dialog open={menuOpen} onOpenChange={setMenuOpen}>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Options</DialogTitle>
              </DialogHeader>
              <div className="flex flex-col gap-2">
                <Button
                  type="button"
                  variant="ghost-destructive"
                  className="w-full justify-start"
                  disabled={saving}
                  onClick={() => {
                    setMenuOpen(false);
                    setConfirmingDelete(true);
                  }}
                >
                  <Trash2 className="size-4" />
                  Delete
                </Button>
              </div>
            </DialogContent>
          </Dialog>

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
        </>
      )}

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

                <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-muted-foreground">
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
                <ToggleGroup<string>
                  value={[activeReason]}
                  onValueChange={(next) => {
                    const picked = next[0];
                    if (picked) setReason(picked);
                  }}
                  aria-label="Reason for difference"
                  className="w-full"
                >
                  {reasonOptions.map((item) => (
                    <ToggleGroupItem
                      key={item}
                      value={item}
                      variant={isPositiveDiff ? "income" : "expense"}
                      className="flex-1"
                    >
                      {item}
                    </ToggleGroupItem>
                  ))}
                </ToggleGroup>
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
      </form>
    </div>
  );
}
