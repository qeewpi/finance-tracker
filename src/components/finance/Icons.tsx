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

const SOURCE_COLOR_MAP: Array<{
  match: RegExp;
  bg: string;
  fg: string;
  abbr: string;
  cardBg: string;
}> = [
  { match: /maribank|seabank/i, bg: "bg-[#ff6b00]", fg: "text-white", abbr: "M", cardBg: "bg-[#fff4ec] hover:bg-[#ffeadc]" },
  { match: /gcash/i, bg: "bg-[#007dfe]", fg: "text-white", abbr: "G", cardBg: "bg-[#eef5ff] hover:bg-[#e0edff]" },
  { match: /maya/i, bg: "bg-[#00b14f]", fg: "text-white", abbr: "M", cardBg: "bg-[#edfbf2] hover:bg-[#dcf7e5]" },
  { match: /gotyme/i, bg: "bg-[#0097a7]", fg: "text-white", abbr: "G", cardBg: "bg-[#ecfafc] hover:bg-[#dcf4f8]" },
  { match: /bpi/i, bg: "bg-[#c62828]", fg: "text-white", abbr: "B", cardBg: "bg-[#fff0f1] hover:bg-[#ffe1e3]" },
  { match: /bdo/i, bg: "bg-[#0033a0]", fg: "text-white", abbr: "B", cardBg: "bg-[#eff3ff] hover:bg-[#e0e8ff]" },
  { match: /unionbank|ub/i, bg: "bg-[#ef6c00]", fg: "text-white", abbr: "U", cardBg: "bg-[#fff5eb] hover:bg-[#ffe8d4]" },
  { match: /cash/i, bg: "bg-[#2e7d32]", fg: "text-white", abbr: "C", cardBg: "bg-[#eef7ef] hover:bg-[#dfefdf]" },
  { match: /shopee/i, bg: "bg-[#ee4d2d]", fg: "text-white", abbr: "S", cardBg: "bg-[#fff1ee] hover:bg-[#ffe2dc]" },
  { match: /payroll/i, bg: "bg-[#6b21a8]", fg: "text-white", abbr: "P", cardBg: "bg-[#f6efff] hover:bg-[#ede0ff]" },
];

export function getSourceCardClass(name: string): string {
  const matched = SOURCE_COLOR_MAP.find((item) => item.match.test(name));
  return matched ? matched.cardBg : "bg-secondary hover:bg-accent";
}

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
