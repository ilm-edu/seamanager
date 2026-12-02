import React, { useState } from "react";
import {
  Settings,
  Wallet,
  RotateCcw,
  Plus,
  Trash2,
  Save,
  TrendingUp,
  TrendingDown,
  ShieldAlert,
} from "lucide-react";
import { useFest } from "../../context/MeeladFestContext";

export const MeeladSettingsFinanceView: React.FC<{
  onOpenHubSettings?: (section: "teams" | "meelad") => void;
}> = ({ onOpenHubSettings }) => {
  const {
    festSettings,
    updateFestSettings,
    limits,
    setLimits,
    financeEntries,
    addFinanceEntry,
    deleteFinanceEntry,
    factoryResetToFresh,
    factoryResetToDefault,
    clearAllResultsAndMarks,
    requestConfirm,
    showFestToast,
    isDark,
  } = useFest();

  const [activeTab, setActiveTab] = useState<"settings" | "finance" | "reset">(
    "settings"
  );

  const [festName, setFestName] = useState(festSettings.festName || "");
  const [madrassaName, setMadrassaName] = useState(
    festSettings.madrassaName || ""
  );
  const [venue, setVenue] = useState(festSettings.venue || "");

  const [rank1, setRank1] = useState(festSettings.rankPoints?.[1] ?? 5);
  const [rank2, setRank2] = useState(festSettings.rankPoints?.[2] ?? 3);
  const [rank3, setRank3] = useState(festSettings.rankPoints?.[3] ?? 1);
  const [grp1, setGrp1] = useState(festSettings.groupRankPoints?.[1] ?? 10);
  const [grp2, setGrp2] = useState(festSettings.groupRankPoints?.[2] ?? 6);
  const [grp3, setGrp3] = useState(festSettings.groupRankPoints?.[3] ?? 3);
  const [gradeAPlus, setGradeAPlus] = useState(
    festSettings.gradePoints?.["A+"] ?? 5
  );
  const [gradeA, setGradeA] = useState(festSettings.gradePoints?.A ?? 3);

  const [limitsEnabled, setLimitsEnabled] = useState(limits.enabled);
  const [maxStage, setMaxStage] = useState(limits.defaultIndividualStage);
  const [maxOffStage, setMaxOffStage] = useState(
    limits.defaultIndividualOffStage
  );

  const [finForm, setFinForm] = useState({
    title: "",
    type: "Income" as "Income" | "Expense",
    category: "Donations / Sponsorship",
    amount: 500,
    date: new Date().toISOString().split("T")[0],
  });

  const cardBg = isDark
    ? "bg-slate-900 border-slate-800"
    : "bg-white border-slate-200";

  const totalIncome = financeEntries
    .filter((f) => f.type === "Income")
    .reduce((sum, f) => sum + f.amount, 0);
  const totalExpense = financeEntries
    .filter((f) => f.type === "Expense")
    .reduce((sum, f) => sum + f.amount, 0);

  const handleSaveSettings = (e: React.FormEvent) => {
    e.preventDefault();
    updateFestSettings({
      festName,
      madrassaName,
      venue,
      rankPoints: { 1: Number(rank1), 2: Number(rank2), 3: Number(rank3) },
      groupRankPoints: { 1: Number(grp1), 2: Number(grp2), 3: Number(grp3) },
      gradePoints: { "A+": Number(gradeAPlus), A: Number(gradeA) },
    });
    setLimits({
      ...limits,
      enabled: limitsEnabled,
      defaultIndividualStage: Number(maxStage) || 3,
      defaultIndividualOffStage: Number(maxOffStage) || 3,
    });
    showFestToast("ഫെസ്റ്റ് നിയമങ്ങളും പോയിന്റ് ക്രമീകരണങ്ങളും സേവ് ചെയ്തു!");
  };

  const handleAddFinance = (e: React.FormEvent) => {
    e.preventDefault();
    if (!finForm.title.trim()) return;
    addFinanceEntry({
      title: finForm.title.trim(),
      type: finForm.type,
      category: finForm.category,
      amount: Number(finForm.amount) || 0,
      date: finForm.date,
    });
    setFinForm({ ...finForm, title: "", amount: 500 });
    showFestToast("സാമ്പത്തിക രേഖ ചേർത്തു.");
  };

  return (
    <div className="space-y-5 pb-14">
      {/* Tab Switcher */}
      <div
        className={`p-2 rounded-2xl border flex flex-wrap items-center justify-between gap-2 text-xs ${cardBg}`}
      >
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveTab("settings")}
            className={`px-4 py-2 rounded-xl font-bold flex items-center gap-1.5 cursor-pointer ${
              activeTab === "settings"
                ? "bg-emerald-600 text-white"
                : "text-slate-600 dark:text-slate-300"
            }`}
          >
            <Settings className="w-4 h-4" />
            <span>പോയിന്റ് & മത്സര നിയമങ്ങൾ</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("finance")}
            className={`px-4 py-2 rounded-xl font-bold flex items-center gap-1.5 cursor-pointer ${
              activeTab === "finance"
                ? "bg-emerald-600 text-white"
                : "text-slate-600 dark:text-slate-300"
            }`}
          >
            <Wallet className="w-4 h-4" />
            <span>വരവ്-ചെലവ് കണക്ക്</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("reset")}
            className={`px-4 py-2 rounded-xl font-bold flex items-center gap-1.5 cursor-pointer ${
              activeTab === "reset"
                ? "bg-rose-600 text-white"
                : "text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30"
            }`}
          >
            <RotateCcw className="w-4 h-4" />
            <span>ഡാറ്റ റീസെറ്റ്</span>
          </button>
        </div>

        {onOpenHubSettings && (
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => onOpenHubSettings("teams")}
              className="min-h-[38px] px-3 py-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 font-bold text-[11px] transition cursor-pointer"
            >
              ടീം സ്റ്റുഡിയോ (04)
            </button>
            <button
              type="button"
              onClick={() => onOpenHubSettings("meelad")}
              className="min-h-[38px] px-3 py-1.5 rounded-xl bg-purple-50 hover:bg-purple-100 text-purple-800 border border-purple-200 font-bold text-[11px] transition cursor-pointer"
            >
              കാറ്റഗറി റൂൾസ് (05)
            </button>
          </div>
        )}
      </div>

      {/* TAB 1: SETTINGS */}
      {activeTab === "settings" && (
        <form
          onSubmit={handleSaveSettings}
          className={`p-6 rounded-3xl border space-y-5 text-xs ${cardBg}`}
        >
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block font-bold mb-1">ഫെസ്റ്റിന്റെ പേര്</label>
              <input
                type="text"
                value={festName}
                onChange={(e) => setFestName(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent font-bold"
              />
            </div>
            <div>
              <label className="block font-bold mb-1">മദ്റസയുടെ പേര്</label>
              <input
                type="text"
                value={madrassaName}
                onChange={(e) => setMadrassaName(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent font-bold"
              />
            </div>
            <div>
              <label className="block font-bold mb-1">വേദി / സ്ഥലം</label>
              <input
                type="text"
                value={venue}
                onChange={(e) => setVenue(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent font-bold"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-3 border-t border-slate-200 dark:border-slate-800">
            <div>
              <label className="block font-bold mb-1">Individual 1st</label>
              <input
                type="number"
                value={rank1}
                onChange={(e) => setRank1(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent font-bold"
              />
            </div>
            <div>
              <label className="block font-bold mb-1">Individual 2nd</label>
              <input
                type="number"
                value={rank2}
                onChange={(e) => setRank2(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent font-bold"
              />
            </div>
            <div>
              <label className="block font-bold mb-1">Individual 3rd</label>
              <input
                type="number"
                value={rank3}
                onChange={(e) => setRank3(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent font-bold"
              />
            </div>
            <div>
              <label className="block font-bold mb-1">A+ / A പോയിന്റ്</label>
              <div className="flex gap-2">
                <input
                  type="number"
                  value={gradeAPlus}
                  onChange={(e) => setGradeAPlus(Number(e.target.value))}
                  className="w-1/2 px-2 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent font-bold"
                />
                <input
                  type="number"
                  value={gradeA}
                  onChange={(e) => setGradeA(Number(e.target.value))}
                  className="w-1/2 px-2 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent font-bold"
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-3 border-t border-slate-200 dark:border-slate-800">
            <div>
              <label className="block font-bold mb-1">Group 1st / 2nd / 3rd</label>
              <div className="flex gap-2">
                <input
                  type="number"
                  value={grp1}
                  onChange={(e) => setGrp1(Number(e.target.value))}
                  className="w-1/3 px-2 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent font-bold"
                />
                <input
                  type="number"
                  value={grp2}
                  onChange={(e) => setGrp2(Number(e.target.value))}
                  className="w-1/3 px-2 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent font-bold"
                />
                <input
                  type="number"
                  value={grp3}
                  onChange={(e) => setGrp3(Number(e.target.value))}
                  className="w-1/3 px-2 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent font-bold"
                />
              </div>
            </div>
            <div>
              <label className="block font-bold mb-1">
                ഒരു കുട്ടിക്ക് പരമാവധി സ്റ്റേജ് ഇനങ്ങൾ
              </label>
              <input
                type="number"
                value={maxStage}
                onChange={(e) => setMaxStage(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent font-bold"
              />
            </div>
            <div>
              <label className="block font-bold mb-1">
                പരമാവധി ഓഫ്-സ്റ്റേജ് ഇനങ്ങൾ
              </label>
              <input
                type="number"
                value={maxOffStage}
                onChange={(e) => setMaxOffStage(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent font-bold"
              />
            </div>
          </div>

          <label className="flex items-center gap-2 cursor-pointer font-bold">
            <input
              type="checkbox"
              checked={limitsEnabled}
              onChange={(e) => setLimitsEnabled(e.target.checked)}
              className="w-4 h-4 accent-emerald-600"
            />
            <span>ഒരു കുട്ടി പങ്കെടുക്കാവുന്ന ഇനങ്ങളുടെ പരിധി (Participation Limits) കർശനമാക്കുക</span>
          </label>

          <button
            type="submit"
            className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <Save className="w-4 h-4" />
            <span>സെറ്റിംഗ്സ് സേവ് ചെയ്യുക</span>
          </button>
        </form>
      )}

      {/* TAB 2: FINANCE LEDGER */}
      {activeTab === "finance" && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className={`p-5 rounded-3xl border ${cardBg}`}>
              <div className="text-xs font-bold text-emerald-600 flex items-center gap-1">
                <TrendingUp className="w-4 h-4" /> ആകെ വരവ് (Income)
              </div>
              <div className="text-2xl font-black mt-1 tabular-nums">
                ₹{totalIncome.toLocaleString()}
              </div>
            </div>
            <div className={`p-5 rounded-3xl border ${cardBg}`}>
              <div className="text-xs font-bold text-rose-600 flex items-center gap-1">
                <TrendingDown className="w-4 h-4" /> ആകെ ചെലവ് (Expense)
              </div>
              <div className="text-2xl font-black mt-1 tabular-nums">
                ₹{totalExpense.toLocaleString()}
              </div>
            </div>
            <div className={`p-5 rounded-3xl border ${cardBg}`}>
              <div className="text-xs font-bold text-slate-500">ബാലൻസ്</div>
              <div className="text-2xl font-black mt-1 tabular-nums text-emerald-700 dark:text-emerald-400">
                ₹{(totalIncome - totalExpense).toLocaleString()}
              </div>
            </div>
          </div>

          <form
            onSubmit={handleAddFinance}
            className={`p-5 rounded-3xl border grid grid-cols-1 sm:grid-cols-5 gap-3 text-xs ${cardBg}`}
          >
            <input
              type="text"
              required
              placeholder="വിവരണം *"
              value={finForm.title}
              onChange={(e) =>
                setFinForm({ ...finForm, title: e.target.value })
              }
              className="sm:col-span-2 px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent font-bold"
            />
            <select
              value={finForm.type}
              onChange={(e) =>
                setFinForm({
                  ...finForm,
                  type: e.target.value as "Income" | "Expense",
                })
              }
              className="px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-bold"
            >
              <option value="Income">വരവ് (Income)</option>
              <option value="Expense">ചെലവ് (Expense)</option>
            </select>
            <input
              type="number"
              required
              value={finForm.amount}
              onChange={(e) =>
                setFinForm({ ...finForm, amount: Number(e.target.value) })
              }
              className="px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent font-bold"
            />
            <button
              type="submit"
              className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold flex items-center justify-center gap-1 cursor-pointer"
            >
              <Plus className="w-4 h-4" /> ചേർക്കുക
            </button>
          </form>

          <div className={`p-5 rounded-3xl border space-y-2 ${cardBg}`}>
            {financeEntries.map((item) => (
              <div
                key={item.id}
                className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 flex items-center justify-between gap-2 text-xs"
              >
                <div>
                  <div className="font-bold">{item.title || item.description}</div>
                  <div className="text-[11px] text-slate-500">
                    {item.category} · {item.date}
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <span
                    className={`font-black tabular-nums ${
                      item.type === "Income" ? "text-emerald-600" : "text-rose-600"
                    }`}
                  >
                    {item.type === "Income" ? "+" : "-"}₹{item.amount}
                  </span>
                  <button
                    type="button"
                    onClick={() => deleteFinanceEntry(item.id)}
                    className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 3: FACTORY RESET */}
      {activeTab === "reset" && (
        <div className={`p-6 rounded-3xl border space-y-4 ${cardBg}`}>
          <div className="flex items-center gap-2 text-rose-600 font-extrabold text-sm">
            <ShieldAlert className="w-5 h-5" />
            <span>സേഫ് ഡാറ്റ റീസെറ്റ് ഓപ്ഷനുകൾ</span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
            <button
              type="button"
              onClick={() =>
                requestConfirm({
                  title: "എല്ലാ മാർക്കുകളും റീസെറ്റ് ചെയ്യണോ?",
                  description:
                    "കുട്ടികളും പ്രോഗ്രാമുകളും നിലനിർത്തി മാർക്കുകളും റിസൾട്ടുകളും മാത്രം ശൂന്യമാക്കും.",
                  tone: "amber",
                  onConfirm: clearAllResultsAndMarks,
                })
              }
              className="p-4 rounded-2xl border border-amber-300 bg-amber-50/70 dark:bg-amber-950/30 text-left space-y-1 cursor-pointer"
            >
              <div className="font-extrabold text-amber-800 dark:text-amber-300">
                മാർക്കുകളും ഫലങ്ങളും മാത്രം നീക്കുക
              </div>
              <p className="text-slate-600 dark:text-slate-400">
                വിദ്യാർത്ഥികളും പ്രോഗ്രാമുകളും സുരക്ഷിതമായി നിലനിൽക്കും.
              </p>
            </button>

            <button
              type="button"
              onClick={() =>
                requestConfirm({
                  title: "സാമ്പിൾ ഡാറ്റ ലോഡ് ചെയ്യണോ?",
                  description:
                    "നിലവിലെ വിവരങ്ങൾക്ക് പകരം ഡെമോ മീലാദ് ഫെസ്റ്റ് വിവരങ്ങൾ ലോഡ് ചെയ്യും.",
                  tone: "amber",
                  onConfirm: factoryResetToDefault,
                })
              }
              className="p-4 rounded-2xl border border-slate-300 dark:border-slate-700 text-left space-y-1 cursor-pointer"
            >
              <div className="font-extrabold">സാമ്പിൾ ഡാറ്റ പുനഃസ്ഥാപിക്കുക</div>
              <p className="text-slate-600 dark:text-slate-400">
                ടെസ്റ്റിംഗിനായി ഡെമോ ഡാറ്റ ലോഡ് ചെയ്യുക.
              </p>
            </button>

            <button
              type="button"
              onClick={() =>
                requestConfirm({
                  title: "പുതിയ ഫെസ്റ്റിനായി ഡാറ്റ ശൂന്യമാക്കണോ?",
                  description:
                    "എല്ലാ കുട്ടികളെയും മാർക്കുകളെയും നീക്കം ചെയ്ത് ഫ്രഷ് തുടക്കം നൽകും.",
                  tone: "rose",
                  onConfirm: factoryResetToFresh,
                })
              }
              className="p-4 rounded-2xl border border-rose-300 bg-rose-50/70 dark:bg-rose-950/30 text-left space-y-1 cursor-pointer"
            >
              <div className="font-extrabold text-rose-700 dark:text-rose-400">
                ക്ലീൻ സ്റ്റാർട്ട് (Fresh Fest)
              </div>
              <p className="text-slate-600 dark:text-slate-400">
                അടുത്ത വർഷത്തെ ഫെസ്റ്റിനായി എല്ലാം ഒഴിവാക്കുക.
              </p>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
