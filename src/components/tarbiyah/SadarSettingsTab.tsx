import React, { useMemo, useState } from "react";
import { Archive, ArchiveRestore, CalendarOff, Trash2, X } from "lucide-react";
import {
  StudentPinSourceType,
  TarbiyahCadenceSchedule,
  TarbiyahCycle,
  buildDefaultClasses1To12,
} from "../../types";
import { enumerateProgramWeeks, formatPeriodKeyMl } from "../../utils/tarbiyahCadence";
import DateTimeDeadlineInput from "../DateTimeDeadlineInput";

interface SadarSettingsTabProps {
  cycle: TarbiyahCycle;
  availableClasses: string[];
  onUpdateCycle: (updater: (prev: TarbiyahCycle) => TarbiyahCycle) => void;
  onArchiveToggle: (cycle: TarbiyahCycle) => void;
  onRequestDelete: (cycle: TarbiyahCycle) => void;
  themeDark?: boolean;
}

const WEEKDAYS = [
  { val: 0, label: "ഞായർ" },
  { val: 1, label: "തിങ്കൾ" },
  { val: 2, label: "ചൊവ്വ" },
  { val: 3, label: "ബുധൻ" },
  { val: 4, label: "വ്യാഴം" },
  { val: 5, label: "വെള്ളി" },
  { val: 6, label: "ശനി" },
];

export default function SadarSettingsTab({
  cycle,
  availableClasses,
  onUpdateCycle,
  onArchiveToggle,
  onRequestDelete,
  themeDark = false,
}: SadarSettingsTabProps) {
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [deleteTyped, setDeleteTyped] = useState("");
  const [skipDateInput, setSkipDateInput] = useState("");

  const normClasses = useMemo(
    () => buildDefaultClasses1To12(availableClasses),
    [availableClasses]
  );

  const weeklySched = cycle.cadenceSchedules?.weekly || {};
  const programWeeks = useMemo(
    () => enumerateProgramWeeks(weeklySched.startDate || cycle.startDate, weeklySched.endDate || cycle.endDate),
    [weeklySched.startDate, weeklySched.endDate, cycle.startDate, cycle.endDate]
  );

  const isAllClasses = !cycle.applicableClasses || cycle.applicableClasses === "ALL" || cycle.applicableClasses.length === 0;

  const toggleApplicableClass = (cls: string) => {
    onUpdateCycle((prev) => {
      const current = Array.isArray(prev.applicableClasses) ? prev.applicableClasses : [];
      const next = current.includes(cls) ? current.filter((c) => c !== cls) : [...current, cls];
      return {
        ...prev,
        applicableClasses: next.length === 0 ? "ALL" : next,
        updatedAt: new Date().toISOString(),
      };
    });
  };

  const updateCadenceSched = (
    cadence: "daily" | "weekly" | "term",
    patch: Partial<TarbiyahCadenceSchedule>
  ) => {
    onUpdateCycle((prev) => {
      const nextDaily = { ...(prev.cadenceSchedules?.daily || {}), ...(cadence === "daily" ? patch : {}) };
      const nextSched = {
        ...(prev.cadenceSchedules || {}),
        [cadence]: {
          ...(prev.cadenceSchedules?.[cadence] || {}),
          ...patch,
        },
      };
      return {
        ...prev,
        cadenceSchedules: nextSched,
        ...(cadence === "daily"
          ? {
              dailyTimeWindow: {
                enabled: Boolean(nextDaily.dailyStartTime && nextDaily.dailyEndTime),
                startTime: nextDaily.dailyStartTime || prev.dailyTimeWindow?.startTime || "",
                endTime: nextDaily.dailyEndTime || prev.dailyTimeWindow?.endTime || "",
              },
            }
          : {}),
        updatedAt: new Date().toISOString(),
      };
    });
  };

  const surfaceCls = themeDark
    ? "bg-slate-900 border-slate-800 text-white"
    : "bg-white border-slate-200 text-slate-900";
  const inputCls = themeDark
    ? "bg-slate-950 border-slate-800 text-white"
    : "bg-slate-50 border-slate-200 text-slate-900";

  const dailySched = cycle.cadenceSchedules?.daily || {};
  const termSched = cycle.cadenceSchedules?.term || {};

  return (
    <div className="space-y-4">
      {/* 1. Basic Info, Applicable Classes & Parent Portal Visibility */}
      <div className={`p-5 rounded-3xl border space-y-4 ${surfaceCls}`}>
        <h3 className="text-base font-black">1. ടേം വിവരങ്ങൾ, ക്ലാസുകൾ & പാരന്റ് പോർട്ടൽ ദൃശ്യത</h3>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1">
            <label className="block text-xs font-bold">ടേമിന്റെ പേര്</label>
            <input
              type="text"
              value={cycle.title}
              onChange={(e) =>
                onUpdateCycle((prev) => ({ ...prev, title: e.target.value, updatedAt: new Date().toISOString() }))
              }
              className={`w-full min-h-[44px] px-3 rounded-xl border text-sm font-bold ${inputCls}`}
            />
          </div>
          <div className="space-y-1">
            <label className="block text-xs font-bold">അധ്യയന വർഷം</label>
            <input
              type="text"
              value={cycle.academicYear}
              onChange={(e) =>
                onUpdateCycle((prev) => ({ ...prev, academicYear: e.target.value, updatedAt: new Date().toISOString() }))
              }
              className={`w-full min-h-[44px] px-3 rounded-xl border text-sm font-mono font-bold ${inputCls}`}
            />
          </div>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <label className="text-xs font-bold">ബാധകമായ ക്ലാസുകൾ</label>
            <button
              type="button"
              onClick={() =>
                onUpdateCycle((prev) => ({
                  ...prev,
                  applicableClasses: isAllClasses ? [normClasses[0] || "Class 1"] : "ALL",
                  updatedAt: new Date().toISOString(),
                }))
              }
              className={`min-h-[38px] px-3 rounded-xl border text-xs font-bold cursor-pointer ${
                isAllClasses ? "bg-teal-600 text-white border-teal-500" : "border-slate-300 dark:border-slate-700"
              }`}
            >
              {isAllClasses ? "✓ എല്ലാ ക്ലാസുകളും" : "തിരഞ്ഞെടുത്ത ക്ലാസുകൾ"}
            </button>
          </div>
          {!isAllClasses && (
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
              {normClasses.map((cls) => {
                const active = Array.isArray(cycle.applicableClasses) && cycle.applicableClasses.includes(cls);
                return (
                  <button
                    key={cls}
                    type="button"
                    onClick={() => toggleApplicableClass(cls)}
                    className={`min-h-[44px] px-2 rounded-xl border text-xs font-bold cursor-pointer ${
                      active
                        ? "bg-teal-600 text-white border-teal-500"
                        : themeDark
                          ? "bg-slate-950 border-slate-800 text-slate-300"
                          : "bg-slate-50 border-slate-200 text-slate-700"
                    }`}
                  >
                    {cls}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
          <label className="block text-xs font-bold">രക്ഷിതാക്കളുടെ പോർട്ടലിൽ ദൃശ്യമാകുന്നത്</label>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            {[
              { id: "immediate", label: "ഉടൻ തുറക്കുക" },
              { id: "scheduled", label: "സമയം നിശ്ചയിക്കുക" },
              { id: "hidden", label: "മറച്ചു വയ്ക്കുക" },
            ].map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() =>
                  onUpdateCycle((prev) => ({
                    ...prev,
                    portalVisibility: {
                      ...(prev.portalVisibility || {}),
                      mode: m.id as "immediate" | "scheduled" | "hidden",
                    },
                    updatedAt: new Date().toISOString(),
                  }))
                }
                className={`min-h-[44px] px-3 rounded-xl border text-xs font-bold cursor-pointer ${
                  (cycle.portalVisibility?.mode || "immediate") === m.id
                    ? "bg-teal-600 text-white border-teal-500"
                    : themeDark
                      ? "bg-slate-950 border-slate-800 text-slate-300"
                      : "bg-slate-50 border-slate-200 text-slate-700"
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>

          {(cycle.portalVisibility?.mode || "immediate") === "scheduled" && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
              <DateTimeDeadlineInput
                label="തുടങ്ങുന്ന സമയം"
                value={cycle.portalVisibility?.visibleFrom}
                onChange={(v) =>
                  onUpdateCycle((prev) => ({
                    ...prev,
                    portalVisibility: { ...(prev.portalVisibility || { mode: "scheduled" }), visibleFrom: v },
                    updatedAt: new Date().toISOString(),
                  }))
                }
                defaultTime="00:00"
                isDark={themeDark}
                allowClear
              />
              <DateTimeDeadlineInput
                label="അവസാനിക്കുന്ന സമയം"
                value={cycle.portalVisibility?.visibleUntil}
                onChange={(v) =>
                  onUpdateCycle((prev) => ({
                    ...prev,
                    portalVisibility: { ...(prev.portalVisibility || { mode: "scheduled" }), visibleUntil: v },
                    updatedAt: new Date().toISOString(),
                  }))
                }
                defaultTime="23:59"
                isDark={themeDark}
                allowClear
              />
            </div>
          )}
        </div>
      </div>

      {/* 2. Per-Cadence Start/End Schedule, Skip Dates/Weeks & Global Deadlines */}
      <div className={`p-5 rounded-3xl border space-y-4 ${surfaceCls}`}>
        <h3 className="text-base font-black">2. സമയക്രമവും അവധി / ആഴ്ച ഒഴിവാക്കലും (Schedules & Skips)</h3>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <DateTimeDeadlineInput
            label="പ്രോഗ്രാം ആരംഭ തീയതി"
            value={cycle.startDate}
            onChange={(v) =>
              onUpdateCycle((prev) => ({ ...prev, startDate: v, updatedAt: new Date().toISOString() }))
            }
            defaultTime="00:00"
            isDark={themeDark}
          />
          <DateTimeDeadlineInput
            label="പ്രോഗ്രാം അവസാന തീയതി"
            value={cycle.endDate}
            onChange={(v) =>
              onUpdateCycle((prev) => ({ ...prev, endDate: v, updatedAt: new Date().toISOString() }))
            }
            defaultTime="23:59"
            isDark={themeDark}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <DateTimeDeadlineInput
            label="രക്ഷിതാക്കളുടെ എൻട്രി അവസാന സമയം"
            value={cycle.parentDeadline}
            onChange={(v) =>
              onUpdateCycle((prev) => ({ ...prev, parentDeadline: v, updatedAt: new Date().toISOString() }))
            }
            defaultTime="23:59"
            isDark={themeDark}
          />
          <DateTimeDeadlineInput
            label="ഉസ്താദുമാരുടെ എൻട്രി അവസാന സമയം"
            value={cycle.teacherDeadline}
            onChange={(v) =>
              onUpdateCycle((prev) => ({ ...prev, teacherDeadline: v, updatedAt: new Date().toISOString() }))
            }
            defaultTime="23:59"
            isDark={themeDark}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() =>
              onUpdateCycle((prev) => ({
                ...prev,
                isParentWindowOpen: !prev.isParentWindowOpen,
                updatedAt: new Date().toISOString(),
              }))
            }
            className={`min-h-[44px] px-4 rounded-xl border text-xs font-extrabold cursor-pointer ${
              cycle.isParentWindowOpen
                ? "bg-emerald-600 text-white border-emerald-500"
                : "bg-rose-600 text-white border-rose-500"
            }`}
          >
            {cycle.isParentWindowOpen ? "രക്ഷിതാക്കളുടെ വിൻഡോ: തുറന്നത്" : "രക്ഷിതാക്കളുടെ വിൻഡോ: ക്ലോസ്ഡ്"}
          </button>
          <button
            type="button"
            onClick={() =>
              onUpdateCycle((prev) => ({
                ...prev,
                isTeacherWindowOpen: !prev.isTeacherWindowOpen,
                updatedAt: new Date().toISOString(),
              }))
            }
            className={`min-h-[44px] px-4 rounded-xl border text-xs font-extrabold cursor-pointer ${
              cycle.isTeacherWindowOpen
                ? "bg-emerald-600 text-white border-emerald-500"
                : "bg-rose-600 text-white border-rose-500"
            }`}
          >
            {cycle.isTeacherWindowOpen ? "ഉസ്താദുമാരുടെ വിൻഡോ: തുറന്നത്" : "ഉസ്താദുമാരുടെ വിൻഡോ: ക്ലോസ്ഡ്"}
          </button>
        </div>

        {/* Daily Cadence + Holiday Skip Dates */}
        <div className={`p-3.5 rounded-2xl border space-y-3 ${inputCls}`}>
          <div className="flex items-center justify-between">
            <span className="text-xs font-black">Daily (പ്രതിദിന ചോദ്യങ്ങൾ · സമയവും അവധിയും)</span>
            <label className="flex items-center gap-2 text-xs font-bold cursor-pointer">
              <input
                type="checkbox"
                checked={dailySched.enabled !== false}
                onChange={(e) => updateCadenceSched("daily", { enabled: e.target.checked })}
                className="w-4 h-4 accent-teal-600"
              />
              <span>സജീവം</span>
            </label>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <div>
              <label className="block text-[11px] font-bold mb-1">ദിവസം തുടക്കം</label>
              <input
                type="time"
                value={dailySched.dailyStartTime || ""}
                onChange={(e) => updateCadenceSched("daily", { dailyStartTime: e.target.value })}
                className={`w-full min-h-[44px] px-2.5 rounded-xl border text-xs font-mono font-bold ${surfaceCls}`}
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold mb-1">ദിവസം അവസാനം</label>
              <input
                type="time"
                value={dailySched.dailyEndTime || ""}
                onChange={(e) => updateCadenceSched("daily", { dailyEndTime: e.target.value })}
                className={`w-full min-h-[44px] px-2.5 rounded-xl border text-xs font-mono font-bold ${surfaceCls}`}
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold mb-1">ആരംഭ തീയതി</label>
              <input
                type="date"
                value={(dailySched.startDate || "").split("T")[0]}
                onChange={(e) => updateCadenceSched("daily", { startDate: e.target.value })}
                className={`w-full min-h-[44px] px-2 rounded-xl border text-xs font-mono ${surfaceCls}`}
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold mb-1">അവസാന തീയതി</label>
              <input
                type="date"
                value={(dailySched.endDate || "").split("T")[0]}
                onChange={(e) => updateCadenceSched("daily", { endDate: e.target.value })}
                className={`w-full min-h-[44px] px-2 rounded-xl border text-xs font-mono ${surfaceCls}`}
              />
            </div>
          </div>

          <div className="space-y-2 pt-1">
            <label className="block text-[11px] font-bold">അവധി / ഒഴിവാക്കിയ ദിവസങ്ങൾ (Skipped Dates)</label>
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="date"
                value={skipDateInput}
                onChange={(e) => setSkipDateInput(e.target.value)}
                className={`min-h-[40px] px-2.5 rounded-xl border text-xs font-mono ${surfaceCls}`}
              />
              <button
                type="button"
                onClick={() => {
                  const clean = skipDateInput.trim();
                  if (!clean) return;
                  const cur = dailySched.skippedDates || [];
                  if (!cur.includes(clean)) {
                    updateCadenceSched("daily", { skippedDates: [...cur, clean].sort() });
                  }
                  setSkipDateInput("");
                }}
                className="min-h-[40px] px-3 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-bold flex items-center gap-1 cursor-pointer"
              >
                <CalendarOff className="w-3.5 h-3.5 text-amber-600" />
                <span>അവധി ചേർക്കുക</span>
              </button>
            </div>
            {(dailySched.skippedDates?.length || 0) > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {dailySched.skippedDates!.map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() =>
                      updateCadenceSched("daily", {
                        skippedDates: (dailySched.skippedDates || []).filter((x) => x !== d),
                      })
                    }
                    className="min-h-[34px] px-2.5 rounded-lg border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 text-[11px] font-mono font-bold text-amber-900 dark:text-amber-300 flex items-center gap-1 cursor-pointer"
                  >
                    <span>{formatPeriodKeyMl(d)}</span>
                    <X className="w-3 h-3" />
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Weekly Cadence + Skip Weeks */}
        <div className={`p-3.5 rounded-2xl border space-y-3 ${inputCls}`}>
          <div className="flex items-center justify-between">
            <span className="text-xs font-black">Weekly (ആഴ്ചതോറും · ആഴ്ച സ്കിപ്പ്)</span>
            <label className="flex items-center gap-2 text-xs font-bold cursor-pointer">
              <input
                type="checkbox"
                checked={weeklySched.enabled !== false}
                onChange={(e) => updateCadenceSched("weekly", { enabled: e.target.checked })}
                className="w-4 h-4 accent-teal-600"
              />
              <span>സജീവം</span>
            </label>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <div>
              <label className="block text-[11px] font-bold mb-1">ആഴ്ച ആരംഭ ദിവസം</label>
              <select
                value={weeklySched.weeklyStartDay ?? 4}
                onChange={(e) => updateCadenceSched("weekly", { weeklyStartDay: Number(e.target.value) })}
                className={`w-full min-h-[44px] px-2.5 rounded-xl border text-xs font-bold ${surfaceCls}`}
              >
                {WEEKDAYS.map((d) => (
                  <option key={d.val} value={d.val}>{d.label}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-bold mb-1">ആഴ്ച അവസാന ദിവസം</label>
              <select
                value={weeklySched.weeklyEndDay ?? 5}
                onChange={(e) => updateCadenceSched("weekly", { weeklyEndDay: Number(e.target.value) })}
                className={`w-full min-h-[44px] px-2.5 rounded-xl border text-xs font-bold ${surfaceCls}`}
              >
                {WEEKDAYS.map((d) => (
                  <option key={d.val} value={d.val}>{d.label}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-bold mb-1">ആരംഭ തീയതി</label>
              <input
                type="date"
                value={(weeklySched.startDate || "").split("T")[0]}
                onChange={(e) => updateCadenceSched("weekly", { startDate: e.target.value })}
                className={`w-full min-h-[44px] px-2 rounded-xl border text-xs font-mono ${surfaceCls}`}
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold mb-1">അവസാന തീയതി</label>
              <input
                type="date"
                value={(weeklySched.endDate || "").split("T")[0]}
                onChange={(e) => updateCadenceSched("weekly", { endDate: e.target.value })}
                className={`w-full min-h-[44px] px-2 rounded-xl border text-xs font-mono ${surfaceCls}`}
              />
            </div>
          </div>

          {programWeeks.length > 0 && (
            <div className="space-y-1.5 pt-1">
              <label className="block text-[11px] font-bold">
                ഒഴിവാക്കേണ്ട ആഴ്ചകൾ (ടാപ്പ് ചെയ്ത് Skip ചെയ്യാം · {programWeeks.length} ആഴ്ചകൾ)
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-1.5 max-h-44 overflow-y-auto pr-1">
                {programWeeks.map((wk) => {
                  const skipped = weeklySched.skippedWeeks || [];
                  const isSkipped = skipped.includes(wk.weekKey);
                  return (
                    <button
                      key={wk.weekKey}
                      type="button"
                      onClick={() =>
                        updateCadenceSched("weekly", {
                          skippedWeeks: isSkipped
                            ? skipped.filter((w) => w !== wk.weekKey)
                            : [...skipped, wk.weekKey],
                        })
                      }
                      className={`min-h-[40px] px-2.5 py-1.5 rounded-xl border text-left transition cursor-pointer ${
                        isSkipped
                          ? "border-amber-400 bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300"
                          : surfaceCls
                      }`}
                    >
                      <div className="text-[11px] font-black flex items-center justify-between gap-1">
                        <span>{wk.labelMl}</span>
                        <span>{isSkipped ? "Skip" : "✓"}</span>
                      </div>
                      <div className="text-[10px] opacity-75 truncate">{wk.rangeLabel}</div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Term Cadence */}
        <div className={`p-3.5 rounded-2xl border space-y-3 ${inputCls}`}>
          <div className="flex items-center justify-between">
            <span className="text-xs font-black">ടേം (Term) ചോദ്യങ്ങളുടെ സമയക്രമം</span>
            <label className="flex items-center gap-2 text-xs font-bold cursor-pointer">
              <input
                type="checkbox"
                checked={termSched.enabled !== false}
                onChange={(e) => updateCadenceSched("term", { enabled: e.target.checked })}
                className="w-4 h-4 accent-teal-600"
              />
              <span>സജീവം</span>
            </label>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <DateTimeDeadlineInput
              label="ടേം ചോദ്യങ്ങൾ തുടങ്ങുന്നത്"
              value={termSched.startDate || cycle.parentStartDate || cycle.startDate}
              onChange={(v) => updateCadenceSched("term", { startDate: v })}
              defaultTime="00:00"
              isDark={themeDark}
              allowClear
            />
            <DateTimeDeadlineInput
              label="ടേം ചോദ്യങ്ങൾ അവസാനിക്കുന്നത്"
              value={termSched.endDate || cycle.parentDeadline || cycle.endDate}
              onChange={(v) => updateCadenceSched("term", { endDate: v })}
              defaultTime="23:59"
              isDark={themeDark}
              allowClear
            />
          </div>
        </div>
      </div>

      {/* 3. Parent Security & Edit Permissions */}
      <div className={`p-5 rounded-3xl border space-y-3 ${surfaceCls}`}>
        <h3 className="text-base font-black">3. രക്ഷിതാക്കളുടെ PIN സുരക്ഷയും എഡിറ്റ് അനുമതിയും</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1">
            <label className="block text-xs font-bold">പാരന്റ് ലോഗിൻ PIN രീതി</label>
            <select
              value={cycle.parentPinSource || "dob"}
              onChange={(e) => {
                const src = e.target.value as StudentPinSourceType;
                onUpdateCycle((prev) => ({
                  ...prev,
                  parentPinSource: src,
                  parentSecurityEnabled: src !== "open_access",
                  updatedAt: new Date().toISOString(),
                }));
              }}
              className={`w-full min-h-[44px] px-3 rounded-xl border text-xs font-bold ${inputCls}`}
            >
              <option value="dob">ജനനത്തീയതി (DOB · DDMMYYYY)</option>
              <option value="aadhaar_last6">ആധാർ അവസാന 6 അക്കം</option>
              <option value="aadhaar_last4">ആധാർ അവസാന 4 അക്കം</option>
              <option value="adm_no">അഡ്മിഷൻ നമ്പർ</option>
              <option value="custom_pin">കസ്റ്റം PIN / ഓട്ടോ PIN</option>
              <option value="open_access">PIN ഇല്ലാതെ തുറക്കുക</option>
            </select>
          </div>
          <div className="flex flex-col justify-end gap-2">
            <label className="flex items-center gap-2 text-xs font-bold cursor-pointer">
              <input
                type="checkbox"
                checked={cycle.allowParentEditBeforeDeadline !== false}
                onChange={(e) =>
                  onUpdateCycle((prev) => ({
                    ...prev,
                    allowParentEditBeforeDeadline: e.target.checked,
                    updatedAt: new Date().toISOString(),
                  }))
                }
                className="w-4 h-4 accent-teal-600"
              />
              <span>അവസാന തീയതിക്ക് മുമ്പ് രക്ഷിതാക്കൾക്ക് തിരുത്താൻ അനുവദിക്കുക</span>
            </label>
            <label className="flex items-center gap-2 text-xs font-bold cursor-pointer">
              <input
                type="checkbox"
                checked={cycle.allowUsthadParentUnlock !== false}
                onChange={(e) =>
                  onUpdateCycle((prev) => ({
                    ...prev,
                    allowUsthadParentUnlock: e.target.checked,
                    updatedAt: new Date().toISOString(),
                  }))
                }
                className="w-4 h-4 accent-teal-600"
              />
              <span>ലോക്കായ രക്ഷിതാക്കളെ അൺലോക്ക് ചെയ്യാൻ ക്ലാസ് ഉസ്താദിന് അനുമതി നൽകുക</span>
            </label>
          </div>
        </div>
      </div>

      {/* 4. Result Publish & Privacy */}
      <div className={`p-5 rounded-3xl border space-y-3 ${surfaceCls}`}>
        <h3 className="text-base font-black">4. ഫലം പ്രസിദ്ധീകരിക്കലും സ്വകാര്യതയും</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1">
            <label className="block text-xs font-bold">പബ്ലിഷ് ചെയ്യുന്ന രീതി</label>
            <select
              value={cycle.resultPublishConfig?.mode || "manual"}
              onChange={(e) =>
                onUpdateCycle((prev) => ({
                  ...prev,
                  resultPublishConfig: {
                    ...(prev.resultPublishConfig || {}),
                    mode: e.target.value as "manual" | "scheduled" | "auto_after_deadline",
                  },
                  updatedAt: new Date().toISOString(),
                }))
              }
              className={`w-full min-h-[44px] px-3 rounded-xl border text-xs font-bold ${inputCls}`}
            >
              <option value="manual">സദർ നേരിട്ട് (Manual)</option>
              <option value="auto_after_deadline">സമയപരിധിക്ക് ശേഷം സ്വയം</option>
              <option value="scheduled">നിശ്ചിത സമയത്ത് (Scheduled)</option>
            </select>
          </div>
          {(cycle.resultPublishConfig?.mode || "manual") === "scheduled" && (
            <DateTimeDeadlineInput
              label="ഫലം പബ്ലിഷ് ആകുന്ന സമയം"
              value={cycle.resultPublishConfig?.scheduledAt}
              onChange={(v) =>
                onUpdateCycle((prev) => ({
                  ...prev,
                  resultPublishConfig: {
                    ...(prev.resultPublishConfig || { mode: "scheduled" }),
                    scheduledAt: v,
                  },
                  updatedAt: new Date().toISOString(),
                }))
              }
              defaultTime="10:00"
              isDark={themeDark}
            />
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
          {[
            { key: "showTeacherMarks", label: "ഉസ്താദിന്റെ പോയിന്റുകൾ രക്ഷിതാവിന് കാണിക്കുക" },
            { key: "showRank", label: "റാങ്ക് രക്ഷിതാവിന് കാണിക്കുക" },
            { key: "showRemarks", label: "അധ്യാപക കുറിപ്പ് (Remarks) കാണിക്കുക" },
            { key: "showQuestionBreakdown", label: "ഓരോ ചോദ്യത്തിന്റെയും മാർക്ക് കാണിക്കുക" },
          ].map((opt) => {
            const cfg = cycle.resultPublishConfig || { mode: "manual" };
            const checked = (cfg as Record<string, any>)[opt.key] !== false;
            return (
              <label key={opt.key} className="flex items-center gap-2 text-xs font-bold cursor-pointer min-h-[36px]">
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={(e) =>
                    onUpdateCycle((prev) => ({
                      ...prev,
                      resultPublishConfig: {
                        ...(prev.resultPublishConfig || { mode: "manual" }),
                        [opt.key]: e.target.checked,
                      },
                      updatedAt: new Date().toISOString(),
                    }))
                  }
                  className="w-4 h-4 accent-teal-600"
                />
                <span>{opt.label}</span>
              </label>
            );
          })}
        </div>
      </div>

      {/* 5. Danger Zone (Archive / Permanent Delete with DELETE Guard) */}
      <div className={`p-5 rounded-3xl border space-y-3 ${surfaceCls}`}>
        <h3 className="text-base font-black text-rose-600 dark:text-rose-400">5. ആർക്കൈവും നീക്കം ചെയ്യലും</h3>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onArchiveToggle(cycle)}
            className="min-h-[44px] px-4 rounded-xl border border-amber-300 dark:border-amber-800 text-amber-700 dark:text-amber-400 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            {cycle.isArchived ? <ArchiveRestore className="w-4 h-4" /> : <Archive className="w-4 h-4" />}
            <span>{cycle.isArchived ? "ആർക്കൈവിൽ നിന്ന് പുനഃസ്ഥാപിക്കുക" : "ഈ ടേം ആർക്കൈവ് ചെയ്യുക"}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setDeleteTyped("");
              setDeleteConfirmOpen(true);
            }}
            className="min-h-[44px] px-4 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
          >
            <Trash2 className="w-4 h-4" />
            <span>സ്ഥിരമായി ഡിലീറ്റ് ചെയ്യുക</span>
          </button>
        </div>

        {deleteConfirmOpen && (
          <div className="p-4 rounded-2xl border border-rose-300 dark:border-rose-800 bg-rose-50/70 dark:bg-rose-950/30 space-y-2.5">
            <p className="text-xs font-bold text-rose-800 dark:text-rose-200">
              മുന്നറിയിപ്പ്: ഈ ടേമിലെ എല്ലാ മാർക്കുകളും രേഖകളും ശാശ്വതമായി നഷ്ടപ്പെടും! തുടരാൻ താഴെ <span className="font-mono font-black">DELETE</span> എന്ന് ടൈപ്പ് ചെയ്യുക.
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                value={deleteTyped}
                onChange={(e) => setDeleteTyped(e.target.value)}
                placeholder="DELETE"
                className={`min-h-[44px] px-3 rounded-xl border text-xs font-mono font-bold ${surfaceCls}`}
              />
              <button
                type="button"
                disabled={deleteTyped.trim().toUpperCase() !== "DELETE"}
                onClick={() => {
                  setDeleteConfirmOpen(false);
                  onRequestDelete(cycle);
                }}
                className="min-h-[44px] px-4 rounded-xl bg-rose-600 text-white text-xs font-extrabold cursor-pointer disabled:opacity-40"
              >
                ഉറപ്പാക്കി ഡിലീറ്റ് ചെയ്യുക
              </button>
              <button
                type="button"
                onClick={() => setDeleteConfirmOpen(false)}
                className="min-h-[44px] px-3 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-bold cursor-pointer"
              >
                റദ്ദാക്കുക
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
