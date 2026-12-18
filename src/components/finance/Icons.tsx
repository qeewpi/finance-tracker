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
  { match: /maribank|seabank/i, bg: "bg-[#ff6b00]", fg: "text-white", abbr: "M", cardBg: "bg-[#fff4ec] hover:bg-[#ffeadc] dark:bg-[#2a1a10] dark:hover:bg-[#362216]" },
  { match: /gcash/i, bg: "bg-[#007dfe]", fg: "text-white", abbr: "G", cardBg: "bg-[#eef5ff] hover:bg-[#e0edff] dark:bg-[#101f33] dark:hover:bg-[#162a45]" },
  { match: /maya/i, bg: "bg-[#00b14f]", fg: "text-white", abbr: "M", cardBg: "bg-[#edfbf2] hover:bg-[#dcf7e5] dark:bg-[#10291b] dark:hover:bg-[#163624]" },
  { match: /gotyme/i, bg: "bg-[#0097a7]", fg: "text-white", abbr: "G", cardBg: "bg-[#ecfafc] hover:bg-[#dcf4f8] dark:bg-[#0f2629] dark:hover:bg-[#153338]" },
  { match: /bpi/i, bg: "bg-[#c62828]", fg: "text-white", abbr: "B", cardBg: "bg-[#fff0f1] hover:bg-[#ffe1e3] dark:bg-[#2b1416] dark:hover:bg-[#381b1e]" },
  { match: /bdo/i, bg: "bg-[#0033a0]", fg: "text-white", abbr: "B", cardBg: "bg-[#eff3ff] hover:bg-[#e0e8ff] dark:bg-[#121a30] dark:hover:bg-[#182340]" },
  { match: /unionbank|ub/i, bg: "bg-[#ef6c00]", fg: "text-white", abbr: "U", cardBg: "bg-[#fff5eb] hover:bg-[#ffe8d4] dark:bg-[#2a1c10] dark:hover:bg-[#362415]" },
  { match: /cash/i, bg: "bg-[#2e7d32]", fg: "text-white", abbr: "C", cardBg: "bg-[#eef7ef] hover:bg-[#dfefdf] dark:bg-[#132615] dark:hover:bg-[#19331c]" },
  { match: /shopee/i, bg: "bg-[#ee4d2d]", fg: "text-white", abbr: "S", cardBg: "bg-[#fff1ee] hover:bg-[#ffe2dc] dark:bg-[#2b1612] dark:hover:bg-[#381d18]" },
  { match: /payroll/i, bg: "bg-[#6b21a8]", fg: "text-white", abbr: "P", cardBg: "bg-[#f6efff] hover:bg-[#ede0ff] dark:bg-[#221430] dark:hover:bg-[#2d1a40]" },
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
