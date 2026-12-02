import React, { useMemo, useState } from "react";
import {
  Printer,
  Tag,
  BookOpen,
  Users,
  Layers,
  QrCode,
} from "lucide-react";
import { useFest } from "../../context/MeeladFestContext";
import { MeeladQrVisual } from "./MeeladQrVisual";
import {
  buildCandidateQrUrl,
  buildStageQrUrl,
} from "../../utils/meeladHubBridge";

export const MeeladExportsView: React.FC = () => {
  const {
    festSettings,
    teams,
    categories,
    students,
    programs,
    stages,
    institutionUid,
    genderFilter,
    addExportLog,
    isDark,
  } = useFest();

  const [activeExportType, setActiveExportType] = useState<
    "badges" | "stage-posters" | "score-sheet" | "team-chart"
  >("badges");
  const [selectedTeam, setSelectedTeam] = useState<string>("All");
  const [selectedCategory, setSelectedCategory] = useState<string>("All");
  const [selectedProgramId, setSelectedProgramId] = useState<string>(
    programs[0]?.id || ""
  );

  const cardBg = isDark
    ? "bg-slate-900 border-slate-800"
    : "bg-white border-slate-200";

  const filteredStudents = useMemo(() => {
    return students
      .filter((s) => {
        if (selectedTeam !== "All" && s.teamId !== selectedTeam) return false;
        if (selectedCategory !== "All" && s.categoryId !== selectedCategory)
          return false;
        if (genderFilter !== "All" && s.gender !== genderFilter) return false;
        return true;
      })
      .sort((a, b) => a.chestNo - b.chestNo);
  }, [students, selectedTeam, selectedCategory, genderFilter]);

  const selectedProgram =
    programs.find((p) => p.id === selectedProgramId) || programs[0];

  const handlePrint = () => {
    addExportLog(
      activeExportType === "badges"
        ? "QR Chest Badges"
        : activeExportType === "stage-posters"
        ? "Stage QR Posters"
        : activeExportType === "score-sheet"
        ? "Judge Score Sheet"
        : "Team Roster Chart",
      selectedTeam === "All" ? "All Teams" : selectedTeam
    );
    window.print();
  };

  return (
    <div className="space-y-5 pb-14">
      {/* Header */}
      <div className={`p-5 rounded-3xl border space-y-4 print:hidden ${cardBg}`}>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-extrabold flex items-center gap-2">
              <QrCode className="w-5 h-5 text-emerald-600" />
              <span>പ്രിന്റ് & QR ബാഡ്ജ് സെന്റർ</span>
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              സ്മാർട്ട് QR ചെസ്റ്റ് കാർഡുകൾ, വേദി പോസ്റ്ററുകൾ, ജഡ്ജ് സ്‌കോർ ഷീറ്റുകൾ എന്നിവ പ്രിന്റ് ചെയ്യാം.
            </p>
          </div>
          <button
            type="button"
            onClick={handlePrint}
            className="min-h-[40px] px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer self-start sm:self-auto"
          >
            <Printer className="w-4 h-4" />
            <span>പ്രിന്റ് ചെയ്യുക (PDF / A4)</span>
          </button>
        </div>

        <div className="flex items-center gap-2 overflow-x-auto pb-1 text-xs">
          <button
            type="button"
            onClick={() => setActiveExportType("badges")}
            className={`px-3.5 py-2 rounded-xl font-bold whitespace-nowrap flex items-center gap-1.5 cursor-pointer ${
              activeExportType === "badges"
                ? "bg-emerald-600 text-white"
                : "bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300"
            }`}
          >
            <Tag className="w-3.5 h-3.5" />
            <span>QR ചെസ്റ്റ് കാർഡുകൾ ({filteredStudents.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveExportType("stage-posters")}
            className={`px-3.5 py-2 rounded-xl font-bold whitespace-nowrap flex items-center gap-1.5 cursor-pointer ${
              activeExportType === "stage-posters"
                ? "bg-emerald-600 text-white"
                : "bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300"
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>വേദി QR പോസ്റ്ററുകൾ ({stages.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveExportType("score-sheet")}
            className={`px-3.5 py-2 rounded-xl font-bold whitespace-nowrap flex items-center gap-1.5 cursor-pointer ${
              activeExportType === "score-sheet"
                ? "bg-emerald-600 text-white"
                : "bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300"
            }`}
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span>ജഡ്ജ് സ്‌കോർ ഷീറ്റ്</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveExportType("team-chart")}
            className={`px-3.5 py-2 rounded-xl font-bold whitespace-nowrap flex items-center gap-1.5 cursor-pointer ${
              activeExportType === "team-chart"
                ? "bg-emerald-600 text-white"
                : "bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300"
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            <span>ടീം റോസ്റ്റർ ചാർട്ട്</span>
          </button>
        </div>
      </div>

      {/* 1. SMART QR CHEST CARDS */}
      {activeExportType === "badges" && (
        <div className="space-y-4">
          <div
            className={`p-3.5 rounded-2xl border flex flex-wrap items-center gap-3 text-xs print:hidden ${cardBg}`}
          >
            <select
              value={selectedTeam}
              onChange={(e) => setSelectedTeam(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-bold"
            >
              <option value="All">എല്ലാ ടീമുകളും</option>
              {teams.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-bold"
            >
              <option value="All">എല്ലാ കാറ്റഗറികളും</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 xs:grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 print:grid-cols-3 print:gap-3">
            {filteredStudents.map((stu) => {
              const team = teams.find((t) => t.id === stu.teamId);
              const cat = categories.find((c) => c.id === stu.categoryId);
              const qrUrl = buildCandidateQrUrl(institutionUid, stu.chestNo);
              return (
                <div
                  key={stu.id}
                  className="bg-white text-slate-900 rounded-2xl border-2 border-slate-900 p-4 flex flex-col items-center justify-between text-center space-y-2.5 break-inside-avoid"
                >
                  <div
                    className="w-full py-1 px-2 rounded-lg text-white text-[10px] font-black uppercase tracking-wider truncate"
                    style={{ backgroundColor: team?.color || "#0f172a" }}
                  >
                    {festSettings.festName}
                  </div>

                  <div className="flex items-center justify-between w-full gap-2 px-1">
                    <div className="text-left">
                      <div className="text-[9px] font-bold text-slate-500 uppercase">
                        CHEST NO
                      </div>
                      <div className="text-2xl font-black font-mono tabular-nums">
                        #{stu.chestNo}
                      </div>
                    </div>
                    <MeeladQrVisual value={qrUrl} size={74} />
                  </div>

                  <div className="w-full border-t border-slate-200 pt-2 space-y-0.5">
                    <div className="font-extrabold text-xs truncate">
                      {stu.name}
                    </div>
                    <div className="text-[10px] text-slate-600 truncate">
                      Class {stu.classNumber} · {cat?.name}
                    </div>
                    <div
                      className="text-[10px] font-extrabold truncate"
                      style={{ color: team?.color }}
                    >
                      {team?.name}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* 2. STAGE WALL QR POSTERS (TIER 4) */}
      {activeExportType === "stage-posters" && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5 print:grid-cols-2">
          {stages.map((st) => (
            <div
              key={st.id}
              className="bg-white text-slate-900 rounded-3xl border-2 border-slate-900 p-6 flex flex-col items-center text-center space-y-3 break-inside-avoid"
            >
              <div className="text-[11px] font-black uppercase tracking-wider text-emerald-700">
                {festSettings.madrassaName} · {festSettings.festName}
              </div>
              <h3 className="text-2xl font-black">{st.name}</h3>
              <p className="text-xs text-slate-600">
                ഈ വേദിയിലെ ലൈവ് പ്രോഗ്രാമുകളും ഷെഡ്യൂളും അറിയാൻ QR സ്കാൻ ചെയ്യുക
              </p>
              <MeeladQrVisual
                value={buildStageQrUrl(institutionUid, st.id)}
                size={150}
              />
              <div className="text-[11px] font-bold text-slate-500">
                {st.location || st.locationDetails || "Main Venue"}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* 3. JUDGE SCORE SHEET / CALL SHEET */}
      {activeExportType === "score-sheet" && selectedProgram && (
        <div className="space-y-4">
          <div className={`p-4 rounded-2xl border print:hidden ${cardBg}`}>
            <select
              value={selectedProgram.id}
              onChange={(e) => setSelectedProgramId(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-extrabold"
            >
              {programs.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.code} · {p.name} ({p.participants.length})
                </option>
              ))}
            </select>
          </div>

          <div className="bg-white text-slate-900 rounded-2xl border border-slate-300 p-6 space-y-4">
            <div className="text-center border-b border-slate-200 pb-3">
              <div className="text-xs font-bold uppercase text-slate-500">
                {festSettings.madrassaName} · {festSettings.festName}
              </div>
              <h3 className="text-lg font-black mt-0.5">
                {selectedProgram.code} · {selectedProgram.name} — Judge Mark Sheet
              </h3>
              <p className="text-xs text-slate-600">
                {categories.find((c) => c.id === selectedProgram.categoryId)
                  ?.name || "General"}{" "}
                · {selectedProgram.location} · {selectedProgram.type}
              </p>
            </div>

            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b-2 border-slate-900">
                  <th className="py-2 px-2">Code</th>
                  <th className="py-2 px-2">Chest #</th>
                  <th className="py-2 px-2">Sign / Check-In</th>
                  <th className="py-2 px-2 text-center">Judge 1</th>
                  <th className="py-2 px-2 text-center">Judge 2</th>
                  <th className="py-2 px-2 text-center">Total / Remarks</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {selectedProgram.participants.map((pt, idx) => (
                  <tr key={pt.studentId}>
                    <td className="py-3 px-2 font-mono font-black">
                      {pt.codeLetter || String.fromCharCode(65 + (idx % 26))}
                    </td>
                    <td className="py-3 px-2 font-mono font-bold">
                      #{pt.chestNo}
                    </td>
                    <td className="py-3 px-2 text-[11px] text-slate-500">
                      {pt.checkedInAt ? `QR ${pt.checkedInAt}` : "__________"}
                    </td>
                    <td className="py-3 px-2 border-l border-slate-200" />
                    <td className="py-3 px-2 border-l border-slate-200" />
                    <td className="py-3 px-2 border-l border-slate-200" />
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 4. TEAM ROSTER CHART */}
      {activeExportType === "team-chart" && (
        <div className="space-y-4">
          {teams.map((team) => {
            const members = students
              .filter((s) => s.teamId === team.id)
              .sort((a, b) => a.chestNo - b.chestNo);
            return (
              <div
                key={team.id}
                className="bg-white text-slate-900 rounded-2xl border border-slate-300 p-5 space-y-3 break-inside-avoid"
              >
                <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                  <h3
                    className="font-black text-base"
                    style={{ color: team.color }}
                  >
                    {team.name} ({members.length} കുട്ടികൾ)
                  </h3>
                  <span className="text-xs font-bold text-slate-500">
                    {team.code}
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2 text-xs">
                  {members.map((m) => (
                    <div
                      key={m.id}
                      className="p-2 rounded-lg bg-slate-50 border border-slate-200 flex items-center justify-between"
                    >
                      <span className="font-bold truncate">
                        #{m.chestNo} · {m.name}
                      </span>
                      <span className="text-[11px] text-slate-500 shrink-0">
                        C{m.classNumber}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
