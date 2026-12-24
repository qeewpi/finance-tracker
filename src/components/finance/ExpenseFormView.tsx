import { useMemo, useState } from "react";
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock,
  Loader2,
  MoreHorizontal,
  Trash2,
  X,
} from "lucide-react";
import {
  Autocomplete,
  AutocompleteContent,
  AutocompleteEmpty,
  AutocompleteInput,
  AutocompleteItem,
  AutocompleteList,
} from "@/components/ui/autocomplete";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Collapsible,
  CollapsiblePanel,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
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
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { OcrUploadCard } from "@/components/finance/OcrUploadCard";
import { PageHeader } from "@/components/finance/PageHeader";
import { formatPesoCompact } from "@/lib/gas";
import type {
  AppBootstrapData,
  CatalogItem,
  ExpenseEntryPayload,
  ParsedExpenseResult,
  RecentExpenseItem,
  Transaction,
} from "@/types/finance";

const CATEGORY_BY_TYPE: Record<string, string[]> = {
  Expense: [
    "Loan / BNPL",
    "Bills & Utilities",
    "Food & Drinks",
    "Personal Care & Health",
    "Personal Transfer",
    "Shopping & Tech",
    "Leisure & Stays",
    "Gifts",
    "Groceries",
    "Household Items",
    "Transport & Delivery",
    "Cats",
  ],
  Income: ["Salary / Income"],
};

function getTypeToggleVariant(
  txType: string,
): "expense" | "income" | "default" {
  if (txType === "Expense") return "expense";
  if (txType === "Income") return "income";
  return "default";
}

function getCategoriesForType(
  txType: string,
  allCategories: string[],
): string[] {
  const mapped = CATEGORY_BY_TYPE[txType];
  if (mapped) return mapped;
  return allCategories;
}

function formatTime12(time24: string): string {
  const [hStr, mStr] = time24.split(":");
  const hNum = Number(hStr);
  if (!Number.isFinite(hNum) || !mStr) return time24;
  const suffix = hNum >= 12 ? "PM" : "AM";
  const h12 = hNum % 12 || 12;
  return `${h12}:${mStr.slice(0, 2)} ${suffix}`;
}

function getCurrentTime24(): string {
  const now = new Date();
  const hh = String(now.getHours()).padStart(2, "0");
  const mm = String(now.getMinutes()).padStart(2, "0");
  return `${hh}:${mm}`;
}

function getOrdinalDay(dateIso: string): string {
  const day = Number(dateIso.split("-")[2]);
  if (!Number.isFinite(day) || day < 1 || day > 31) return "the same day";
  const mod100 = day % 100;
  if (mod100 >= 11 && mod100 <= 13) return `${day}th`;
  switch (day % 10) {
    case 1:
      return `${day}st`;
    case 2:
      return `${day}nd`;
    case 3:
      return `${day}rd`;
    default:
      return `${day}th`;
  }
}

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

function StringAutocomplete({
  options,
  value,
  onValueChange,
  placeholder,
  required,
}: {
  options: string[];
  value: string;
  onValueChange: (value: string) => void;
  placeholder: string;
  required?: boolean;
}) {
  return (
    <Autocomplete items={options} value={value} onValueChange={onValueChange}>
      <AutocompleteInput placeholder={placeholder} required={required} />
      <AutocompleteContent>
        <AutocompleteList>
          {(opt: string) => (
            <AutocompleteItem key={opt} value={opt}>
              <span className="truncate font-medium text-foreground">{opt}</span>
            </AutocompleteItem>
          )}
        </AutocompleteList>
      </AutocompleteContent>
    </Autocomplete>
  );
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
  const types = useMemo(() => {
    const allowed = (bootstrap?.types ?? []).filter(
      (t) => t === "Expense" || t === "Income",
    );
    return allowed.length ? allowed : ["Expense", "Income"];
  }, [bootstrap?.types]);
  const statuses = useMemo(() => {
    const allowed = (bootstrap?.statuses ?? []).filter(
      (s) => s === "Completed" || s === "Pending",
    );
    return allowed.length ? allowed : ["Completed", "Pending"];
  }, [bootstrap?.statuses]);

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
  const [status, setStatus] = useState(editingTx?.status || "Completed");
  const [date, setDate] = useState(editingTx?.dateIso || today);
  const [time, setTime] = useState(editingTx?.timeIso || "");
  const [deadline, setDeadline] = useState(editingTx?.deadlineIso || "");
  const [notes, setNotes] = useState(editingTx?.notes || "");
  const [isRecurring, setIsRecurring] = useState(false);
  const [recurringUntil, setRecurringUntil] = useState("");
  const [moreOpen, setMoreOpen] = useState(
    Boolean(
      editingTx?.storePlatform || editingTx?.timeIso || editingTx?.notes,
    ),
  );
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  const showDeadline = type === "Expense" && status === "Pending";
  const moreSummaryText = useMemo(() => {
    const parts: string[] = [];
    if (storePlatform.trim()) parts.push(storePlatform.trim());
    if (time.trim()) parts.push(formatTime12(time.trim()));
    if (notes.trim()) parts.push("Note");
    if (!isEditing && isRecurring) parts.push("Monthly");
    return parts.length > 0 ? parts.join(" · ") : "Optional";
  }, [storePlatform, time, notes, isEditing, isRecurring]);

  const canSave =
    amount.trim() !== "" &&
    Number.isFinite(Number(amount)) &&
    description.trim() !== "" &&
    account.trim() !== "" &&
    date.trim() !== "";

  const isDirty = useMemo(() => {
    if (!editingTx) return true;
    return (
      Number(amount) !== Number(editingTx.amount) ||
      type !== (editingTx.type || "Expense") ||
      description.trim() !== (editingTx.description || "").trim() ||
      account.trim() !== (editingTx.account || "").trim() ||
      category.trim() !== (editingTx.category || "").trim() ||
      storePlatform.trim() !== (editingTx.storePlatform || "").trim() ||
      status !== (editingTx.status || "Completed") ||
      date !== (editingTx.dateIso || today) ||
      time !== (editingTx.timeIso || "") ||
      deadline !== (editingTx.deadlineIso || "") ||
      notes.trim() !== (editingTx.notes || "").trim()
    );
  }, [
    editingTx,
    amount,
    type,
    description,
    account,
    category,
    storePlatform,
    status,
    date,
    time,
    deadline,
    notes,
    today,
  ]);

  // Quick-fill state
  const [quickQuery, setQuickQuery] = useState("");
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
      .map((item, idx) => ({
        id: `cat-${idx}-${item.name}`,
        label: item.name,
        kind: "catalog" as const,
        item,
      }));

    const matchedRecent = recent
      .filter(
        (r) =>
          !q ||
          r.name.toLowerCase().includes(q) ||
          r.category.toLowerCase().includes(q) ||
          r.account.toLowerCase().includes(q),
      )
      .slice(0, 8)
      .map((item, idx) => ({
        id: `rec-${idx}-${item.name}`,
        label: item.name,
        kind: "recent" as const,
        item,
      }));

    return [...matchedCatalog, ...matchedRecent].slice(0, 12);
  }, [quickQuery, bootstrap]);

  const availableCategories = useMemo(() => {
    const base = getCategoriesForType(type, bootstrap?.categories ?? []);
    return Array.from(
      new Set([...base, ...(category ? [category] : [])]),
    );
  }, [type, bootstrap?.categories, category]);

  const handleTypeChange = (nextType: string) => {
    setType(nextType);
    const allowed = getCategoriesForType(nextType, bootstrap?.categories ?? []);
    if (allowed.length === 1) {
      setCategory(allowed[0]);
    } else if (category && !allowed.includes(category)) {
      setCategory("");
    }
  };

  const resetForm = () => {
    setAmount("");
    setType("Expense");
    setDescription("");
    setAccount("");
    setCategory("");
    setStorePlatform("");
    setStatus("Completed");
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
    deadline: type === "Expense" && status === "Pending" ? deadline : "",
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
    <div className="mx-auto flex min-h-dvh w-full max-w-[432px] flex-col gap-4 px-4 pt-3 pb-8">
      {/* Header */}
      <PageHeader
        title={isEditing ? "Edit Entry" : "New Entry"}
        left={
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
        }
        right={
          <>
            {isEditing && editingTx && (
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
              form="expenseForm"
              size="icon"
              disabled={saving || !canSave || (isEditing && !isDirty)}
              title={isEditing ? "Save changes" : "Add entry"}
              aria-label={isEditing ? "Save changes" : "Add entry"}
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

      {isEditing && editingTx && (
        <>
          <Dialog open={menuOpen} onOpenChange={setMenuOpen}>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Options</DialogTitle>
              </DialogHeader>
              <div className="flex flex-col gap-2">
                {editingTx.status === "Pending" && onMarkPaid && (
                  <>
                    <Button
                      type="button"
                      variant="success"
                      className="w-full justify-start"
                      disabled={saving}
                      onClick={() => {
                        setMenuOpen(false);
                        onMarkPaid(editingTx.row);
                      }}
                    >
                      <CheckCircle2 className="size-4" />
                      Mark as Completed
                    </Button>
                    <Separator />
                  </>
                )}
                <Button
                  type="button"
                  variant="destructive"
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
                <DialogTitle>Delete entry?</DialogTitle>
                <DialogDescription>
                  This permanently removes{" "}
                  <span className="font-medium text-foreground">
                    {editingTx.description}
                  </span>
                  .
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
                    onDelete(editingTx.row);
                  }}
                >
                  Delete
                </Button>
              </div>
            </DialogContent>
          </Dialog>
        </>
      )}

      <form
        id="expenseForm"
        onSubmit={(e) => handleFormSubmit(e, false)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && e.target instanceof HTMLInputElement) {
            e.preventDefault();
            e.target.blur();
          }
        }}
        className="flex flex-col gap-3.5"
        autoComplete="off"
      >
        {/* Unified Quick-Fill + Icon-only Receipt Scan (New entries only) */}
        {!isEditing && (
          <div className="flex flex-col gap-2">
            <div className="flex items-center gap-2">
              <div className="min-w-0 flex-1">
                {bootstrapLoading ? (
                  <Skeleton className="h-10 w-full rounded-md" />
                ) : (
                  <Autocomplete
                    items={quickResults}
                    value={quickQuery}
                    onValueChange={setQuickQuery}
                    itemToStringValue={(entry) => entry.label}
                    filter={null}
                  >
                    <AutocompleteInput placeholder="Quick-fill catalog or recent..." />
                    <AutocompleteContent>
                      <AutocompleteEmpty>No matching items</AutocompleteEmpty>
                      <AutocompleteList>
                        {(entry: (typeof quickResults)[number]) =>
                          entry.kind === "catalog" ? (
                            <AutocompleteItem
                              key={entry.id}
                              value={entry}
                              onClick={() => applyCatalogItem(entry.item)}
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
                            </AutocompleteItem>
                          ) : (
                            <AutocompleteItem
                              key={entry.id}
                              value={entry}
                              onClick={() => applyRecentItem(entry.item)}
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
                            </AutocompleteItem>
                          )
                        }
                      </AutocompleteList>
                    </AutocompleteContent>
                  </Autocomplete>
                )}
              </div>

              <OcrUploadCard
                accounts={bootstrap?.accounts ?? []}
                categories={bootstrap?.categories ?? []}
                categoriesByType={CATEGORY_BY_TYPE}
                storePlatforms={bootstrap?.storePlatforms ?? []}
                types={types}
                statuses={statuses}
                today={today}
                onParsed={(res: ParsedExpenseResult) => {
                  if (res.amount > 0) setAmount(String(res.amount));
                  if (res.date) setDate(res.date);
                  if (res.time) setTime(res.time);
                  if (res.deadline) setDeadline(res.deadline);
                  if (res.description) setDescription(res.description);
                  if (res.account) setAccount(res.account);
                  if (res.category) setCategory(res.category);
                  if (res.storePlatform) setStorePlatform(res.storePlatform);
                  if (res.type) setType(res.type);
                  if (res.status) setStatus(res.status);
                  if (res.notes) setNotes(res.notes);
                  if (res.storePlatform || res.time || res.notes) {
                    setMoreOpen(true);
                  }
                }}
              />
            </div>

            {selectedCatalog && (
              <div className="flex flex-col gap-3 rounded-lg border border-border bg-secondary p-3">
                <div className="flex items-center justify-between gap-2">
                  <Badge variant="primary">{selectedCatalog.name}</Badge>
                  <button
                    type="button"
                    onClick={() => setSelectedCatalog(null)}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-sm text-xs font-medium text-muted-foreground outline-none hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                  >
                    <X className="size-3.5" />
                    Clear
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <Field className="gap-1">
                    <FieldLabel>Unit Price</FieldLabel>
                    <Input
                      readOnly
                      value={formatPesoCompact(selectedCatalog.unitPrice)}
                      className="bg-card"
                    />
                  </Field>
                  <Field className="gap-1">
                    <FieldLabel>Quantity</FieldLabel>
                    <Input
                      type="number"
                      min="1"
                      step="1"
                      value={quantity}
                      onChange={(e) => handleQuantityChange(e.target.value)}
                      className="bg-card"
                    />
                  </Field>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Amount & Type */}
        <Card>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="amountInput">Amount</Label>
            <div className="flex items-center gap-2 rounded-md border border-border bg-card px-3.5 py-2.5 focus-within:border-ring focus-within:outline-2 focus-within:-outline-offset-1 focus-within:outline-ring/40">
              <span className="text-2xl font-semibold text-muted-foreground">₱</span>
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
                className="tabular-nums w-full bg-transparent text-3xl font-semibold tracking-tight text-foreground outline-none placeholder:text-[var(--ink-3)]"
              />
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <Label>Type</Label>
            <ToggleGroup<string>
              value={[type]}
              onValueChange={(next) => {
                const picked = next[0];
                if (picked) handleTypeChange(picked);
              }}
              aria-label="Type"
              className="no-scrollbar flex w-full overflow-x-auto"
            >
              {types.map((t) => (
                <ToggleGroupItem
                  key={t}
                  value={t}
                  variant={getTypeToggleVariant(t)}
                  className="flex-1"
                >
                  {t}
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
          </div>
        </Card>

        {/* Details (core fields) */}
        <Card>
          <CardHeader>
            <CardTitle>Details</CardTitle>
          </CardHeader>

          <Field>
            <FieldLabel>Description</FieldLabel>
            <Input
              placeholder="e.g. Coffee, PLDT Bill, Salary"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              required
            />
          </Field>

          <Field>
            <FieldLabel>Source</FieldLabel>
            {!isEditing && bootstrapLoading ? (
              <Skeleton className="h-10 w-full rounded-md" />
            ) : (
              <StringAutocomplete
                options={bootstrap?.accounts ?? []}
                value={account}
                onValueChange={setAccount}
                placeholder="Maya, MariBank..."
                required
              />
            )}
          </Field>

          <div className="flex flex-col gap-1.5">
            <Label>Status</Label>
            <ToggleGroup<string>
              value={[status]}
              onValueChange={(next) => {
                const picked = next[0];
                if (picked) setStatus(picked);
              }}
              aria-label="Status"
              className="flex w-full"
            >
              {statuses.map((s) => (
                <ToggleGroupItem
                  key={s}
                  value={s}
                  variant={s === "Pending" ? "primary" : "default"}
                  className="flex-1"
                >
                  {s}
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
          </div>

          {isEditing && editingTx?.status === "Pending" && onMarkPaid && (
            <Button
              type="button"
              variant="success"
              className="w-full"
              disabled={saving}
              onClick={() => onMarkPaid(editingTx.row)}
            >
              <CheckCircle2 className="size-4" />
              Mark as Completed
            </Button>
          )}

          <Field>
            <FieldLabel>Category</FieldLabel>
            {!isEditing && bootstrapLoading ? (
              <Skeleton className="h-10 w-full rounded-md" />
            ) : (
              <div
                className="flex flex-wrap gap-1.5"
                role="radiogroup"
                aria-label="Category"
              >
                {availableCategories.map((cat) => {
                  const isSelected = category === cat;
                  return (
                    <button
                      key={cat}
                      type="button"
                      role="radio"
                      aria-checked={isSelected}
                      onClick={() => setCategory(cat)}
                      className={`inline-flex cursor-pointer items-center rounded-full border px-3 py-1.5 text-xs font-medium transition-colors outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring ${
                        isSelected
                          ? "border-foreground bg-foreground text-background font-semibold"
                          : "border-border bg-card text-muted-foreground hover:bg-secondary hover:text-foreground"
                      }`}
                    >
                      {cat}
                    </button>
                  );
                })}
              </div>
            )}
          </Field>

          <div className={showDeadline ? "grid grid-cols-2 gap-2.5" : "grid grid-cols-1 gap-2.5"}>
            <Field>
              <FieldLabel>Date</FieldLabel>
              <Input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="min-w-0 w-full appearance-none"
                required
              />
            </Field>
            {showDeadline && (
              <Field>
                <FieldLabel>Deadline</FieldLabel>
                <Input
                  type="date"
                  value={deadline}
                  onChange={(e) => setDeadline(e.target.value)}
                  className="min-w-0 w-full appearance-none"
                />
              </Field>
            )}
          </div>
        </Card>

        {/* Collapsible: More details */}
        <Collapsible open={moreOpen} onOpenChange={setMoreOpen}>
          <Card className="gap-0 overflow-hidden p-0">
            <CollapsibleTrigger className="px-4 py-3">
              <span className="text-sm font-semibold tracking-tight text-foreground">
                More details
              </span>
              <span className="flex min-w-0 items-center gap-2">
                <span className="max-w-[190px] truncate text-xs font-medium text-muted-foreground">
                  {moreSummaryText}
                </span>
                <ChevronDown
                  className={`size-4 shrink-0 text-muted-foreground transition-transform duration-150 ${
                    moreOpen ? "rotate-180" : ""
                  }`}
                />
              </span>
            </CollapsibleTrigger>

            <CollapsiblePanel>
              <div className="flex flex-col gap-3.5 border-t border-border px-4 pt-3.5 pb-4">
                <Field>
                  <FieldLabel>Store / Platform</FieldLabel>
                  <StringAutocomplete
                    options={bootstrap?.storePlatforms ?? []}
                    value={storePlatform}
                    onValueChange={setStorePlatform}
                    placeholder="Shopee, Lazada, Grab..."
                  />
                </Field>

                <Field>
                  <div className="flex items-center justify-between gap-2">
                    <FieldLabel htmlFor="timeInput">Time</FieldLabel>
                    <button
                      type="button"
                      onClick={() => setTime(getCurrentTime24())}
                      className="cursor-pointer rounded-md border border-border bg-secondary px-2 py-0.5 text-xs font-medium text-foreground transition-colors outline-none hover:bg-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                    >
                      Use now ({formatTime12(getCurrentTime24())})
                    </button>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="relative min-w-0 flex-1">
                      <Input
                        id="timeInput"
                        type="time"
                        value={time}
                        onChange={(e) => setTime(e.target.value)}
                        className={`min-w-0 w-full appearance-none ${
                          time ? "" : "text-transparent"
                        }`}
                      />
                      {!time && (
                        <div className="pointer-events-none absolute inset-y-0 left-3 flex items-center gap-2 text-sm text-[var(--ink-3)]">
                          <Clock className="size-3.5 shrink-0" />
                          <span>Select time (optional)</span>
                        </div>
                      )}
                    </div>
                    {time && (
                      <Button
                        type="button"
                        variant="outline"
                        size="icon"
                        onClick={() => setTime("")}
                        title="Clear time"
                        aria-label="Clear time"
                      >
                        <X className="size-4" />
                      </Button>
                    )}
                  </div>
                </Field>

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
                  <div className="-mx-4 flex flex-col gap-3 border-t border-border px-4 pt-3.5">
                    <div className="flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <label
                          htmlFor="repeatMonthlySwitch"
                          className="cursor-pointer text-sm font-medium text-foreground"
                        >
                          Repeat monthly
                        </label>
                        <div className="text-xs text-muted-foreground">
                          {isRecurring
                            ? `Duplicates every ${getOrdinalDay(date)} of the month`
                            : "One-time entry"}
                        </div>
                      </div>
                      <Switch
                        id="repeatMonthlySwitch"
                        checked={isRecurring}
                        onCheckedChange={(checked) => setIsRecurring(Boolean(checked))}
                      />
                    </div>

                    {isRecurring && (
                      <Field>
                        <FieldLabel>Repeat until (optional)</FieldLabel>
                        <Input
                          type="date"
                          value={recurringUntil}
                          onChange={(e) => setRecurringUntil(e.target.value)}
                          className="min-w-0 w-full appearance-none"
                        />
                      </Field>
                    )}
                  </div>
                )}
              </div>
            </CollapsiblePanel>
          </Card>
        </Collapsible>
      </form>
    </div>
  );
}
