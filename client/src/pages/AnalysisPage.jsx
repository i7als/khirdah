import { useEffect, useMemo, useState } from "react";
import { fetchSummary, fetchByCategory, fetchByBank, fetchTrend } from "../api/analysisApi";
import { fetchAccounts } from "../api/accountApi";
import CategoryPieChart from "../components/analysis/CategoryPieChart";
import BankSpendingChart from "../components/analysis/BankSpendingChart";
import IncomeExpenseTrendChart from "../components/analysis/IncomeExpenseTrendChart";
import { TrendingUpIcon, TrendingDownIcon, ScaleIcon } from "../components/icons";
import { useLanguage } from "../context/LanguageContext";
import { translateBankName } from "../i18n/translations";
import { formatNumber } from "../utils/formatNumber";
import { getDateRange } from "../utils/dateRange";
import { StatCardSkeleton, ChartSkeleton } from "../components/common/Skeleton";
import EmptyState from "../components/common/EmptyState";

const RANGE_OPTIONS = [
  { key: "today", labelKey: "analysis.rangeToday" },
  { key: "week", labelKey: "analysis.rangeWeek" },
  { key: "month", labelKey: "analysis.rangeMonth" },
  { key: "3m", labelKey: "analysis.range3Months" },
  { key: "6m", labelKey: "analysis.range6Months" },
  { key: "year", labelKey: "analysis.rangeYear" },
  { key: "all", labelKey: "analysis.rangeAll" },
];

const CHIP_BASE =
  "inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-sm font-medium transition-all duration-200 active:scale-95";
const CHIP_ON = "bg-blue-600 text-white shadow-sm";
const CHIP_OFF =
  "border border-slate-200 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800";

export default function AnalysisPage() {
  const { t, lang } = useLanguage();
  const [rangeKey, setRangeKey] = useState("6m");
  // Selected account ids. Empty array = all banks/accounts.
  const [selectedIds, setSelectedIds] = useState([]);
  const [accountsList, setAccountsList] = useState(null);
  const [summary, setSummary] = useState(null);
  const [byCategory, setByCategory] = useState([]);
  const [byBank, setByBank] = useState([]);
  const [trend, setTrend] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const statCards = [
    {
      key: "totalIncome",
      label: t("analysis.totalIncome"),
      Icon: TrendingUpIcon,
      iconBg: "bg-green-50 text-green-600 dark:bg-green-950/50 dark:text-green-400",
      valueColor: "text-green-600",
    },
    {
      key: "totalExpense",
      label: t("analysis.totalExpense"),
      Icon: TrendingDownIcon,
      iconBg: "bg-red-50 text-red-600 dark:bg-red-950/50 dark:text-red-400",
      valueColor: "text-red-600",
    },
    {
      key: "net",
      label: t("analysis.net"),
      Icon: ScaleIcon,
      iconBg: "bg-blue-50 text-blue-600 dark:bg-blue-950/50 dark:text-blue-400",
      valueColor: null,
    },
  ];

  // Accounts are only needed once (for the filter chips and the empty state).
  useEffect(() => {
    let cancelled = false;
    fetchAccounts()
      .then((list) => {
        if (!cancelled) setAccountsList(list);
      })
      .catch((err) => {
        if (!cancelled) setError(err.response?.data?.message || err.message);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Refetch whenever the period or the bank selection changes. The
  // `cancelled` flag drops stale responses if the user clicks quickly.
  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    const { from, to, trendMonths } = getDateRange(rangeKey);
    const range = from ? { from, to } : {};

    Promise.all([
      fetchSummary(range, selectedIds),
      fetchByCategory(range, selectedIds),
      fetchByBank(range, selectedIds),
      fetchTrend(trendMonths, selectedIds),
    ])
      .then(([s, c, b, tr]) => {
        if (cancelled) return;
        setSummary(s);
        setByCategory(c);
        setByBank(b);
        setTrend(tr);
      })
      .catch((err) => {
        if (!cancelled) setError(err.response?.data?.message || err.message);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [rangeKey, selectedIds]);

  const bankColors = useMemo(() => {
    const map = {};
    (accountsList || []).forEach((a) => {
      if (a.bank?.name) map[a.bank.name] = a.bank.colorHex;
    });
    return map;
  }, [accountsList]);

  function toggleAccount(id) {
    setSelectedIds((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
      // Picking every account is the same as "all".
      return next.length === (accountsList?.length ?? 0) ? [] : next;
    });
  }

  // When a bank has several linked accounts, tell them apart by number.
  function accountLabel(account) {
    const name = translateBankName(account.bank?.name || "", lang);
    const sameBank = accountsList.filter((a) => a.bank?.name === account.bank?.name).length;
    return sameBank > 1 ? `${name} · ${account.accountNumberMasked}` : name;
  }

  if (accountsList && accountsList.length === 0) {
    return (
      <div className="space-y-8">
        <h1 className="text-2xl font-bold tracking-tight text-slate-800 sm:text-3xl dark:text-slate-100">
          {t("analysis.title")}
        </h1>
        <EmptyState
          icon={ScaleIcon}
          title={t("analysis.emptyTitle")}
          subtitle={t("analysis.emptySubtitle")}
          actionLabel={t("analysis.emptyCta")}
          actionTo="/connect-bank"
        />
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-2xl font-bold tracking-tight text-slate-800 sm:text-3xl dark:text-slate-100">
            {t("analysis.title")}
          </h1>
          <div className="flex flex-wrap items-center gap-1">
            {RANGE_OPTIONS.map(({ key, labelKey }) => (
              <button
                key={key}
                onClick={() => setRangeKey(key)}
                aria-pressed={rangeKey === key}
                className={`rounded-full px-3 py-1.5 text-sm font-medium transition-all duration-200 active:scale-95 ${
                  rangeKey === key
                    ? "bg-blue-600 text-white shadow-sm"
                    : "text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
                }`}
              >
                {t(labelKey)}
              </button>
            ))}
          </div>
        </div>

        {accountsList && accountsList.length > 1 && (
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-medium text-slate-500 dark:text-slate-400">
              {t("analysis.filterBanks")}
            </span>
            <button
              onClick={() => setSelectedIds([])}
              aria-pressed={selectedIds.length === 0}
              className={`${CHIP_BASE} ${selectedIds.length === 0 ? CHIP_ON : CHIP_OFF}`}
            >
              {t("analysis.allBanks")}
            </button>
            {accountsList.map((account) => {
              const active = selectedIds.includes(account._id);
              return (
                <button
                  key={account._id}
                  onClick={() => toggleAccount(account._id)}
                  aria-pressed={active}
                  className={`${CHIP_BASE} ${active ? CHIP_ON : CHIP_OFF}`}
                >
                  <span
                    className="h-2.5 w-2.5 rounded-full ring-1 ring-white/60"
                    style={{ backgroundColor: account.bank?.colorHex || "#2a78d6" }}
                  />
                  {accountLabel(account)}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {error && <p className="text-sm text-red-600">{error}</p>}

      <div className="grid gap-4 sm:grid-cols-3">
        {loading || !summary
          ? Array.from({ length: 3 }).map((_, i) => <StatCardSkeleton key={i} />)
          : statCards.map(({ key, label, Icon, iconBg, valueColor }) => {
              const value = summary[key];
              const color = valueColor || (value >= 0 ? "text-green-600" : "text-red-600");
              return (
                <div
                  key={key}
                  className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition-shadow hover:shadow-md dark:border-slate-800 dark:bg-slate-900"
                >
                  <div className="mb-3 flex items-center gap-3">
                    <span
                      className={`flex h-9 w-9 items-center justify-center rounded-full ${iconBg}`}
                    >
                      <Icon className="h-5 w-5" />
                    </span>
                    <p className="text-sm font-medium tracking-wide text-slate-500 dark:text-slate-400">
                      {label}
                    </p>
                  </div>
                  <p className={`text-3xl font-bold ${color}`} dir="ltr">
                    {formatNumber(value)} <span className="text-base font-normal text-slate-400">KWD</span>
                  </p>
                </div>
              );
            })}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition-shadow hover:shadow-md dark:border-slate-800 dark:bg-slate-900">
          <h2 className="mb-4 text-lg font-semibold text-slate-800 dark:text-slate-100">
            {t("analysis.byCategory")}
          </h2>
          {loading ? <ChartSkeleton /> : <CategoryPieChart data={byCategory} />}
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition-shadow hover:shadow-md dark:border-slate-800 dark:bg-slate-900">
          <h2 className="mb-4 text-lg font-semibold text-slate-800 dark:text-slate-100">
            {t("analysis.monthlyTrend")}
          </h2>
          {loading ? <ChartSkeleton /> : <IncomeExpenseTrendChart data={trend} />}
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition-shadow hover:shadow-md lg:col-span-2 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="mb-4 text-lg font-semibold text-slate-800 dark:text-slate-100">
            {t("analysis.byBank")}
          </h2>
          {loading ? <ChartSkeleton /> : <BankSpendingChart data={byBank} colors={bankColors} />}
        </div>
      </div>
    </div>
  );
}
