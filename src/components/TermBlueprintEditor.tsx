import React, { useState } from "react";
import { Plus, Trash2, RotateCcw, Copy, Check } from "lucide-react";
import {
  AssessmentComponentKind,
  SubjectAssessmentComponent,
  SubjectMarkSplitConfig,
  SubjectTermBlueprint,
  TermBlueprintKey,
} from "../types";

interface TermBlueprintEditorProps {
  subjectNameMl: string;
  termBlueprints: Partial<Record<TermBlueprintKey, SubjectTermBlueprint>>;
  legacyMarkSplit?: SubjectMarkSplitConfig;
  onChange: (next: Partial<Record<TermBlueprintKey, SubjectTermBlueprint>>) => void;
  onCopyTermToClassSubjects?: (termKey: TermBlueprintKey, blueprint: SubjectTermBlueprint) => void;
}

const TERM_TABS: { id: TermBlueprintKey; label: string }[] = [
  { id: "default", label: "ഡിഫോൾട്ട് (എല്ലാ ടേമും)" },
  { id: "quarterly", label: "പാദവാർഷികം" },
  { id: "half_yearly", label: "അർദ്ധവാർഷികം" },
  { id: "annual", label: "വാർഷികം" },
  { id: "model", label: "മോഡൽ" },
];

const KIND_LABELS: Record<AssessmentComponentKind, string> = {
  te: "TE (എഴുത്ത്)",
  ce: "CE",
  practical: "പ്രാക്ടിക്കൽ",
  sub_paper: "ഉപപാഠം / കസ്റ്റം",
};

function buildLegacyDefaultBlueprint(
  legacySplit?: SubjectMarkSplitConfig,
  subjectNameMl?: string
): SubjectTermBlueprint {
  if (legacySplit?.enabled) {
    const subKind: AssessmentComponentKind = /ce|continuous|നിരന്തര/i.test(legacySplit.subLabelMl)
      ? "ce"
      : /prac|പ്രാക്ടിക്കൽ|oral/i.test(legacySplit.subLabelMl)
      ? "practical"
      : "sub_paper";
    return {
      maxMark: (legacySplit.mainMax || 40) + (legacySplit.subMax || 10),
      passMark: 18,
      components: [
        {
          id: "te",
          kind: "te",
          labelMl: legacySplit.mainLabelMl || "എഴുത്ത് (TE)",
          max: legacySplit.mainMax || 40,
        },
        {
          id: "sub",
          kind: subKind,
          labelMl: legacySplit.subLabelMl || "ഉപപാഠം",
          max: legacySplit.subMax || 10,
        },
      ],
    };
  }
  const cleanName = (subjectNameMl || "").trim();
  const isQuranSpecial =
    cleanName.includes("ഖുർആൻ") ||
    cleanName.includes("തഫ്ഹീമുത്തിലാവ") ||
    cleanName.includes("കേട്ടെഴുത്ത്");
  return {
    maxMark: 50,
    passMark: isQuranSpecial ? 20 : 18,
    components: [{ id: "te", kind: "te", labelMl: "എഴുത്ത് (TE)", max: 50 }],
  };
}

export default function TermBlueprintEditor({
  subjectNameMl,
  termBlueprints,
  legacyMarkSplit,
  onChange,
  onCopyTermToClassSubjects,
}: TermBlueprintEditorProps) {
  const [activeTerm, setActiveTerm] = useState<TermBlueprintKey>("default");
  const [copiedNotice, setCopiedNotice] = useState(false);

  const fallbackBase =
    termBlueprints.default || buildLegacyDefaultBlueprint(legacyMarkSplit, subjectNameMl);
  const hasExplicitTerm = Boolean(termBlueprints[activeTerm]);
  const currentBp: SubjectTermBlueprint =
    termBlueprints[activeTerm] || {
      maxMark: fallbackBase.maxMark,
      passMark: fallbackBase.passMark,
      components: fallbackBase.components.map((c) => ({ ...c })),
    };

  const commitBlueprint = (updated: SubjectTermBlueprint) => {
    onChange({
      ...termBlueprints,
      [activeTerm]: updated,
    });
  };

  const handleClearTermOverride = () => {
    if (activeTerm === "default") return;
    const copy = { ...termBlueprints };
    delete copy[activeTerm];
    onChange(copy);
  };

  const shortSubjectName = (subjectNameMl || "").replace(/\(.*\)/, "").trim() || "വിഷയം";

  const applyPreset = (preset: "full_te" | "te_ce" | "sub_paper" | "te_ce_prac") => {
    const pass = currentBp.passMark || 18;
    if (preset === "full_te") {
      commitBlueprint({
        maxMark: 50,
        passMark: Math.min(50, pass),
        components: [{ id: "te", kind: "te", labelMl: "എഴുത്ത് (TE)", max: 50 }],
      });
    } else if (preset === "te_ce") {
      commitBlueprint({
        maxMark: 50,
        passMark: Math.min(50, pass),
        components: [
          { id: "te", kind: "te", labelMl: "എഴുത്ത് (TE)", max: 40 },
          { id: "ce", kind: "ce", labelMl: "CE", max: 10 },
        ],
      });
    } else if (preset === "sub_paper") {
      commitBlueprint({
        maxMark: 50,
        passMark: Math.min(50, pass),
        components: [
          { id: "te", kind: "te", labelMl: shortSubjectName, max: 40 },
          { id: "sub", kind: "sub_paper", labelMl: "ഉപപാഠപുസ്തകം", max: 10 },
        ],
      });
    } else {
      commitBlueprint({
        maxMark: 50,
        passMark: Math.min(50, pass),
        components: [
          { id: "te", kind: "te", labelMl: "എഴുത്ത് (TE)", max: 30 },
          { id: "ce", kind: "ce", labelMl: "CE", max: 10 },
          { id: "prac", kind: "practical", labelMl: "പ്രാക്ടിക്കൽ", max: 10 },
        ],
      });
    }
  };

  const handleMaxMarkChange = (rawVal: string) => {
    const nextMax = Math.max(1, parseInt(rawVal, 10) || 50);
    const oldPassRatio = currentBp.maxMark > 0 ? currentBp.passMark / currentBp.maxMark : 0.36;
    const nextPass = Math.max(1, Math.min(nextMax, Math.round(nextMax * oldPassRatio)));
    let nextComps = currentBp.components.map((c) => ({ ...c }));
    if (nextComps.length === 1) {
      nextComps[0].max = nextMax;
    } else {
      const teIdx = nextComps.findIndex((c) => c.kind === "te");
      const nonTeSum = nextComps.reduce(
        (acc, c, idx) => (idx === teIdx ? acc : acc + (c.max || 0)),
        0
      );
      if (teIdx !== -1 && nextMax > nonTeSum) {
        nextComps[teIdx].max = nextMax - nonTeSum;
      }
    }
    commitBlueprint({
      maxMark: nextMax,
      passMark: nextPass,
      components: nextComps,
    });
  };

  const handleComponentUpdate = (
    idx: number,
    patch: Partial<SubjectAssessmentComponent>,
    autoAdjustTe: boolean = false
  ) => {
    const nextComps = currentBp.components.map((c, i) => (i === idx ? { ...c, ...patch } : { ...c }));
    const editedComp = nextComps[idx];

    // Smart Auto-TE Balance when CE / Practical / SubPaper max changes
    if (autoAdjustTe && editedComp.kind !== "te") {
      const teIdx = nextComps.findIndex((c) => c.kind === "te");
      if (teIdx !== -1) {
        const nonTeSum = nextComps.reduce(
          (sum, c, i) => (i === teIdx ? sum : sum + (c.max || 0)),
          0
        );
        if (currentBp.maxMark > nonTeSum) {
          nextComps[teIdx].max = currentBp.maxMark - nonTeSum;
        }
      }
    }

    commitBlueprint({
      ...currentBp,
      components: nextComps,
    });
  };

  const handleAddComponent = () => {
    if (currentBp.components.length >= 4) return;
    const existingKinds = new Set(currentBp.components.map((c) => c.kind));
    const nextKind: AssessmentComponentKind = !existingKinds.has("ce")
      ? "ce"
      : !existingKinds.has("practical")
      ? "practical"
      : "sub_paper";
    const defaultLabel =
      nextKind === "ce" ? "CE" : nextKind === "practical" ? "പ്രാക്ടിക്കൽ" : "ഉപപാഠം";
    const defaultSlice = Math.min(10, Math.max(1, Math.floor(currentBp.maxMark * 0.2)));
    const nextComps = currentBp.components.map((c) => ({ ...c }));
    const teIdx = nextComps.findIndex((c) => c.kind === "te");
    if (teIdx !== -1 && nextComps[teIdx].max > defaultSlice) {
      nextComps[teIdx].max = nextComps[teIdx].max - defaultSlice;
    }
    nextComps.push({
      id: `${nextKind}_${Date.now().toString(36)}`,
      kind: nextKind,
      labelMl: defaultLabel,
      max: defaultSlice,
    });
    commitBlueprint({
      ...currentBp,
      components: nextComps,
    });
  };

  const handleRemoveComponent = (idx: number) => {
    if (currentBp.components.length <= 1) return;
    const removed = currentBp.components[idx];
    const nextComps = currentBp.components.filter((_, i) => i !== idx).map((c) => ({ ...c }));
    const teIdx = nextComps.findIndex((c) => c.kind === "te");
    if (teIdx !== -1) {
      nextComps[teIdx].max = (nextComps[teIdx].max || 0) + (removed.max || 0);
    }
    commitBlueprint({
      ...currentBp,
      components: nextComps,
    });
  };

  const compSum = currentBp.components.reduce((sum, c) => sum + (c.max || 0), 0);
  const isBalanced = compSum === currentBp.maxMark;

  return (
    <div className="p-3.5 rounded-2xl border border-slate-200 bg-slate-50/80 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <span className="font-extrabold text-slate-900 text-xs block">
            ടേം തിരിച്ചുള്ള മാർക്ക് ഘടന (Term-Wise TE / CE / പ്രാക്ടിക്കൽ / ഉപപാഠം)
          </span>
          <span className="text-[11px] text-slate-500 block">
            ഓരോ ടേമിലും ആകെ മാർക്കും ഭാഗങ്ങളും സെറ്റ് ചെയ്യാം (CE ഇടുമ്പോൾ TE തനിയെ കുറയും)
          </span>
        </div>
        {onCopyTermToClassSubjects && (
          <button
            type="button"
            onClick={() => {
              onCopyTermToClassSubjects(activeTerm, currentBp);
              setCopiedNotice(true);
              setTimeout(() => setCopiedNotice(false), 2500);
            }}
            className="px-2.5 py-1.5 bg-white hover:bg-purple-50 text-purple-700 border border-purple-200 rounded-xl text-[11px] font-bold flex items-center gap-1 cursor-pointer transition"
          >
            {copiedNotice ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copiedNotice ? "പകർത്തി!" : "ക്ലാസിലെ മറ്റ് വിഷയങ്ങൾക്കും പകർത്തുക"}</span>
          </button>
        )}
      </div>

      {/* Term Tabs */}
      <div className="flex flex-wrap gap-1.5">
        {TERM_TABS.map((t) => {
          const isSelected = activeTerm === t.id;
          const isConfigured = Boolean(termBlueprints[t.id]);
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTerm(t.id)}
              className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold transition flex items-center gap-1.5 cursor-pointer border ${
                isSelected
                  ? "bg-purple-600 text-white border-purple-600 shadow-xs"
                  : isConfigured
                  ? "bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100"
                  : "bg-white text-slate-600 border-slate-200 hover:bg-slate-100"
              }`}
            >
              <span>{t.label}</span>
              {isConfigured && t.id !== "default" && (
                <span className="text-[10px] font-mono">✓</span>
              )}
            </button>
          );
        })}
      </div>

      {activeTerm !== "default" && (
        <div className="flex items-center justify-between text-[11px] px-2.5 py-1.5 rounded-xl bg-white border border-slate-200">
          <span className={hasExplicitTerm ? "text-emerald-700 font-bold" : "text-slate-500"}>
            {hasExplicitTerm
              ? `✓ ${TERM_TABS.find((t) => t.id === activeTerm)?.label} ടേമിന് പ്രത്യേക നിയമം സജീവമാണ്`
              : "നിലവിൽ 'ഡിഫോൾട്ട്' നിയമം പിന്തുടരുന്നു — താഴെ മാറ്റിയാൽ ഈ ടേമിന് മാത്രമാകും"}
          </span>
          {hasExplicitTerm && (
            <button
              type="button"
              onClick={handleClearTermOverride}
              className="text-rose-600 hover:underline font-bold flex items-center gap-1 cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              <span>ഡിഫോൾട്ടാക്കുക</span>
            </button>
          )}
        </div>
      )}

      {/* Max, Pass & 1-Click Presets */}
      <div className="grid grid-cols-2 sm:grid-cols-12 gap-2.5 items-end">
        <div className="sm:col-span-3">
          <label className="block text-[11px] font-bold text-slate-600 mb-1">
            ആകെ മാർക്ക് (Max)
          </label>
          <input
            type="number"
            min={1}
            max={500}
            value={currentBp.maxMark}
            onChange={(e) => handleMaxMarkChange(e.target.value)}
            className="w-full bg-white border border-slate-200 px-2.5 py-1.5 rounded-xl text-slate-900 font-mono font-bold text-xs outline-none focus:ring-2 focus:ring-purple-500 tabular-nums"
          />
        </div>
        <div className="sm:col-span-3">
          <label className="block text-[11px] font-bold text-slate-600 mb-1">
            പാസ്സ് മാർക്ക് (Pass)
          </label>
          <input
            type="number"
            min={1}
            max={currentBp.maxMark}
            value={currentBp.passMark}
            onChange={(e) =>
              commitBlueprint({
                ...currentBp,
                passMark: Math.min(currentBp.maxMark, Math.max(1, parseInt(e.target.value, 10) || 18)),
              })
            }
            className="w-full bg-white border border-slate-200 px-2.5 py-1.5 rounded-xl text-emerald-700 font-mono font-bold text-xs outline-none focus:ring-2 focus:ring-emerald-500 tabular-nums"
          />
        </div>
        <div className="col-span-2 sm:col-span-6 flex flex-wrap gap-1">
          <button
            type="button"
            onClick={() => applyPreset("full_te")}
            className="px-2 py-1.5 rounded-lg bg-white border border-slate-200 hover:border-purple-300 text-[10px] font-bold text-slate-700 cursor-pointer"
          >
            Full TE (50)
          </button>
          <button
            type="button"
            onClick={() => applyPreset("te_ce")}
            className="px-2 py-1.5 rounded-lg bg-white border border-slate-200 hover:border-purple-300 text-[10px] font-bold text-slate-700 cursor-pointer"
          >
            TE 40 + CE 10
          </button>
          <button
            type="button"
            onClick={() => applyPreset("sub_paper")}
            className="px-2 py-1.5 rounded-lg bg-white border border-slate-200 hover:border-purple-300 text-[10px] font-bold text-slate-700 cursor-pointer"
          >
            40 + ഉപപാഠം 10
          </button>
          <button
            type="button"
            onClick={() => applyPreset("te_ce_prac")}
            className="px-2 py-1.5 rounded-lg bg-white border border-slate-200 hover:border-purple-300 text-[10px] font-bold text-slate-700 cursor-pointer"
          >
            TE 30+CE 10+Prac 10
          </button>
        </div>
      </div>

      {/* Assessment Components List */}
      <div className="space-y-1.5 pt-1 border-t border-slate-200">
        {currentBp.components.map((comp, idx) => (
          <div key={comp.id || idx} className="grid grid-cols-12 gap-1.5 items-center">
            <div className="col-span-4 sm:col-span-4">
              <select
                value={comp.kind}
                onChange={(e) => {
                  const newKind = e.target.value as AssessmentComponentKind;
                  handleComponentUpdate(idx, {
                    kind: newKind,
                    labelMl:
                      newKind === "ce"
                        ? "CE"
                        : newKind === "practical"
                        ? "പ്രാക്ടിക്കൽ"
                        : newKind === "te"
                        ? "എഴുത്ത് (TE)"
                        : "ഉപപാഠപുസ്തകം",
                  });
                }}
                className="w-full bg-white border border-slate-200 px-2 py-1.5 rounded-xl text-[11px] font-bold text-slate-800 outline-none focus:ring-2 focus:ring-purple-500"
              >
                {(Object.keys(KIND_LABELS) as AssessmentComponentKind[]).map((k) => (
                  <option key={k} value={k}>
                    {KIND_LABELS[k]}
                  </option>
                ))}
              </select>
            </div>
            <div className="col-span-5 sm:col-span-5">
              <input
                type="text"
                value={comp.labelMl}
                onChange={(e) => handleComponentUpdate(idx, { labelMl: e.target.value })}
                placeholder="പേര് (ഉദാ: ദുറൂസ് / CE)"
                className="w-full bg-white border border-slate-200 px-2.5 py-1.5 rounded-xl text-[11px] font-bold text-slate-900 outline-none focus:ring-2 focus:ring-purple-500"
              />
            </div>
            <div className="col-span-2 sm:col-span-2">
              <input
                type="number"
                min={1}
                max={currentBp.maxMark}
                value={comp.max}
                onChange={(e) =>
                  handleComponentUpdate(
                    idx,
                    { max: Math.max(1, parseInt(e.target.value, 10) || 1) },
                    comp.kind !== "te"
                  )
                }
                className="w-full bg-white border border-slate-200 px-1.5 py-1.5 rounded-xl text-center font-mono font-bold text-xs text-slate-900 outline-none focus:ring-2 focus:ring-purple-500 tabular-nums"
              />
            </div>
            <div className="col-span-1 flex justify-end">
              {currentBp.components.length > 1 && (
                <button
                  type="button"
                  onClick={() => handleRemoveComponent(idx)}
                  aria-label="ഭാഗം നീക്കം ചെയ്യുക"
                  className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-lg cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>
        ))}

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5">
          {currentBp.components.length < 4 ? (
            <button
              type="button"
              onClick={handleAddComponent}
              className="px-2.5 py-1 bg-white hover:bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-xl text-[11px] font-bold flex items-center gap-1 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>+ ഭാഗം ചേർക്കുക (CE / പ്രാക്ടിക്കൽ / ഉപപാഠം)</span>
            </button>
          ) : (
            <span className="text-[10px] text-slate-400">പരമാവധി 4 ഭാഗങ്ങൾ</span>
          )}

          <div className="flex items-center gap-2 text-[11px] font-mono tabular-nums">
            <span
              className={`font-bold ${isBalanced ? "text-emerald-700" : "text-amber-700"}`}
            >
              ആകെ: {compSum} / {currentBp.maxMark}
            </span>
            {!isBalanced && (
              <button
                type="button"
                onClick={() =>
                  commitBlueprint({
                    ...currentBp,
                    maxMark: compSum,
                  })
                }
                className="px-2 py-0.5 bg-amber-100 hover:bg-amber-200 text-amber-900 rounded-lg font-sans font-bold text-[10px] cursor-pointer"
              >
                Max = {compSum} ആക്കുക
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
