import path from "node:path";

/**
 * Deterministic Design System ESLint Plugin for `finance-tracker`.
 * Enforces `docs/DESIGN_SYSTEM.md` and `docs/UI_QUIRKS.md` at the AST level.
 */

const UI_PRIMITIVES = new Set([
  "Button",
  "Input",
  "Textarea",
  "SelectTrigger",
  "Badge",
  "CardTitle",
  "AutocompleteInput",
]);

const TAILWIND_PALETTE_RE =
  /(?:^|:)(?:bg|text|border|ring|fill|stroke|outline|decoration|divide)-(?:slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose|white|black)(?:-\d{2,3})?(?:\/\d+)?$/;

const HEX_COLOR_RE = /#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})\b/;
const SHADOW_RE = /(?:^|:)(?:inset-|drop-)?shadow-(?:2xs|xs|sm|md|lg|xl|2xl|inner|none|\[[^\]]+\]|black\/\d+)/;
const ARBITRARY_SCALE_RE = /(?:^|:)(?:text-\[\d[^\]]*\]|tracking-\[[^\]]+\]|rounded(?:-[trblse]{1,2})?-\[[^\]]+\])$/;
const OFF_4PX_SPACING_RE =
  /(?:^|:)-?(?:p|px|py|pt|pb|pl|pr|m|mx|my|mt|mb|ml|mr|gap|gap-x|gap-y|space-x|space-y)-(?:[1-9]\d*\.5|\[[^\]]+\])$/;
const DISALLOWED_TEXT_SIZE_RE = /(?:^|:)text-(?:lg|xl|5xl|6xl|7xl|8xl|9xl)$/;
const DISPLAY_TEXT_SIZE_RE = /(?:^|:)text-(?:2xl|3xl|4xl)$/;
const DISALLOWED_FONT_WEIGHT_RE =
  /(?:^|:)font-(?:thin|extralight|light|bold|extrabold|black)$/;
const DISALLOWED_TRACKING_RE =
  /(?:^|:)tracking-(?:tighter|wide|wider|widest)$/;
const PRIMITIVE_OVERRIDE_RE =
  /(?:^|:)(?:h-|min-h-|text-(?:xs|sm|base|lg|xl|2xl|3xl|4xl|\[)|font-(?:thin|extralight|light|normal|medium|semibold|bold|extrabold|black)|leading-|tracking-)/;

function normalizePath(filename) {
  return filename.replace(/\\/g, "/");
}

function isFeatureFile(filename) {
  const p = normalizePath(filename);
  return p.includes("/src/components/finance/") || p.endsWith("/src/App.tsx");
}

function isUiPrimitiveFile(filename) {
  return normalizePath(filename).includes("/src/components/ui/");
}

function basename(filename) {
  return path.basename(normalizePath(filename));
}

/** Extract static string tokens from a JSX attribute value, template literal, or `cn(...)` call. */
function extractStringLiterals(node, out = []) {
  if (!node) return out;
  switch (node.type) {
    case "Literal":
      if (typeof node.value === "string") {
        out.push({ node, value: node.value });
      }
      break;
    case "TemplateLiteral":
      for (const quasi of node.quasis) {
        if (quasi.value.cooked) {
          out.push({ node: quasi, value: quasi.value.cooked });
        }
      }
      for (const expr of node.expressions) {
        extractStringLiterals(expr, out);
      }
      break;
    case "JSXExpressionContainer":
      extractStringLiterals(node.expression, out);
      break;
    case "ConditionalExpression":
      extractStringLiterals(node.consequent, out);
      extractStringLiterals(node.alternate, out);
      break;
    case "LogicalExpression":
      extractStringLiterals(node.left, out);
      extractStringLiterals(node.right, out);
      break;
    case "CallExpression":
      for (const arg of node.arguments) {
        extractStringLiterals(arg, out);
      }
      break;
    case "ArrayExpression":
      for (const el of node.elements) {
        extractStringLiterals(el, out);
      }
      break;
    case "ObjectExpression":
      for (const prop of node.properties) {
        if (prop.type === "Property") {
          extractStringLiterals(prop.key, out);
          extractStringLiterals(prop.value, out);
        }
      }
      break;
    default:
      break;
  }
  return out;
}

function splitClasses(str) {
  return str.trim().split(/\s+/).filter(Boolean);
}

function getJsxTagName(openingEl) {
  if (openingEl.name.type === "JSXIdentifier") {
    return openingEl.name.name;
  }
  return null;
}

function getJsxStringAttr(openingEl, attrName) {
  for (const attr of openingEl.attributes) {
    if (
      attr.type === "JSXAttribute" &&
      attr.name.type === "JSXIdentifier" &&
      attr.name.name === attrName &&
      attr.value
    ) {
      if (attr.value.type === "Literal" && typeof attr.value.value === "string") {
        return attr.value.value;
      }
      if (
        attr.value.type === "JSXExpressionContainer" &&
        attr.value.expression.type === "Literal" &&
        typeof attr.value.expression.value === "string"
      ) {
        return attr.value.expression.value;
      }
    }
  }
  return null;
}

function hasDescendantJsxTag(node, targetTag) {
  if (!node || typeof node !== "object") return false;
  if (node.type === "JSXOpeningElement" && getJsxTagName(node) === targetTag) {
    return true;
  }
  for (const key of Object.keys(node)) {
    if (key === "parent") continue;
    const val = node[key];
    if (Array.isArray(val)) {
      if (val.some((child) => hasDescendantJsxTag(child, targetTag))) return true;
    } else if (val && typeof val.type === "string") {
      if (hasDescendantJsxTag(val, targetTag)) return true;
    }
  }
  return false;
}

/** Visit every class-bearing string literal in a file (JSX className/variants + cva/cn calls). */
function createClassVisitor(context, onToken) {
  function inspectNode(node) {
    const literals = extractStringLiterals(node);
    for (const item of literals) {
      for (const token of splitClasses(item.value)) {
        onToken(token, item.node);
      }
    }
  }

  return {
    JSXAttribute(node) {
      if (
        node.name.type === "JSXIdentifier" &&
        (node.name.name === "className" || node.name.name.endsWith("ClassName")) &&
        node.value
      ) {
        inspectNode(node.value);
      }
    },
    CallExpression(node) {
      if (
        node.callee.type === "Identifier" &&
        (node.callee.name === "cva" || node.callee.name === "cn")
      ) {
        // Avoid double-reporting when cn() is inside JSX className
        let cur = node.parent;
        while (cur) {
          if (
            cur.type === "JSXAttribute" &&
            cur.name.type === "JSXIdentifier" &&
            (cur.name.name === "className" || cur.name.name.endsWith("ClassName"))
          ) {
            return;
          }
          cur = cur.parent;
        }
        inspectNode(node);
      }
    },
  };
}

export const designSystemPlugin = {
  meta: {
    name: "design-system",
    version: "1.0.0",
  },
  rules: {
    "no-radix-imports": {
      meta: {
        type: "problem",
        docs: { description: "Disallow @radix-ui/* imports; use @base-ui/react primitives." },
        schema: [],
      },
      create(context) {
        return {
          ImportDeclaration(node) {
            if (
              typeof node.source.value === "string" &&
              node.source.value.startsWith("@radix-ui/")
            ) {
              context.report({
                node,
                message:
                  "Do not import from '@radix-ui/*'. Use '@base-ui/react' wrappers in src/components/ui/.",
              });
            }
          },
        };
      },
    },

    "base-ui-primitives": {
      meta: {
        type: "problem",
        docs: {
          description:
            "Require Base UI wrappers instead of raw <datalist>, <select>, <textarea>, or <input> in feature views.",
        },
        schema: [],
      },
      create(context) {
        const filename = context.filename;
        if (isUiPrimitiveFile(filename) || basename(filename) === "CurrencyInput.tsx") {
          return {};
        }

        return {
          JSXOpeningElement(node) {
            const tag = getJsxTagName(node);
            if (!tag) return;

            if (tag === "datalist") {
              context.report({
                node,
                message:
                  "Do not use native <datalist>. Use <Autocomplete> from src/components/ui/autocomplete.",
              });
              return;
            }
            if (tag === "select") {
              context.report({
                node,
                message:
                  "Do not use raw <select>. Use <Select> from src/components/ui/select.",
              });
              return;
            }
            if (tag === "textarea") {
              context.report({
                node,
                message:
                  "Do not use raw <textarea>. Use <Textarea> from src/components/ui/textarea.",
              });
              return;
            }
            if (tag === "input") {
              const inputType = getJsxStringAttr(node, "type");
              if (inputType !== "date" && inputType !== "time" && inputType !== "file") {
                context.report({
                  node,
                  message:
                    "Do not use raw <input> in feature views (only date/time/file allowed). Use <Input> or <CurrencyInput>.",
                });
              }
            }
          },
        };
      },
    },

    "no-hardcoded-colors": {
      meta: {
        type: "problem",
        docs: {
          description:
            "Require semantic CSS tokens from src/index.css instead of raw hex colors or Tailwind palette classes.",
        },
        schema: [],
      },
      create(context) {
        const fileBase = basename(context.filename);
        // Q-07: Icons.tsx owns external bank brand hex badges (MariBank, GCash, Maya, etc.)
        if (fileBase === "Icons.tsx") return {};

        return {
          ...createClassVisitor(context, (token, node) => {
            if (TAILWIND_PALETTE_RE.test(token)) {
              context.report({
                node,
                message: `Disallowed raw Tailwind palette color '${token}'. Use a semantic token from src/index.css.`,
              });
            } else if (HEX_COLOR_RE.test(token)) {
              context.report({
                node,
                message: `Disallowed hardcoded hex color in '${token}'. Define a semantic token in src/index.css.`,
              });
            }
          }),
          Literal(node) {
            if (typeof node.value !== "string") return;
            // Skip className literals already reported above
            if (
              node.parent?.type === "JSXAttribute" &&
              node.parent.name?.type === "JSXIdentifier" &&
              (node.parent.name.name === "className" ||
                node.parent.name.name.endsWith("ClassName"))
            ) {
              return;
            }
            if (HEX_COLOR_RE.test(node.value)) {
              context.report({
                node,
                message: `Disallowed hardcoded hex color '${node.value}'. Use a CSS variable from src/index.css.`,
              });
            }
          },
        };
      },
    },

    "no-shadows": {
      meta: {
        type: "problem",
        docs: { description: "Disallow drop shadow utilities to preserve flat Base UI aesthetic." },
        schema: [],
      },
      create(context) {
        return createClassVisitor(context, (token, node) => {
          if (SHADOW_RE.test(token)) {
            context.report({
              node,
              message: `Disallowed drop shadow utility '${token}'. Keep controls flat with 1px border-border.`,
            });
          }
        });
      },
    },

    "no-arbitrary-scale": {
      meta: {
        type: "problem",
        docs: {
          description:
            "Disallow arbitrary font sizes (text-[10px]), arbitrary tracking, and arbitrary border radii.",
        },
        schema: [],
      },
      create(context) {
        return createClassVisitor(context, (token, node) => {
          if (ARBITRARY_SCALE_RE.test(token)) {
            context.report({
              node,
              message: `Disallowed arbitrary scale utility '${token}'. Use standard tokens (text-xs..4xl, rounded-sm/md/lg/xl).`,
            });
          }
        });
      },
    },

    "spacing-4px-grid": {
      meta: {
        type: "problem",
        docs: {
          description:
            "Enforce 4px spacing grid (integers + 0.5 micro-nudge only; ban 1.5/2.5/3.5 half-steps and arbitrary spacing).",
        },
        schema: [],
      },
      create(context) {
        return createClassVisitor(context, (token, node) => {
          if (OFF_4PX_SPACING_RE.test(token)) {
            context.report({
              node,
              message: `Off-grid spacing '${token}'. Snap to the 4px grid (integers, or 0.5 for 2px micro-nudge only).`,
            });
          }
        });
      },
    },

    "typography-hierarchy": {
      meta: {
        type: "problem",
        docs: {
          description:
            "Enforce canonical 6-step type scale, allowed weights (400/500/600), and componentized display/heading roles.",
        },
        schema: [],
      },
      create(context) {
        const filename = context.filename;
        const fileBase = basename(filename);
        const isFeature = isFeatureFile(filename);
        const isDisplayOwner =
          fileBase === "MetricAmount.tsx" || fileBase === "CurrencyInput.tsx";
        const isHeadingOwner = fileBase === "PageHeader.tsx";

        return {
          ...createClassVisitor(context, (token, node) => {
            if (DISALLOWED_TEXT_SIZE_RE.test(token)) {
              context.report({
                node,
                message: `Disallowed font size '${token}'. Use canonical scale: text-xs, text-sm, text-base, text-2xl, text-3xl, text-4xl.`,
              });
            } else if (DISALLOWED_FONT_WEIGHT_RE.test(token)) {
              context.report({
                node,
                message: `Disallowed font weight '${token}'. Use font-normal, font-medium, or font-semibold.`,
              });
            } else if (DISALLOWED_TRACKING_RE.test(token)) {
              context.report({
                node,
                message: `Disallowed tracking '${token}'. Use default tracking or tracking-tight.`,
              });
            } else if (isFeature && !isDisplayOwner && DISPLAY_TEXT_SIZE_RE.test(token)) {
              context.report({
                node,
                message: `Do not use display size '${token}' directly in feature views. Use <MetricAmount> or <CurrencyInput>.`,
              });
            }
          }),
          JSXOpeningElement(node) {
            if (!isFeature || isHeadingOwner) return;
            const tag = getJsxTagName(node);
            if (tag === "h1" || tag === "h2" || tag === "h3") {
              context.report({
                node,
                message: `Do not use raw <${tag}> in feature views. Use <PageHeader>, <DialogTitle>, or <CardTitle>.`,
              });
            }
          },
        };
      },
    },

    "no-primitive-size-override": {
      meta: {
        type: "problem",
        docs: {
          description:
            "Prevent feature views from overriding height, font-size, font-weight, leading, or tracking on UI primitives.",
        },
        schema: [],
      },
      create(context) {
        if (!isFeatureFile(context.filename)) return {};

        return {
          JSXOpeningElement(node) {
            const tag = getJsxTagName(node);
            if (!tag || !UI_PRIMITIVES.has(tag)) return;

            for (const attr of node.attributes) {
              if (
                attr.type === "JSXAttribute" &&
                attr.name.type === "JSXIdentifier" &&
                attr.name.name === "className" &&
                attr.value
              ) {
                const literals = extractStringLiterals(attr.value);
                for (const item of literals) {
                  for (const token of splitClasses(item.value)) {
                    if (PRIMITIVE_OVERRIDE_RE.test(token)) {
                      context.report({
                        node: item.node,
                        message: `Do not override size/typography ('${token}') on <${tag}> in feature views. Primitives own their sizing.`,
                      });
                    }
                  }
                }
              }
            }
          },
        };
      },
    },

    "button-allowed-sizes": {
      meta: {
        type: "problem",
        docs: { description: "Only allow size='default' or size='icon' on <Button>." },
        schema: [],
      },
      create(context) {
        return {
          JSXOpeningElement(node) {
            if (getJsxTagName(node) !== "Button") return;
            const size = getJsxStringAttr(node, "size");
            if (size && size !== "default" && size !== "icon") {
              context.report({
                node,
                message: `Disallowed <Button size="${size}">. Only "default" and "icon" are permitted.`,
              });
            }
          },
        };
      },
    },

    "card-header-link": {
      meta: {
        type: "problem",
        docs: {
          description:
            "Require <CardHeaderLink> instead of <Button size='icon'><ChevronRight /></Button> inside <CardHeader> (Q-04).",
        },
        schema: [],
      },
      create(context) {
        return {
          JSXElement(node) {
            if (getJsxTagName(node.openingElement) !== "Button") return;
            if (getJsxStringAttr(node.openingElement, "size") !== "icon") return;
            if (!hasDescendantJsxTag(node, "ChevronRight")) return;

            let cur = node.parent;
            while (cur) {
              if (
                cur.type === "JSXElement" &&
                getJsxTagName(cur.openingElement) === "CardHeader"
              ) {
                context.report({
                  node,
                  message:
                    "Use <CardHeaderLink> instead of <Button size='icon'><ChevronRight /></Button> inside <CardHeader> (Q-04).",
                });
                return;
              }
              cur = cur.parent;
            }
          },
        };
      },
    },
  },
};
