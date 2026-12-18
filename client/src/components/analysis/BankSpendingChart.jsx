import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
  Cell,
  LabelList,
} from "recharts";
import { useTheme } from "../../context/ThemeContext";
import { useLanguage } from "../../context/LanguageContext";
import { translateBankName } from "../../i18n/translations";
import { formatNumber } from "../../utils/formatNumber";

const FALLBACK_COLOR = "#2a78d6";

// "بنك الكويت الوطني (NBK)" -> "بنك الكويت الوطني" for the narrow axis;
// the full name is still shown in the tooltip.
function shortName(name) {
  return name.replace(/\s*\([^)]*\)\s*$/, "");
}

// data: [{ bank, total }] sorted highest first (from /analysis/by-bank).
// colors: { [bankName]: colorHex } taken from the linked accounts' banks.
export default function BankSpendingChart({ data, colors = {} }) {
  const { theme } = useTheme();
  const { t, lang } = useLanguage();
  const dark = theme === "dark";
  const gridColor = dark ? "#334155" : "#e1e0d9";
  const tickColor = dark ? "#94a3b8" : "#898781";

  if (data.length === 0) {
    return (
      <p className="py-10 text-center text-sm text-slate-500 dark:text-slate-400">
        {t("analysis.notEnoughData")}
      </p>
    );
  }

  const rows = data.map((d) => {
    const fullName = translateBankName(d.bank, lang);
    return { ...d, fullName, label: shortName(fullName) };
  });

  return (
    <ResponsiveContainer width="100%" height={Math.max(220, rows.length * 56 + 40)}>
      <BarChart data={rows} layout="vertical" margin={{ top: 4, right: 48, bottom: 4, left: 8 }}>
        <CartesianGrid strokeDasharray="3 3" stroke={gridColor} horizontal={false} />
        <XAxis
          type="number"
          tick={{ fontFamily: "Tajawal", fontSize: 12, fill: tickColor }}
          tickFormatter={formatNumber}
        />
        <YAxis
          type="category"
          dataKey="label"
          width={140}
          tick={{ fontFamily: "Tajawal", fontSize: 12, fill: tickColor }}
        />
        <Tooltip
          cursor={{ fill: dark ? "rgba(148,163,184,0.1)" : "rgba(15,23,42,0.05)" }}
          formatter={(value) => [`${formatNumber(value)} KWD`, t("analysis.expense")]}
          labelFormatter={(_, payload) => payload?.[0]?.payload?.fullName ?? ""}
          contentStyle={{
            borderRadius: 12,
            border: dark ? "1px solid #334155" : "1px solid #e2e8f0",
            background: dark ? "#1e293b" : "#fff",
            color: dark ? "#f1f5f9" : "#0f172a",
            fontFamily: "Tajawal",
          }}
        />
        <Bar dataKey="total" radius={[0, 6, 6, 0]} barSize={28}>
          {rows.map((r) => (
            <Cell key={r.bank} fill={colors[r.bank] || FALLBACK_COLOR} />
          ))}
          <LabelList
            dataKey="total"
            position="right"
            formatter={formatNumber}
            style={{ fontFamily: "Tajawal", fontSize: 12, fill: tickColor }}
          />
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}
