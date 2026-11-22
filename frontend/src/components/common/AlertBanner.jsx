import { AlertCircle, AlertTriangle, CheckCircle2, Info } from "lucide-react";

const VARIANTS = {
  error: {
    box: "border-rose-200 bg-rose-50 text-rose-800",
    Icon: AlertCircle,
  },
  warning: {
    box: "border-amber-200 bg-amber-50 text-amber-800",
    Icon: AlertTriangle,
  },
  success: {
    box: "border-emerald-200 bg-emerald-50 text-emerald-800",
    Icon: CheckCircle2,
  },
  info: {
    box: "border-blue-200 bg-blue-50 text-blue-800",
    Icon: Info,
  },
};

export function AlertBanner({ variant = "info", title, message }) {
  if (!message && !title) return null;
  const { box, Icon } = VARIANTS[variant] || VARIANTS.info;

  return (
    <div
      role="alert"
      className={`flex items-start gap-3 rounded-xl border px-4 py-3 text-sm leading-relaxed ${box}`}
    >
      <Icon className="mt-0.5 h-4 w-4 shrink-0" />
      <div className="space-y-0.5">
        {title && <p className="font-semibold">{title}</p>}
        {message && <p>{message}</p>}
      </div>
    </div>
  );
}
