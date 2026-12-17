import {
  ArrowDownLeft,
  ArrowUpRight,
  Banknote,
  CheckCircle2,
  Clock,
  CreditCard,
  Landmark,
  Wallet,
  XCircle,
  Circle,
} from "lucide-react";

export function TypeStatusIcon({ value, className = "size-4" }: { value: string; className?: string }) {
  switch (value) {
    case "Expense":
      return <ArrowUpRight className={className} />;
    case "Income":
      return <ArrowDownLeft className={className} />;
    case "Savings":
      return <Landmark className={className} />;
    case "Spendable":
      return <CreditCard className={className} />;
    case "Starting Cash":
      return <Banknote className={className} />;
    case "Paid":
      return <CheckCircle2 className={className} />;
    case "Unpaid":
      return <XCircle className={className} />;
    case "Expected":
      return <Clock className={className} />;
    case "On Hand":
      return <Wallet className={className} />;
    default:
      return <Circle className={className} />;
  }
}

const SOURCE_COLOR_MAP: Array<{ match: RegExp; bg: string; fg: string; abbr: string }> = [
  { match: /maribank|seabank/i, bg: "bg-[#ff6b00]", fg: "text-white", abbr: "M" },
  { match: /gcash/i, bg: "bg-[#007dfe]", fg: "text-white", abbr: "G" },
  { match: /maya/i, bg: "bg-[#00b14f]", fg: "text-white", abbr: "M" },
  { match: /gotyme/i, bg: "bg-[#0097a7]", fg: "text-white", abbr: "G" },
  { match: /bpi/i, bg: "bg-[#c62828]", fg: "text-white", abbr: "B" },
  { match: /bdo/i, bg: "bg-[#0033a0]", fg: "text-white", abbr: "B" },
  { match: /unionbank|ub/i, bg: "bg-[#ef6c00]", fg: "text-white", abbr: "U" },
  { match: /cash/i, bg: "bg-[#2e7d32]", fg: "text-white", abbr: "C" },
  { match: /shopee/i, bg: "bg-[#ee4d2d]", fg: "text-white", abbr: "S" },
  { match: /payroll/i, bg: "bg-[#6b21a8]", fg: "text-white", abbr: "P" },
];

export function SourceAvatar({ name, size = "md" }: { name: string; size?: "sm" | "md" }) {
  const matched = SOURCE_COLOR_MAP.find((item) => item.match.test(name));
  const abbr =
    matched?.abbr ||
    name
      .trim()
      .charAt(0)
      .toUpperCase() ||
    "?";

  const sizeCls = size === "sm" ? "size-7 text-xs" : "size-9 text-sm";

  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center rounded-full font-bold ${sizeCls} ${
        matched ? `${matched.bg} ${matched.fg}` : "bg-secondary text-foreground"
      }`}
    >
      {abbr}
    </span>
  );
}
