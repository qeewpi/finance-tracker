import { useMemo, useState } from "react";
import { ArrowLeft, Check, ChevronRight, Loader2, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { dismissToast, showLoadingToast, showToast } from "@/components/ui/toast";
import { ColorDotPicker } from "@/components/finance/ColorDotPicker";
import { ConfirmDialog } from "@/components/finance/ConfirmDialog";
import {
  CATEGORY_ICON_OPTIONS,
  CategoryAvatar,
  CategoryIconGlyph,
  getCategorySoftTintCss,
  resolveCategoryBucket,
  resolveCategoryStyle,
} from "@/components/finance/Icons";
import { PageHeader } from "@/components/finance/PageHeader";
import type { BudgetBucket, CategoryStylesMap } from "@/types/finance";

export interface ManagedCategoryItem {
  id: string;
  name: string;
  count: number;
}

interface CategoryManagerViewProps {
  categories: ManagedCategoryItem[];
  categoryStyles?: CategoryStylesMap;
  onBack: () => void;
  onAddCategory: (
    name: string,
    icon: string,
    color: string,
    bucket: BudgetBucket,
  ) => Promise<void>;
  onUpdateCategory: (
    oldName: string,
    newName: string,
    icon: string,
    color: string,
    bucket: BudgetBucket,
  ) => Promise<void>;
  onDeleteCategory: (name: string) => Promise<void>;
}

type EditorState =
  | { step: "list" }
  | {
      step: "edit";
      originalName: string | null;
      originalCount: number;
      name: string;
      icon: string;
      color: string;
      bucket: BudgetBucket;
    };

export function CategoryManagerView({
  categories,
  categoryStyles,
  onBack,
  onAddCategory,
  onUpdateCategory,
  onDeleteCategory,
}: CategoryManagerViewProps) {
  const [state, setState] = useState<EditorState>({ step: "list" });
  const [saving, setSaving] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  const activeIconLabel = useMemo(() => {
    if (state.step !== "edit") return "";
    return (
      CATEGORY_ICON_OPTIONS.find((i) => i.key === state.icon)?.label ??
      "General"
    );
  }, [state]);

  const openEditorForCategory = (cat: ManagedCategoryItem) => {
    const style = resolveCategoryStyle(cat.name, categoryStyles);
    const bucket = resolveCategoryBucket(cat.name, categoryStyles);
    setConfirmingDelete(false);
    setState({
      step: "edit",
      originalName: cat.name,
      originalCount: cat.count,
      name: cat.name,
      icon: style.icon,
      color: style.color,
      bucket,
    });
  };

  const openEditorForNew = () => {
    setConfirmingDelete(false);
    setState({
      step: "edit",
      originalName: null,
      originalCount: 0,
      name: "",
      icon: "tag",
      color: "teal",
      bucket: "wants",
    });
  };

  const handleSave = async () => {
    if (state.step !== "edit") return;
    const trimmed = state.name.trim();
    if (!trimmed || saving) return;

    setSaving(true);
    const loadingToastId = showLoadingToast(
      state.originalName === null ? "Adding category..." : "Saving category...",
    );
    try {
      if (state.originalName === null) {
        await onAddCategory(trimmed, state.icon, state.color, state.bucket);
        dismissToast(loadingToastId);
        showToast("Category added");
      } else {
        await onUpdateCategory(
          state.originalName,
          trimmed,
          state.icon,
          state.color,
          state.bucket,
        );
        dismissToast(loadingToastId);
        showToast("Category saved");
      }
      setState({ step: "list" });
    } catch (err) {
      dismissToast(loadingToastId);
      showToast(
        err instanceof Error ? err.message : "Failed to save category",
        true,
      );
    } finally {
      dismissToast(loadingToastId);
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (state.step !== "edit" || !state.originalName || saving) return;
    setSaving(true);
    const loadingToastId = showLoadingToast("Deleting category...");
    try {
      await onDeleteCategory(state.originalName);
      dismissToast(loadingToastId);
      showToast("Category deleted");
      setConfirmingDelete(false);
      setState({ step: "list" });
    } catch (err) {
      dismissToast(loadingToastId);
      showToast(
        err instanceof Error ? err.message : "Failed to delete category",
        true,
      );
    } finally {
      dismissToast(loadingToastId);
      setSaving(false);
    }
  };

  if (state.step === "edit") {
    const isNew = state.originalName === null;
    return (
      <div className="mx-auto flex min-h-dvh w-full max-w-[432px] flex-col gap-4 px-4 pt-3 pb-16">
        <PageHeader
          title={isNew ? "New Category" : "Edit Category"}
          left={
            <Button
              type="button"
              variant="outline"
              size="icon"
              disabled={saving}
              onClick={() => {
                setConfirmingDelete(false);
                setState({ step: "list" });
              }}
              title="Back to Categories"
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
                  disabled={saving}
                  onClick={() => setConfirmingDelete(true)}
                  title="Delete category"
                  aria-label="Delete category"
                  className="text-muted-foreground hover:text-destructive"
                >
                  <Trash2 className="size-4" />
                </Button>
              )}
              <Button
                type="button"
                variant="default"
                size="icon"
                disabled={saving || !state.name.trim()}
                onClick={() => void handleSave()}
                title="Save"
                aria-label="Save"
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

        <Card className="gap-4">
          <CardHeader>
            <CardTitle>General</CardTitle>
            {!isNew && (
              <span className="text-xs font-medium text-muted-foreground tabular-nums">
                {state.originalCount}{" "}
                {state.originalCount === 1 ? "entry" : "entries"}
              </span>
            )}
          </CardHeader>

          <div className="flex flex-col gap-2">
            <Label htmlFor="categoryNameInput">Name</Label>
            <div className="flex items-center gap-3">
              <CategoryAvatar
                styleOverride={{ icon: state.icon, color: state.color }}
              />
              <Input
                id="categoryNameInput"
                autoFocus
                value={state.name}
                disabled={saving}
                placeholder="e.g. Subscriptions, Pets, Travel"
                onChange={(e) =>
                  setState((curr) =>
                    curr.step === "edit"
                      ? { ...curr, name: e.target.value }
                      : curr,
                  )
                }
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    void handleSave();
                  }
                }}
              />
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <Label>Budget group</Label>
            <ToggleGroup<BudgetBucket>
              value={[state.bucket]}
              onValueChange={(next) => {
                const picked = next[0];
                if (picked) {
                  setState((curr) =>
                    curr.step === "edit" ? { ...curr, bucket: picked } : curr,
                  );
                }
              }}
              aria-label="Budget group"
              className="grid w-full grid-cols-2"
            >
              <ToggleGroupItem value="needs" className="w-full">
                Needs
              </ToggleGroupItem>
              <ToggleGroupItem value="wants" className="w-full">
                Wants
              </ToggleGroupItem>
            </ToggleGroup>
          </div>
        </Card>

        <Card className="gap-4">
          <CardHeader>
            <CardTitle>Appearance</CardTitle>
          </CardHeader>

          <ColorDotPicker
            label="Color"
            value={state.color}
            disabled={saving}
            onChange={(color) =>
              setState((curr) =>
                curr.step === "edit" ? { ...curr, color } : curr,
              )
            }
          />

          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
              <span>Icon</span>
              <span>{activeIconLabel}</span>
            </div>
            <div className="grid grid-cols-7 gap-2">
              {CATEGORY_ICON_OPTIONS.map((opt) => {
                const isSelected = state.icon === opt.key;
                return (
                  <button
                    key={opt.key}
                    type="button"
                    disabled={saving}
                    title={opt.label}
                    aria-label={opt.label}
                    aria-pressed={isSelected}
                    onClick={() =>
                      setState((curr) =>
                        curr.step === "edit" ? { ...curr, icon: opt.key } : curr,
                      )
                    }
                    className={`inline-flex h-9 cursor-pointer items-center justify-center rounded-md border transition-colors outline-none focus-visible:outline-2 focus-visible:-outline-offset-1 focus-visible:outline-ring ${
                      isSelected
                        ? "border-current"
                        : "border-transparent bg-transparent text-muted-foreground hover:bg-secondary hover:text-foreground"
                    }`}
                    style={
                      isSelected
                        ? getCategorySoftTintCss(state.color)
                        : undefined
                    }
                  >
                    <CategoryIconGlyph iconKey={opt.key} className="size-4" />
                  </button>
                );
              })}
            </div>
          </div>
        </Card>

        <ConfirmDialog
          open={confirmingDelete}
          onOpenChange={setConfirmingDelete}
          title={`Delete "${state.originalName}"?`}
          description={
            state.originalCount > 0
              ? `${state.originalCount} ${
                  state.originalCount === 1 ? "entry" : "entries"
                } will move to Uncategorized.`
              : "This removes the category from your list."
          }
          confirmLabel="Delete"
          disabled={saving}
          onConfirm={() => void handleDelete()}
        />
      </div>
    );
  }

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-[432px] flex-col gap-4 px-4 pt-3 pb-16">
      <PageHeader
        title="Categories"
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
          <Button
            type="button"
            variant="default"
            size="icon"
            onClick={openEditorForNew}
            title="Add category"
            aria-label="Add category"
          >
            <Plus className="size-4" />
          </Button>
        }
      />

      <Card className="gap-3">
        <CardHeader>
          <CardTitle>All categories</CardTitle>
          <span className="tabular-nums text-xs font-semibold text-muted-foreground">
            {categories.length}{" "}
            {categories.length === 1 ? "category" : "categories"}
          </span>
        </CardHeader>

        {categories.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted-foreground">
            No categories yet.
          </p>
        ) : (
          <div className="flex flex-col gap-1">
            {categories.map((cat) => {
              const bucket = resolveCategoryBucket(cat.name, categoryStyles);
              const bucketLabel = bucket === "needs" ? "Needs" : "Wants";
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => openEditorForCategory(cat)}
                  className="-mx-2 flex w-[calc(100%+1rem)] cursor-pointer items-center justify-between gap-3 rounded-md px-2 py-2 text-left transition-colors outline-none hover:bg-secondary active:bg-accent focus-visible:outline-2 focus-visible:-outline-offset-1 focus-visible:outline-ring"
                >
                  <div className="flex min-w-0 flex-1 items-center gap-3">
                    <CategoryAvatar
                      category={cat.name}
                      categoryStyles={categoryStyles}
                    />
                    <div className="min-w-0">
                      <div className="truncate text-sm font-medium text-foreground">
                        {cat.name}
                      </div>
                      <div className="text-xs text-muted-foreground">
                        {bucketLabel} · {cat.count}{" "}
                        {cat.count === 1 ? "entry" : "entries"}
                      </div>
                    </div>
                  </div>
                  <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
                </button>
              );
            })}
          </div>
        )}
      </Card>
    </div>
  );
}
