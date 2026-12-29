import React, { useEffect, useState } from "react";
import { runFullAuditWithSummary, AuditReport } from "../services/dbAuditService";
import { AlertCircle, CheckCircle2, RefreshCw, ShieldCheck, X } from "lucide-react";

interface DatabaseAuditModalProps {
  onClose: () => void;
}

export default function DatabaseAuditModal({ onClose }: DatabaseAuditModalProps) {
  const [reports, setReports] = useState<AuditReport[]>([]);
  const [loading, setLoading] = useState(false);
  const [hasRun, setHasRun] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [summary, setSummary] = useState<{
    totalInstitutions: number;
    totalStudentsScanned: number;
    warnings: string[];
    truncated: boolean;
  } | null>(null);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [onClose]);

  const handleRunAudit = async (append: boolean = false) => {
    setLoading(true);
    setError(null);
    try {
      const result = await runFullAuditWithSummary({
        startAfterDocId: append ? nextCursor : null,
      });
      setReports((prev) => (append ? [...prev, ...result.reports] : result.reports));
      setNextCursor(result.nextCursorDocId || null);
      setSummary((prev) =>
        append && prev
          ? {
              totalInstitutions: prev.totalInstitutions + result.totalInstitutions,
              totalStudentsScanned: prev.totalStudentsScanned + result.totalStudentsScanned,
              warnings: [...prev.warnings, ...(result.warnings || [])],
              truncated: Boolean(result.truncated),
            }
          : {
              totalInstitutions: result.totalInstitutions,
              totalStudentsScanned: result.totalStudentsScanned,
              warnings: result.warnings || [],
              truncated: Boolean(result.truncated),
            }
      );
      setHasRun(true);
    } catch (err: any) {
      setHasRun(true);
      setError(err?.message || "ഡാറ്റാബേസ് പരിശോധിക്കുന്നതിനിടെ പിശക് സംഭവിച്ചു.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center z-50 p-4 animate-in fade-in"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="db-audit-modal-title"
        onClick={(e) => e.stopPropagation()}
        className="bg-white border border-slate-200 p-5 sm:p-6 rounded-2xl w-full max-w-2xl max-h-[88vh] flex flex-col space-y-4 shadow-2xl animate-in zoom-in-95"
      >
        <div className="flex justify-between items-center border-b border-slate-200 pb-3 shrink-0 gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 id="db-audit-modal-title" className="text-base sm:text-lg font-bold text-slate-900 truncate">
                ഡാറ്റാബേസ് ഓഡിറ്റ്
              </h2>
              <p className="text-[11px] text-slate-500">
                ഡ്യൂപ്ലിക്കേറ്റ് വിദ്യാർത്ഥികൾ, ഹാൾ പിഴവുകൾ, അപൂർണ്ണ രേഖകൾ എന്നിവ പരിശോധിക്കുക.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-w-[44px] min-h-[44px] -mr-2 flex items-center justify-center text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-xl transition cursor-pointer shrink-0"
            aria-label="അടയ്ക്കുക"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => handleRunAudit(false)}
              disabled={loading}
              className="min-h-[44px] bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 rounded-xl font-bold text-xs flex items-center gap-2 transition cursor-pointer disabled:opacity-50"
            >
              {loading ? <RefreshCw className="w-4 h-4 animate-spin" /> : <AlertCircle className="w-4 h-4" />}
              <span>{loading ? "പരിശോധിക്കുന്നു..." : hasRun ? "ആദ്യം മുതൽ പരിശോധിക്കുക" : "ഓഡിറ്റ് ആരംഭിക്കുക"}</span>
            </button>
            {summary?.truncated && nextCursor && !loading && (
              <button
                type="button"
                onClick={() => handleRunAudit(true)}
                className="min-h-[44px] bg-white hover:bg-slate-50 text-emerald-700 border border-emerald-300 px-4 py-2 rounded-xl font-bold text-xs transition cursor-pointer"
              >
                അടുത്ത 25 മദ്റസകൾ പരിശോധിക്കുക
              </button>
            )}
          </div>

          {summary && hasRun && !loading && (
            <div className="flex items-center gap-3 text-xs text-slate-600 font-mono tabular-nums">
              <span>മദ്റസകൾ: <strong className="text-slate-900">{summary.totalInstitutions}</strong></span>
              <span>·</span>
              <span>വിദ്യാർത്ഥികൾ: <strong className="text-slate-900">{summary.totalStudentsScanned}</strong></span>
            </div>
          )}
        </div>

        <div className="overflow-y-auto flex-1 space-y-3 pr-1">
          {!hasRun && !loading && (
            <div className="p-6 bg-slate-50 border border-slate-200 rounded-xl text-center text-xs text-slate-600">
              ക്ലൗഡ് ഡാറ്റാബേസിലെ പിഴവുകൾ കണ്ടെത്താൻ <strong>&ldquo;ഓഡിറ്റ് ആരംഭിക്കുക&rdquo;</strong> എന്ന ബട്ടണിൽ ക്ലിക്ക് ചെയ്യുക.
            </div>
          )}

          {error && (
            <div className="p-4 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-800 space-y-1">
              <div className="font-bold flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-rose-700 shrink-0" />
                <span>ഡാറ്റാബേസ് പരിശോധന പരാജയപ്പെട്ടു</span>
              </div>
              <p className="text-[11px] text-rose-700 font-mono break-all">{error}</p>
            </div>
          )}

          {summary?.truncated && hasRun && !loading && (
            <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-[11px] text-amber-900 font-semibold">
              ℹ️ ഓരോ ഘട്ടത്തിലും 25 മദ്റസകളാണ് പരിശോധിക്കുന്നത്. ബാക്കിയുള്ളവ പരിശോധിക്കാൻ മുകളിലെ &ldquo;അടുത്ത 25 മദ്റസകൾ&rdquo; ബട്ടൺ അമർത്തുക.
            </div>
          )}

          {summary && summary.warnings.length > 0 && hasRun && !loading && (
            <div className="p-3.5 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-900 space-y-1">
              <div className="font-bold">⚠️ ചില മദ്റസകൾ വായിക്കാനായില്ല ({summary.warnings.length}):</div>
              <ul className="pl-4 list-disc text-[11px] text-amber-800 space-y-0.5">
                {summary.warnings.slice(0, 8).map((w, i) => (
                  <li key={i}>{w}</li>
                ))}
              </ul>
            </div>
          )}

          {hasRun && !loading && !error && reports.length === 0 && (
            <div className="p-5 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-emerald-800 flex items-start gap-2.5">
              <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
              <div>
                <div className="font-bold text-sm">
                  ഓഡിറ്റ് പൂർത്തിയായി — ഡാറ്റാബേസിൽ പിഴവുകളൊന്നും കണ്ടെത്തിയില്ല
                </div>
                <p className="text-emerald-700/90 mt-0.5 tabular-nums">
                  {summary?.totalInstitutions || 0} മദ്റസകളിലായി {summary?.totalStudentsScanned || 0} വിദ്യാർത്ഥികളുടെ വിവരങ്ങൾ പരിശോധിച്ചു.
                </p>
              </div>
            </div>
          )}

          {reports.map((report) => (
            <div key={report.institutionId} className="bg-slate-50 border border-slate-200 p-4 rounded-xl space-y-2.5 text-xs">
              <div className="flex items-center justify-between gap-2 border-b border-slate-200 pb-2">
                <h3 className="font-bold text-slate-900 text-sm">{report.institutionName}</h3>
                <span className="text-[11px] font-mono text-slate-500">{report.institutionId}</span>
              </div>

              {report.duplicates.students.length > 0 && (
                <div className="space-y-1">
                  <p className="text-rose-700 font-bold">ആവർത്തിച്ച വിദ്യാർത്ഥികൾ (Duplicate Students):</p>
                  <ul className="space-y-1 pl-4 list-disc text-slate-700">
                    {report.duplicates.students.map((s, idx) => (
                      <li key={`${s.admissionNo}_${idx}`} className="tabular-nums">
                        <strong>{s.name}</strong> ({s.admissionNo}) — {s.count} തവണ
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {report.inconsistencies.halls.length > 0 && (
                <div className="space-y-1">
                  <p className="text-amber-800 font-bold">ഹാൾ പിഴവുകൾ (Hall Issues):</p>
                  <ul className="space-y-1 pl-4 list-disc text-slate-700">
                    {report.inconsistencies.halls.map((h, idx) => (
                      <li key={idx}>{h}</li>
                    ))}
                  </ul>
                </div>
              )}

              {report.inconsistencies.orphans.length > 0 && (
                <div className="space-y-1">
                  <p className="text-amber-800 font-bold">അപൂർണ്ണ രേഖകൾ (Incomplete Records):</p>
                  <ul className="space-y-1 pl-4 list-disc text-slate-700">
                    {report.inconsistencies.orphans.map((o, idx) => (
                      <li key={idx}>{o}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
