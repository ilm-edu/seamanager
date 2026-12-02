import React, { useState } from "react";
import {
  CalendarDays,
  Plus,
  Edit2,
  Trash2,
  Clock,
  MapPin,
  Play,
  QrCode,
  Printer,
  X,
  CheckCircle2,
} from "lucide-react";
import { useFest } from "../../context/MeeladFestContext";
import { FestProgram, FestStage } from "../../types/meeladFest";
import { MeeladQrVisual } from "./MeeladQrVisual";
import { buildStageQrUrl } from "../../utils/meeladHubBridge";
import { MeeladQrScannerModal } from "./MeeladQrScannerModal";

export const MeeladScheduleView: React.FC = () => {
  const {
    stages,
    programs,
    categories,
    addStage,
    updateStage,
    deleteStage,
    updateProgram,
    institutionUid,
    eventInfo,
    requestConfirm,
    showFestToast,
    isDark,
  } = useFest();

  const [selectedStageId, setSelectedStageId] = useState<string>("All");
  const [isStageModalOpen, setIsStageModalOpen] = useState(false);
  const [editingStage, setEditingStage] = useState<FestStage | null>(null);
  const [stageForm, setStageForm] = useState({
    name: "",
    location: "",
    description: "",
  });

  const [schedulingProgram, setSchedulingProgram] =
    useState<FestProgram | null>(null);
  const [schedForm, setSchedForm] = useState({
    stageId: stages[0]?.id || "",
    scheduledTime: "10:00 AM",
    durationMinutes: 20,
  });

  // Smart QR Check-In & Stage Wall Poster Modals
  const [qrCheckInStageId, setQrCheckInStageId] = useState<string | undefined>(
    undefined
  );
  const [isQrCheckInOpen, setIsQrCheckInOpen] = useState(false);
  const [posterStage, setPosterStage] = useState<FestStage | null>(null);

  const cardBg = isDark
    ? "bg-slate-900 border-slate-800"
    : "bg-white border-slate-200";

  const filteredPrograms = programs.filter(
    (p) => selectedStageId === "All" || p.stageId === selectedStageId
  );

  const handleOpenStageModal = (stage?: FestStage) => {
    if (stage) {
      setEditingStage(stage);
      setStageForm({
        name: stage.name,
        location: stage.location || stage.locationDetails || "",
        description: stage.description || "",
      });
    } else {
      setEditingStage(null);
      setStageForm({ name: "", location: "", description: "" });
    }
    setIsStageModalOpen(true);
  };

  const handleSaveStage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!stageForm.name.trim()) return;
    if (editingStage) {
      updateStage({
        ...editingStage,
        name: stageForm.name.trim(),
        location: stageForm.location,
        locationDetails: stageForm.location,
        description: stageForm.description,
      });
      showFestToast("വേദി അപ്‌ഡേറ്റ് ചെയ്തു.");
    } else {
      addStage({
        name: stageForm.name.trim(),
        type: "On Stage",
        location: stageForm.location,
        locationDetails: stageForm.location,
        description: stageForm.description,
      });
      showFestToast("പുതിയ വേദി ചേർത്തു.");
    }
    setIsStageModalOpen(false);
  };

  const handleDeleteStage = (stage: FestStage) => {
    requestConfirm({
      title: `${stage.name} നീക്കം ചെയ്യണോ?`,
      description: "ഈ വേദി പട്ടികയിൽ നിന്ന് ഒഴിവാക്കപ്പെടും.",
      confirmLabel: "നീക്കം ചെയ്യുക",
      tone: "rose",
      onConfirm: () => {
        deleteStage(stage.id);
        showFestToast("വേദി നീക്കം ചെയ്തു.", "amber");
      },
    });
  };

  const handleOpenSchedModal = (prog: FestProgram) => {
    setSchedulingProgram(prog);
    setSchedForm({
      stageId: prog.stageId || stages[0]?.id || "",
      scheduledTime: prog.scheduledTime || "10:00 AM",
      durationMinutes: prog.durationMinutes || 20,
    });
  };

  const handleSaveSchedule = (e: React.FormEvent) => {
    e.preventDefault();
    if (!schedulingProgram) return;
    updateProgram({
      ...schedulingProgram,
      stageId: schedForm.stageId,
      scheduledTime: schedForm.scheduledTime,
      durationMinutes: Number(schedForm.durationMinutes) || 20,
    });
    showFestToast("ഷെഡ്യൂൾ സേവ് ചെയ്തു.");
    setSchedulingProgram(null);
  };

  return (
    <div className="space-y-5 pb-14">
      {/* Header */}
      <div
        className={`p-5 rounded-3xl border flex flex-col md:flex-row md:items-center justify-between gap-4 ${cardBg}`}
      >
        <div>
          <h2 className="text-lg font-extrabold flex items-center gap-2">
            <CalendarDays className="w-5 h-5 text-emerald-600" />
            <span>സ്റ്റേജ് ഷെഡ്യൂൾ & QR ഗ്രീൻ റൂം ചെക്ക്-ഇൻ</span>
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            വേദികൾ ക്രമീകരിക്കുക, QR ചെക്ക്-ഇൻ വഴി കുട്ടികളുടെ ഹാജർ രേഖപ്പെടുത്തുക, വേദി പോസ്റ്ററുകൾ പ്രിന്റ് ചെയ്യുക.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setQrCheckInStageId(
                selectedStageId !== "All" ? selectedStageId : undefined
              );
              setIsQrCheckInOpen(true);
            }}
            className="min-h-[40px] px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <QrCode className="w-4 h-4" />
            <span>QR ഗ്രീൻ റൂം ചെക്ക്-ഇൻ</span>
          </button>
          <button
            type="button"
            onClick={() => handleOpenStageModal()}
            className="min-h-[40px] px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-bold flex items-center gap-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>പുതിയ വേദി</span>
          </button>
        </div>
      </div>

      {/* Stages Strip */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {stages.map((st) => {
          const stageProgs = programs.filter((p) => p.stageId === st.id);
          const liveProg = stageProgs.find((p) => p.status === "In Progress");
          return (
            <div
              key={st.id}
              className={`rounded-3xl border p-5 space-y-3 ${cardBg}`}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="font-extrabold text-sm">{st.name}</h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1 mt-0.5">
                    <MapPin className="w-3 h-3 text-emerald-600" />
                    <span>{st.location || st.locationDetails || "Main Hall"}</span>
                  </p>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setPosterStage(st)}
                    title="സ്റ്റേജ് QR പോസ്റ്റർ"
                    className="p-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 cursor-pointer"
                  >
                    <QrCode className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleOpenStageModal(st)}
                    className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <Edit2 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteStage(st)}
                    className="p-1.5 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/40 text-rose-600 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {liveProg && (
                <div className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs font-bold text-rose-700 dark:text-rose-300 flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-rose-600 animate-ping shrink-0" />
                  <span className="truncate">
                    LIVE: {liveProg.code} {liveProg.name}
                  </span>
                </div>
              )}

              <div className="flex items-center justify-between pt-1 text-xs">
                <span className="text-slate-500 tabular-nums">
                  {stageProgs.length} പ്രോഗ്രാമുകൾ
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setQrCheckInStageId(st.id);
                      setIsQrCheckInOpen(true);
                    }}
                    className="text-[11px] font-bold text-emerald-700 dark:text-emerald-400 hover:underline cursor-pointer"
                  >
                    QR ചെക്ക്-ഇൻ
                  </button>
                  <button
                    type="button"
                    onClick={() => setPosterStage(st)}
                    className="text-[11px] font-bold text-slate-600 dark:text-slate-300 hover:underline cursor-pointer"
                  >
                    QR പോസ്റ്റർ
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Stage Filter Pills */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 text-xs">
        <button
          type="button"
          onClick={() => setSelectedStageId("All")}
          className={`px-3.5 py-2 rounded-xl font-bold whitespace-nowrap cursor-pointer ${
            selectedStageId === "All"
              ? "bg-emerald-600 text-white"
              : "bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
          }`}
        >
          എല്ലാ വേദികളും ({programs.length})
        </button>
        {stages.map((st) => (
          <button
            key={st.id}
            type="button"
            onClick={() => setSelectedStageId(st.id)}
            className={`px-3.5 py-2 rounded-xl font-bold whitespace-nowrap cursor-pointer ${
              selectedStageId === st.id
                ? "bg-emerald-600 text-white"
                : "bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
            }`}
          >
            {st.name}
          </button>
        ))}
      </div>

      {/* Scheduled Programs Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filteredPrograms.map((prog) => {
          const stage = stages.find((s) => s.id === prog.stageId);
          const cat = categories.find((c) => c.id === prog.categoryId);
          const checkedInCount = prog.participants.filter(
            (pt) => pt.checkedInAt
          ).length;

          return (
            <div
              key={prog.id}
              className={`rounded-3xl border p-5 flex flex-col justify-between space-y-3 ${cardBg}`}
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[11px] font-bold px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800">
                    {prog.code}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                      prog.status === "In Progress"
                        ? "bg-rose-100 text-rose-700"
                        : prog.status === "Published"
                        ? "bg-emerald-100 text-emerald-800"
                        : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300"
                    }`}
                  >
                    {prog.status === "In Progress" ? "വേദിയിൽ ലൈവ്" : prog.status}
                  </span>
                </div>

                <h4 className="font-extrabold text-sm">{prog.name}</h4>
                <p className="text-[11px] text-slate-500">
                  {stage?.name || "വേദി നിശ്ചയിച്ചിട്ടില്ല"} ·{" "}
                  {prog.isGeneralOpen ? "ജനറൽ" : cat?.name}
                </p>

                <div className="flex items-center justify-between text-xs pt-1 tabular-nums">
                  <span className="flex items-center gap-1 font-bold text-emerald-700 dark:text-emerald-400">
                    <Clock className="w-3.5 h-3.5" />
                    <span>{prog.scheduledTime || "സമയം നൽകുക"}</span>
                  </span>
                  <span className="text-[11px] font-bold text-slate-500 flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                    <span>
                      {checkedInCount}/{prog.participants.length} Reported
                    </span>
                  </span>
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => handleOpenSchedModal(prog)}
                  className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-bold flex items-center gap-1 cursor-pointer"
                >
                  <Edit2 className="w-3 h-3" />
                  <span>സമയം/വേദി</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const nextStatus =
                      prog.status === "In Progress"
                        ? "Evaluated"
                        : "In Progress";
                    updateProgram({ ...prog, status: nextStatus });
                    showFestToast(
                      nextStatus === "In Progress"
                        ? `${prog.name} വേദിയിൽ ലൈവ് ആക്കി!`
                        : `${prog.name} പൂർത്തിയായി രേഖപ്പെടുത്തി.`
                    );
                  }}
                  className="px-3 py-1.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 text-xs font-bold flex items-center gap-1 cursor-pointer"
                >
                  <Play className="w-3 h-3" />
                  <span>
                    {prog.status === "In Progress"
                      ? "പൂർത്തിയാക്കുക"
                      : "വേദി തുടങ്ങുക"}
                  </span>
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* ADD / EDIT STAGE MODAL */}
      {isStageModalOpen && (
        <div
          className="fixed inset-0 z-[120] bg-slate-950/65 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setIsStageModalOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className={`rounded-3xl border max-w-md w-full p-6 shadow-2xl space-y-4 ${cardBg}`}
          >
            <div className="flex items-center justify-between">
              <h3 className="font-extrabold text-base">
                {editingStage ? "വേദി തിരുത്തുക" : "പുതിയ വേദി"}
              </h3>
              <button
                type="button"
                onClick={() => setIsStageModalOpen(false)}
                className="p-1.5 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSaveStage} className="space-y-3 text-xs">
              <div>
                <label className="block font-bold mb-1">വേദിയുടെ പേര് *</label>
                <input
                  type="text"
                  required
                  value={stageForm.name}
                  onChange={(e) =>
                    setStageForm({ ...stageForm, name: e.target.value })
                  }
                  placeholder="ഉദാ: Stage 1 (Main Auditorium)"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent font-bold"
                />
              </div>
              <div>
                <label className="block font-bold mb-1">സ്ഥലം / ഹാൾ</label>
                <input
                  type="text"
                  value={stageForm.location}
                  onChange={(e) =>
                    setStageForm({ ...stageForm, location: e.target.value })
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent"
                />
              </div>
              <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsStageModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 font-bold cursor-pointer"
                >
                  റദ്ദാക്കുക
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold cursor-pointer"
                >
                  സേവ് ചെയ്യുക
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* SCHEDULE PROGRAM MODAL */}
      {schedulingProgram && (
        <div
          className="fixed inset-0 z-[120] bg-slate-950/65 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setSchedulingProgram(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className={`rounded-3xl border max-w-md w-full p-6 shadow-2xl space-y-4 ${cardBg}`}
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-extrabold text-base">ഷെഡ്യൂൾ ക്രമീകരിക്കുക</h3>
                <p className="text-xs text-slate-500">{schedulingProgram.name}</p>
              </div>
              <button
                type="button"
                onClick={() => setSchedulingProgram(null)}
                className="p-1.5 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSaveSchedule} className="space-y-3 text-xs">
              <div>
                <label className="block font-bold mb-1">വേദി തിരഞ്ഞെടുക്കുക</label>
                <select
                  value={schedForm.stageId}
                  onChange={(e) =>
                    setSchedForm({ ...schedForm, stageId: e.target.value })
                  }
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-bold"
                >
                  {stages.map((st) => (
                    <option key={st.id} value={st.id}>
                      {st.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-bold mb-1">സമയം (ഉദാ: 10:30 AM)</label>
                <input
                  type="text"
                  required
                  value={schedForm.scheduledTime}
                  onChange={(e) =>
                    setSchedForm({ ...schedForm, scheduledTime: e.target.value })
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent font-bold"
                />
              </div>
              <div>
                <label className="block font-bold mb-1">ദൈർഘ്യം (മിനിറ്റ്)</label>
                <input
                  type="number"
                  min={5}
                  max={180}
                  value={schedForm.durationMinutes}
                  onChange={(e) =>
                    setSchedForm({
                      ...schedForm,
                      durationMinutes: Number(e.target.value),
                    })
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent font-bold"
                />
              </div>
              <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setSchedulingProgram(null)}
                  className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 font-bold cursor-pointer"
                >
                  റദ്ദാക്കുക
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold cursor-pointer"
                >
                  സേവ് ചെയ്യുക
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* STAGE WALL QR POSTER MODAL (TIER 4) */}
      {posterStage && (
        <div
          className="fixed inset-0 z-[120] bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setPosterStage(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className={`rounded-3xl border max-w-sm w-full p-6 shadow-2xl space-y-4 text-center ${cardBg}`}
          >
            <div className="flex items-center justify-between print:hidden">
              <span className="text-xs font-extrabold text-emerald-600">
                വേദി ലൈവ് QR പോസ്റ്റർ
              </span>
              <button
                type="button"
                onClick={() => setPosterStage(null)}
                className="p-1 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 rounded-2xl border-2 border-slate-900 bg-white text-slate-900 space-y-3 flex flex-col items-center">
              <div className="text-[11px] font-black uppercase tracking-wider text-emerald-700">
                {eventInfo.madrasaName} · {eventInfo.eventName}
              </div>
              <h4 className="text-xl font-black">{posterStage.name}</h4>
              <p className="text-xs text-slate-500">
                ഈ വേദിയിലെ ലൈവ് പ്രോഗ്രാമുകളും അടുത്ത ഇനങ്ങളും അറിയാൻ സ്കാൻ ചെയ്യുക
              </p>
              <MeeladQrVisual
                value={buildStageQrUrl(institutionUid, posterStage.id)}
                size={165}
              />
              <span className="text-[10px] font-bold text-slate-500">
                Live Schedule & Stage Board
              </span>
            </div>

            <button
              type="button"
              onClick={() => window.print()}
              className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer print:hidden"
            >
              <Printer className="w-4 h-4" />
              <span>പോസ്റ്റർ പ്രിന്റ് ചെയ്യുക</span>
            </button>
          </div>
        </div>
      )}

      {/* GREEN ROOM QR CHECK-IN SCANNER (TIER 2) */}
      <MeeladQrScannerModal
        isOpen={isQrCheckInOpen}
        onClose={() => setIsQrCheckInOpen(false)}
        mode="checkin"
        stageId={qrCheckInStageId}
      />
    </div>
  );
};
