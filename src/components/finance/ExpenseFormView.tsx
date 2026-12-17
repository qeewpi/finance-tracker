import { useMemo, useState } from "react";
import { ArrowLeft, CheckCircle2, Loader2, RotateCcw, Sparkles, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { TypeStatusIcon } from "@/components/finance/Icons";
import { OcrUploadCard } from "@/components/finance/OcrUploadCard";
import { formatPesoCompact } from "@/lib/gas";
import type {
  AppBootstrapData,
  CatalogItem,
  ExpenseEntryPayload,
  ParsedExpenseResult,
  RecentExpenseItem,
  Transaction,
} from "@/types/finance";

interface ExpenseFormViewProps {
  bootstrap: AppBootstrapData | null;
  bootstrapLoading?: boolean;
  editingTx: Transaction | null;
  saving: boolean;
  onBack: () => void;
  onSubmit: (payload: ExpenseEntryPayload, addAnother: boolean) => Promise<boolean>;
  onDelete: (row: number) => void;
  onMarkPaid?: (row: number) => void;
}

export function ExpenseFormView({
  bootstrap,
  bootstrapLoading = false,
  editingTx,
  saving,
  onBack,
  onSubmit,
  onDelete,
  onMarkPaid,
}: ExpenseFormViewProps) {
  const isEditing = Boolean(editingTx);
  const today = bootstrap?.today || new Date().toISOString().slice(0, 10);
  const types = bootstrap?.types?.length
    ? bootstrap.types
    : ["Expense", "Income", "Savings", "Starting Cash"];
  const statuses = bootstrap?.statuses?.length
    ? bootstrap.statuses
    : ["Paid", "Unpaid", "Expected", "On Hand"];

  const [amount, setAmount] = useState(
    editingTx ? String(editingTx.amount) : "",
  );
  const [type, setType] = useState(editingTx?.type || "Expense");
  const [description, setDescription] = useState(editingTx?.description || "");
  const [account, setAccount] = useState(editingTx?.account || "");
  const [category, setCategory] = useState(editingTx?.category || "");
  const [storePlatform, setStorePlatform] = useState(
    editingTx?.storePlatform || "",
  );
  const [status, setStatus] = useState(editingTx?.status || "Paid");
  const [date, setDate] = useState(editingTx?.dateIso || today);
  const [time, setTime] = useState(editingTx?.timeIso || "");
  const [deadline, setDeadline] = useState(editingTx?.deadlineIso || "");
  const [notes, setNotes] = useState(editingTx?.notes || "");
  const [isRecurring, setIsRecurring] = useState(false);
  const [recurringUntil, setRecurringUntil] = useState("");

  // Quick-fill state
  const [quickQuery, setQuickQuery] = useState("");
  const [quickOpen, setQuickOpen] = useState(false);
  const [selectedCatalog, setSelectedCatalog] = useState<CatalogItem | null>(
    null,
  );
  const [quantity, setQuantity] = useState("1");

  const quickResults = useMemo(() => {
    const q = quickQuery.trim().toLowerCase();
    const catalog = bootstrap?.catalog ?? [];
    const recent = bootstrap?.recentExpenses ?? [];

    const matchedCatalog = catalog
      .filter(
        (c) =>
          !q ||
          c.name.toLowerCase().includes(q) ||
          c.category.toLowerCase().includes(q) ||
          c.storePlatform.toLowerCase().includes(q),
      )
      .slice(0, 8)
      .map((item) => ({ kind: "catalog" as const, item }));

    const matchedRecent = recent
      .filter(
        (r) =>
          !q ||
          r.name.toLowerCase().includes(q) ||
          r.category.toLowerCase().includes(q) ||
          r.account.toLowerCase().includes(q),
      )
      .slice(0, 8)
      .map((item) => ({ kind: "recent" as const, item }));

    return [...matchedCatalog, ...matchedRecent].slice(0, 12);
  }, [quickQuery, bootstrap]);

  const resetForm = () => {
    setAmount("");
    setType("Expense");
    setDescription("");
    setAccount("");
    setCategory("");
    setStorePlatform("");
    setStatus("Paid");
    setDate(today);
    setTime("");
    setDeadline("");
    setNotes("");
    setIsRecurring(false);
    setRecurringUntil("");
    setQuickQuery("");
    setSelectedCatalog(null);
    setQuantity("1");
  };

  const applyCatalogItem = (item: CatalogItem) => {
    setSelectedCatalog(item);
    setQuantity("1");
    setAmount(item.unitPrice > 0 ? String(item.unitPrice) : "");
    setDescription(item.name);
    if (item.category) setCategory(item.category);
    if (item.storePlatform) setStorePlatform(item.storePlatform);
    if (item.notes) setNotes(item.notes);
    setQuickQuery("");
    setQuickOpen(false);
  };

  const applyRecentItem = (item: RecentExpenseItem) => {
    setSelectedCatalog(null);
    setAmount(item.amount > 0 ? String(item.amount) : "");
    setDescription(item.name);
    if (item.account) setAccount(item.account);
    if (item.category) setCategory(item.category);
    if (item.storePlatform) setStorePlatform(item.storePlatform);
    if (item.type) setType(item.type);
    if (item.status) setStatus(item.status);
    if (item.notes) setNotes(item.notes);
    setQuickQuery("");
    setQuickOpen(false);
  };

  const handleQuantityChange = (val: string) => {
    setQuantity(val);
    if (selectedCatalog && selectedCatalog.unitPrice > 0) {
      const qty = Math.max(1, Number(val) || 1);
      setAmount((selectedCatalog.unitPrice * qty).toFixed(2));
    }
  };

  const buildPayload = (): ExpenseEntryPayload => ({
    row: editingTx?.row,
    date,
    time,
    description: description.trim(),
    account: account.trim(),
    category: category.trim(),
    storePlatform: storePlatform.trim(),
    type,
    status,
    amount: Number(amount) || 0,
    notes: notes.trim(),
    deadline: type === "Expense" && status === "Unpaid" ? deadline : "",
    isRecurring: !isEditing && isRecurring,
    recurringUntil: !isEditing && isRecurring ? recurringUntil : "",
  });

  const handleFormSubmit = async (
    e: React.FormEvent,
    addAnother: boolean,
  ) => {
    e.preventDefault();
    const ok = await onSubmit(buildPayload(), addAnother);
    if (ok && addAnother) {
      resetForm();
    }
  };

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-[432px] flex-col gap-4 px-4 pt-3 pb-28">
      {/* Header */}
      <header className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-[22px] font-bold tracking-tight text-foreground">
            {isEditing ? "Edit Entry" : "New Entry"}
          </h1>
          <p className="text-xs font-semibold text-muted-foreground">
            Monthly Expenses
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="icon"
            onClick={onBack}
            title="Back to Home"
            aria-label="Back to Home"
          >
            <ArrowLeft className="size-4" />
          </Button>
          {!isEditing && (
            <Button
              type="button"
              variant="outline"
              size="icon"
              onClick={resetForm}
              title="Clear form"
              aria-label="Clear form"
            >
              <RotateCcw className="size-4" />
            </Button>
          )}
        </div>
      </header>

      <form
        id="expenseForm"
        onSubmit={(e) => handleFormSubmit(e, false)}
        className="flex flex-col gap-4"
        autoComplete="off"
      >
        {/* Amount & Type */}
        <Card>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="amountInput">Amount</Label>
            <div className="flex items-center gap-2 rounded-2xl bg-input px-4 py-2.5 focus-within:ring-2 focus-within:ring-ring/30">
              <span className="text-2xl font-bold text-muted-foreground">₱</span>
              <input
                id="amountInput"
                type="number"
                step="0.01"
                min="0"
                inputMode="decimal"
                placeholder="0.00"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                required
                className="tabular-nums w-full bg-transparent text-3xl font-bold tracking-tight text-foreground outline-none placeholder:text-[#a1a1a6]"
              />
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <Label>Type</Label>
            <Select value={type} onValueChange={setType}>
              <SelectTrigger>
                <div className="flex items-center gap-2">
                  <TypeStatusIcon value={type} />
                  <SelectValue />
                </div>
              </SelectTrigger>
              <SelectContent>
                {types.map((t) => (
                  <SelectItem key={t} value={t}>
                    {t}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </Card>

        {/* OCR Screenshot Upload (New entries only) */}
        {!isEditing && (
          <OcrUploadCard
            accounts={bootstrap?.accounts ?? []}
            categories={bootstrap?.categories ?? []}
            today={today}
            onParsed={(res: ParsedExpenseResult) => {
              if (res.amount > 0) setAmount(String(res.amount));
              if (res.date) setDate(res.date);
              if (res.time) setTime(res.time);
              if (res.description) setDescription(res.description);
              if (res.account) setAccount(res.account);
              if (res.category) setCategory(res.category);
              if (res.storePlatform) setStorePlatform(res.storePlatform);
              if (res.type) setType(res.type);
              if (res.status) setStatus(res.status);
              if (res.notes) setNotes(res.notes);
            }}
          />
        )}

        {/* Quick-Fill (New entries only) */}
        {!isEditing && (
          <Card>
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-[15.5px] font-semibold leading-[1.2] tracking-[-0.045em] text-foreground">
                <Sparkles className="size-3.5 text-primary" />
                Quick-Fill
              </span>
              <span className="text-xs font-semibold text-muted-foreground">
                Optional
              </span>
            </div>

            {bootstrapLoading ? (
              <Skeleton className="h-11 w-full rounded-2xl" />
            ) : (
              <div className="relative">
                <Input
                  value={quickQuery}
                  onFocus={() => setQuickOpen(true)}
                  onChange={(e) => {
                    setQuickQuery(e.target.value);
                    setQuickOpen(true);
                  }}
                  placeholder="Search catalog or recent expenses..."
                />

                {quickOpen && quickResults.length > 0 && (
                  <div className="absolute right-0 left-0 z-30 mt-1.5 max-h-60 overflow-y-auto rounded-2xl border border-border bg-popover p-1.5">
                    {quickResults.map((entry, idx) =>
                      entry.kind === "catalog" ? (
                        <button
                          key={`cat-${idx}-${entry.item.name}`}
                          type="button"
                          onClick={() => applyCatalogItem(entry.item)}
                          className="flex w-full cursor-pointer items-center justify-between gap-2 rounded-xl px-3 py-2 text-left hover:bg-accent"
                        >
                          <div className="min-w-0">
                            <div className="truncate text-sm font-semibold text-foreground">
                              {entry.item.name}
                            </div>
                            <div className="truncate text-xs text-muted-foreground">
                              Catalog · {entry.item.category || "Uncategorized"}
                            </div>
                          </div>
                          <Badge variant="primary">
                            {formatPesoCompact(entry.item.unitPrice)}
                          </Badge>
                        </button>
                      ) : (
                        <button
                          key={`rec-${idx}-${entry.item.name}`}
                          type="button"
                          onClick={() => applyRecentItem(entry.item)}
                          className="flex w-full cursor-pointer items-center justify-between gap-2 rounded-xl px-3 py-2 text-left hover:bg-accent"
                        >
                          <div className="min-w-0">
                            <div className="truncate text-sm font-semibold text-foreground">
                              {entry.item.name}
                            </div>
                            <div className="truncate text-xs text-muted-foreground">
                              Recent · {entry.item.account || "General"}
                            </div>
                          </div>
                          <Badge variant="default">
                            {formatPesoCompact(entry.item.amount)}
                          </Badge>
                        </button>
                      ),
                    )}
                  </div>
                )}
              </div>
            )}

            {selectedCatalog && (
              <div className="flex flex-col gap-3 rounded-2xl bg-secondary p-3">
                <div className="flex items-center justify-between gap-2">
                  <Badge variant="primary">{selectedCatalog.name}</Badge>
                  <button
                    type="button"
                    onClick={() => setSelectedCatalog(null)}
                    className="inline-flex cursor-pointer items-center gap-1 text-xs font-semibold text-muted-foreground hover:text-foreground"
                  >
                    <X className="size-3.5" />
                    Clear
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <div className="flex flex-col gap-1">
                    <Label htmlFor="unitPriceDisplay">Unit Price</Label>
                    <Input
                      id="unitPriceDisplay"
                      readOnly
                      value={formatPesoCompact(selectedCatalog.unitPrice)}
                      className="bg-card"
                    />
                  </div>
                  <div className="flex flex-col gap-1">
                    <Label htmlFor="quantityInput">Quantity</Label>
                    <Input
                      id="quantityInput"
                      type="number"
                      min="1"
                      step="1"
                      value={quantity}
                      onChange={(e) => handleQuantityChange(e.target.value)}
                      className="bg-card"
                    />
                  </div>
                </div>
              </div>
            )}
          </Card>
        )}

        {/* Details */}
        <Card>
          <div className="text-[15.5px] font-semibold leading-[1.2] tracking-[-0.045em] text-foreground">
            Details
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="descriptionInput">Description</Label>
            <Input
              id="descriptionInput"
              placeholder="e.g. Coffee, PLDT Bill, Salary"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              required
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="accountInput">Source</Label>
            {!isEditing && bootstrapLoading ? (
              <Skeleton className="h-11 w-full rounded-2xl" />
            ) : (
              <>
                <Input
                  id="accountInput"
                  list="accountOptions"
                  placeholder="e.g. Maya, MariBank, Cash on Hand"
                  value={account}
                  onChange={(e) => setAccount(e.target.value)}
                  required
                />
                <datalist id="accountOptions">
                  {(bootstrap?.accounts ?? []).map((opt) => (
                    <option key={opt} value={opt} />
                  ))}
                </datalist>
              </>
            )}
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="categoryInput">Category</Label>
            {!isEditing && bootstrapLoading ? (
              <Skeleton className="h-11 w-full rounded-2xl" />
            ) : (
              <>
                <Input
                  id="categoryInput"
                  list="categoryOptions"
                  placeholder="e.g. Household Items, Laundry, Food"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  required
                />
                <datalist id="categoryOptions">
                  {(bootstrap?.categories ?? []).map((opt) => (
                    <option key={opt} value={opt} />
                  ))}
                </datalist>
              </>
            )}
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="storePlatformInput">Store / Platform</Label>
            <Input
              id="storePlatformInput"
              list="storePlatformOptions"
              placeholder="e.g. Shopee, Pinduoduo, Lazada (Optional)"
              value={storePlatform}
              onChange={(e) => setStorePlatform(e.target.value)}
            />
            <datalist id="storePlatformOptions">
              {(bootstrap?.storePlatforms ?? []).map((opt) => (
                <option key={opt} value={opt} />
              ))}
            </datalist>
          </div>

          <div className="flex flex-col gap-1.5">
            <Label>Status</Label>
            <Select value={status} onValueChange={setStatus}>
              <SelectTrigger>
                <div className="flex items-center gap-2">
                  <TypeStatusIcon value={status} />
                  <SelectValue />
                </div>
              </SelectTrigger>
              <SelectContent>
                {statuses.map((s) => (
                  <SelectItem key={s} value={s}>
                    {s}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {isEditing && editingTx?.status === "Unpaid" && onMarkPaid && (
              <Button
                type="button"
                className="mt-1.5 w-full bg-[#e9f7ee] text-[#146c2e] hover:bg-[#d8f1e0]"
                disabled={saving}
                onClick={() => onMarkPaid(editingTx.row)}
              >
                <CheckCircle2 className="size-4" />
                Mark as Paid
              </Button>
            )}
          </div>

          {type === "Expense" && status === "Unpaid" && (
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="deadlineInput">Deadline (Optional)</Label>
              <Input
                id="deadlineInput"
                type="date"
                value={deadline}
                onChange={(e) => setDeadline(e.target.value)}
                className="min-w-0 w-full appearance-none"
              />
            </div>
          )}

          <div className="grid grid-cols-2 gap-2.5">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="dateInput">Date</Label>
              <Input
                id="dateInput"
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="min-w-0 w-full appearance-none"
                required
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="timeInput">Time (Optional)</Label>
              <Input
                id="timeInput"
                type="time"
                value={time}
                onChange={(e) => setTime(e.target.value)}
                className="min-w-0 w-full appearance-none"
              />
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="notesInput">Notes</Label>
            <Textarea
              id="notesInput"
              placeholder="Optional memo..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>

          {!isEditing && (
            <div className="flex flex-col gap-3 rounded-2xl bg-secondary p-3.5">
              <label className="flex cursor-pointer items-center gap-2.5 text-sm font-semibold text-foreground">
                <Checkbox
                  checked={isRecurring}
                  onCheckedChange={(checked) => setIsRecurring(Boolean(checked))}
                />
                <span>Repeat monthly</span>
              </label>

              {isRecurring && (
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="recurringUntilInput">Repeat until</Label>
                  <Input
                    id="recurringUntilInput"
                    type="date"
                    value={recurringUntil}
                    onChange={(e) => setRecurringUntil(e.target.value)}
                    className="bg-card"
                  />
                </div>
              )}
            </div>
          )}
        </Card>

        {/* Bottom Action Bar */}
        <div className="fixed right-0 bottom-0 left-0 z-40 mx-auto grid max-w-[432px] grid-cols-2 gap-2.5 bg-gradient-to-t from-background via-background/95 to-transparent px-4 pt-4 pb-5">
          {isEditing && editingTx ? (
            <>
              <Button
                type="button"
                variant="destructive"
                className="w-full"
                disabled={saving}
                onClick={() => onDelete(editingTx.row)}
              >
                Delete
              </Button>
              <Button type="submit" className="w-full" disabled={saving}>
                {saving ? (
                  <>
                    <Loader2 className="size-4 animate-spin" />
                    Updating...
                  </>
                ) : (
                  "Update Entry"
                )}
              </Button>
            </>
          ) : (
            <Button type="submit" className="col-span-2 w-full" disabled={saving}>
              {saving ? (
                <>
                  <Loader2 className="size-4 animate-spin" />
                  Saving...
                </>
              ) : (
                "Save Entry"
              )}
            </Button>
          )}
        </div>
      </form>
    </div>
  );
}
