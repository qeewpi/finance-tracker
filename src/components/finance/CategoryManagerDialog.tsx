import { useMemo, useState } from "react";
import { ArrowLeft, ChevronRight, Loader2, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import {
  CATEGORY_COLOR_OPTIONS,
  CATEGORY_ICON_OPTIONS,
  CategoryAvatar,
  CategoryIconGlyph,
  getCategorySoftTintCss,
  resolveCategoryStyle,
} from "@/components/finance/Icons";
import type { CategoryStylesMap } from "@/types/finance";

export interface ManagedCategoryItem {
  id: string;
  name: string;
  count: number;
}

interface CategoryManagerDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  categories: ManagedCategoryItem[];
  categoryStyles?: CategoryStylesMap;
  onAddCategory?: (name: string, icon: string, color: string) => void | Promise<void>;
  onUpdateCategory?: (
    oldName: string,
    newName: string,
    icon: string,
    color: string,
  ) => void | Promise<void>;
  onDeleteCategory?: (name: string) => void | Promise<void>;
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
      confirmingDelete: boolean;
    };

export function CategoryManagerDialog({
  open,
  onOpenChange,
  categories,
  categoryStyles,
  onAddCategory,
  onUpdateCategory,
  onDeleteCategory,
}: CategoryManagerDialogProps) {
  const [state, setState] = useState<EditorState>({ step: "list" });
  const [saving, setSaving] = useState(false);

  const handleOpenChange = (nextOpen: boolean) => {
    if (!nextOpen) {
      setState({ step: "list" });
      setSaving(false);
    }
    onOpenChange(nextOpen);
  };

  const activeColorLabel = useMemo(() => {
    if (state.step !== "edit") return "";
    return (
      CATEGORY_COLOR_OPTIONS.find((c) => c.key === state.color)?.label ??
      "Neutral"
    );
  }, [state]);

  const activeIconLabel = useMemo(() => {
    if (state.step !== "edit") return "";
    return (
      CATEGORY_ICON_OPTIONS.find((i) => i.key === state.icon)?.label ??
      "General"
    );
  }, [state]);

  const openEditorForCategory = (cat: ManagedCategoryItem) => {
    const style = resolveCategoryStyle(cat.name, categoryStyles);
    setState({
      step: "edit",
      originalName: cat.name,
      originalCount: cat.count,
      name: cat.name,
      icon: style.icon,
      color: style.color,
      confirmingDelete: false,
    });
  };

  const openEditorForNew = () => {
    setState({
      step: "edit",
      originalName: null,
      originalCount: 0,
      name: "",
      icon: "tag",
      color: "teal",
      confirmingDelete: false,
    });
  };

  const handleSave = async () => {
    if (state.step !== "edit") return;
    const trimmed = state.name.trim();
    if (!trimmed || saving) return;

    setSaving(true);
    try {
      if (state.originalName === null) {
        await onAddCategory?.(trimmed, state.icon, state.color);
      } else {
        await onUpdateCategory?.(
          state.originalName,
          trimmed,
          state.icon,
          state.color,
        );
      }
      setState({ step: "list" });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (state.step !== "edit" || !state.originalName || saving) return;
    setSaving(true);
    try {
      await onDeleteCategory?.(state.originalName);
      setState({ step: "list" });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-md">
        {state.step === "list" ? (
          <>
            <DialogHeader>
              <DialogTitle>Manage categories</DialogTitle>
              <DialogDescription>
                Select a category to edit its name, icon, or color.
              </DialogDescription>
            </DialogHeader>

            <div className="-mx-2 flex max-h-72 flex-col gap-0.5 overflow-y-auto px-0.5">
              {categories.length === 0 ? (
                <p className="py-6 text-center text-sm text-muted-foreground">
                  No categories yet.
                </p>
              ) : (
                categories.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => openEditorForCategory(cat)}
                    className="flex w-full cursor-pointer items-center justify-between gap-3 rounded-md px-2 py-2 text-left transition-colors outline-none hover:bg-secondary active:bg-accent focus-visible:outline-2 focus-visible:-outline-offset-1 focus-visible:outline-ring"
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
                          {cat.count} {cat.count === 1 ? "entry" : "entries"}
                        </div>
                      </div>
                    </div>
                    <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
                  </button>
                ))
              )}
            </div>

            <Button
              type="button"
              className="w-full"
              onClick={openEditorForNew}
            >
              <Plus className="size-4" />
              Add category
            </Button>
          </>
        ) : (
          <>
            <div className="flex items-center gap-2.5">
              <Button
                type="button"
                variant="outline"
                size="icon"
                disabled={saving}
                aria-label="Back to categories"
                onClick={() => setState({ step: "list" })}
              >
                <ArrowLeft className="size-4" />
              </Button>
              <DialogTitle>
                {state.originalName === null ? "New category" : "Edit category"}
              </DialogTitle>
            </div>

            <div className="flex items-center gap-3 rounded-md border border-border bg-background px-3 py-2.5">
              <CategoryAvatar
                styleOverride={{ icon: state.icon, color: state.color }}
              />
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm font-medium text-foreground">
                  {state.name.trim() || "Category name"}
                </div>
                <div className="text-xs text-muted-foreground">
                  {state.originalName !== null
                    ? `${state.originalCount} ${
                        state.originalCount === 1 ? "entry" : "entries"
                      }`
                    : "Preview in transaction rows"}
                </div>
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="categoryNameInput">Name</Label>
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

            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
                <span>Color</span>
                <span>{activeColorLabel}</span>
              </div>
              <div className="flex items-center justify-between gap-1.5">
                {CATEGORY_COLOR_OPTIONS.map((c) => {
                  const isSelected = state.color === c.key;
                  return (
                    <button
                      key={c.key}
                      type="button"
                      disabled={saving}
                      title={c.label}
                      aria-label={c.label}
                      aria-pressed={isSelected}
                      onClick={() =>
                        setState((curr) =>
                          curr.step === "edit"
                            ? { ...curr, color: c.key }
                            : curr,
                        )
                      }
                      className={`size-6.5 cursor-pointer rounded-full border-2 transition-transform outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring ${
                        isSelected
                          ? "scale-110 border-foreground"
                          : "border-transparent"
                      }`}
                      style={{ backgroundColor: `var(--cat-${c.key}-solid)` }}
                    />
                  );
                })}
              </div>
            </div>

            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
                <span>Icon</span>
                <span>{activeIconLabel}</span>
              </div>
              <div className="grid max-h-44 grid-cols-7 gap-1.5 overflow-y-auto pr-0.5">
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
                          curr.step === "edit"
                            ? { ...curr, icon: opt.key }
                            : curr,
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

            <Button
              type="button"
              className="w-full"
              disabled={saving || !state.name.trim()}
              onClick={() => void handleSave()}
            >
              {saving && <Loader2 className="size-4 animate-spin" />}
              {state.originalName === null ? "Add category" : "Save changes"}
            </Button>

            {state.originalName !== null && (
              <>
                <Separator />
                {state.confirmingDelete ? (
                  <div className="flex flex-col gap-2.5 rounded-md border border-border bg-background p-3">
                    <div className="text-sm font-medium text-foreground">
                      Delete &ldquo;{state.originalName}&rdquo;?
                      {state.originalCount > 0 && (
                        <div className="mt-0.5 text-xs font-normal text-muted-foreground">
                          {state.originalCount}{" "}
                          {state.originalCount === 1 ? "entry" : "entries"} will
                          move to Uncategorized.
                        </div>
                      )}
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        className="w-full"
                        disabled={saving}
                        onClick={() =>
                          setState((curr) =>
                            curr.step === "edit"
                              ? { ...curr, confirmingDelete: false }
                              : curr,
                          )
                        }
                      >
                        Cancel
                      </Button>
                      <Button
                        type="button"
                        variant="destructive"
                        className="w-full"
                        disabled={saving}
                        onClick={() => void handleDelete()}
                      >
                        Delete
                      </Button>
                    </div>
                  </div>
                ) : (
                  <Button
                    type="button"
                    variant="ghost"
                    className="w-full text-muted-foreground hover:text-destructive"
                    disabled={saving}
                    onClick={() =>
                      setState((curr) =>
                        curr.step === "edit"
                          ? { ...curr, confirmingDelete: true }
                          : curr,
                      )
                    }
                  >
                    <Trash2 className="size-4" />
                    Delete category
                  </Button>
                )}
              </>
            )}
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
