import React, { useState } from "react";
import {
  Users,
  Plus,
  Edit2,
  Trash2,
  Shield,
  User,
  X,
  RefreshCw,
  Layers,
} from "lucide-react";
import { useFest } from "../../context/MeeladFestContext";
import { FestCategory, FestTeam } from "../../types/meeladFest";

export const MeeladTeamsCategoriesView: React.FC<{
  initialSection?: "teams" | "categories";
  onOpenHubSettings?: (section: "teams" | "meelad") => void;
}> = ({ initialSection = "teams", onOpenHubSettings }) => {
  const {
    teams,
    setTeams,
    categories,
    addCategory,
    updateCategory,
    deleteCategory,
    students,
    programs,
    syncFromCentralHub,
    hubStudentsCount,
    requestConfirm,
    showFestToast,
    isDark,
  } = useFest();

  const [section, setSection] = useState<"teams" | "categories">(initialSection);

  // Team Modal State
  const [isTeamModalOpen, setIsTeamModalOpen] = useState(false);
  const [editingTeam, setEditingTeam] = useState<FestTeam | null>(null);
  const [teamForm, setTeamForm] = useState({
    name: "",
    code: "",
    color: "#059669",
    description: "",
    leaderName: "",
    leaderPhone: "",
  });

  // Category Modal State
  const [isCatModalOpen, setIsCatModalOpen] = useState(false);
  const [editingCat, setEditingCat] = useState<FestCategory | null>(null);
  const [catForm, setCatForm] = useState<{
    name: string;
    gender: "Male" | "Female" | "Mix";
    classesInput: string;
    chestStart: number;
    chestEnd: number;
  }>({
    name: "",
    gender: "Male",
    classesInput: "1, 2",
    chestStart: 1000,
    chestEnd: 1089,
  });

  const cardBg = isDark
    ? "bg-slate-900 border-slate-800"
    : "bg-white border-slate-200";

  const handleOpenTeamModal = (team?: FestTeam) => {
    if (team) {
      setEditingTeam(team);
      setTeamForm({
        name: team.name,
        code: team.code,
        color: team.color,
        description: team.description || "",
        leaderName: team.leaderName || "",
        leaderPhone: team.leaderPhone || "",
      });
    } else {
      setEditingTeam(null);
      setTeamForm({
        name: "",
        code: `T-${teams.length + 1}`,
        color: "#059669",
        description: "",
        leaderName: "",
        leaderPhone: "",
      });
    }
    setIsTeamModalOpen(true);
  };

  const handleSaveTeam = (e: React.FormEvent) => {
    e.preventDefault();
    if (!teamForm.name.trim()) return;
    if (editingTeam) {
      setTeams((prev) =>
        prev.map((t) => (t.id === editingTeam.id ? { ...t, ...teamForm } : t))
      );
      showFestToast("ടീം വിവരങ്ങൾ അപ്‌ഡേറ്റ് ചെയ്തു.");
    } else {
      setTeams((prev) => [
        ...prev,
        {
          id: `team-${Date.now()}`,
          bgGradient: "from-emerald-500 to-teal-600",
          ...teamForm,
        },
      ]);
      showFestToast("പുതിയ ടീം ചേർത്തു.");
    }
    setIsTeamModalOpen(false);
  };

  const handleDeleteTeam = (teamId: string) => {
    const members = students.filter((s) => s.teamId === teamId).length;
    requestConfirm({
      title: "ടീം നീക്കം ചെയ്യണോ?",
      description:
        members > 0
          ? `ഈ ടീമിൽ ${members} വിദ്യാർത്ഥികൾ ഉണ്ട്. നീക്കം ചെയ്യാൻ ഉറപ്പാണോ?`
          : "ഈ ടീമിനെ പട്ടികയിൽ നിന്ന് ഒഴിവാക്കാം.",
      confirmLabel: "നീക്കം ചെയ്യുക",
      tone: "rose",
      onConfirm: () => {
        setTeams((prev) => prev.filter((t) => t.id !== teamId));
        showFestToast("ടീം നീക്കം ചെയ്തു.", "amber");
      },
    });
  };

  const handleOpenCatModal = (cat?: FestCategory) => {
    if (cat) {
      setEditingCat(cat);
      setCatForm({
        name: cat.name,
        gender: cat.gender,
        classesInput: cat.classes.join(", "),
        chestStart: cat.chestRange.start,
        chestEnd: cat.chestRange.end,
      });
    } else {
      setEditingCat(null);
      const nextStart = 1000 + categories.length * 100;
      setCatForm({
        name: "",
        gender: "Male",
        classesInput: "1, 2",
        chestStart: nextStart,
        chestEnd: nextStart + 89,
      });
    }
    setIsCatModalOpen(true);
  };

  const handleSaveCat = (e: React.FormEvent) => {
    e.preventDefault();
    if (!catForm.name.trim()) return;
    const parsedClasses = catForm.classesInput
      .split(",")
      .map((c) => parseInt(c.trim(), 10))
      .filter((c) => !isNaN(c));
    const catData = {
      name: catForm.name.trim(),
      gender: catForm.gender,
      classes: parsedClasses.length > 0 ? parsedClasses : [1],
      chestRange: {
        start: Number(catForm.chestStart) || 1000,
        end: Number(catForm.chestEnd) || 1089,
      },
    };
    if (editingCat) {
      updateCategory({ ...catData, id: editingCat.id });
      showFestToast("കാറ്റഗറി അപ്‌ഡേറ്റ് ചെയ്തു.");
    } else {
      addCategory(catData);
      showFestToast("പുതിയ കാറ്റഗറി ചേർത്തു.");
    }
    setIsCatModalOpen(false);
  };

  const handleDeleteCat = (catId: string) => {
    const stuCount = students.filter((s) => s.categoryId === catId).length;
    const progCount = programs.filter((p) => p.categoryId === catId).length;
    requestConfirm({
      title: "കാറ്റഗറി ഒഴിവാക്കണോ?",
      description:
        stuCount > 0 || progCount > 0
          ? `ഈ കാറ്റഗറിയിൽ ${stuCount} വിദ്യാർത്ഥികളും ${progCount} പ്രോഗ്രാമുകളും ഉണ്ട്.`
          : "ഈ കാറ്റഗറി നീക്കം ചെയ്യണോ?",
      confirmLabel: "ഒഴിവാക്കുക",
      tone: "rose",
      onConfirm: () => {
        deleteCategory(catId);
        showFestToast("കാറ്റഗറി നീക്കം ചെയ്തു.", "amber");
      },
    });
  };

  return (
    <div className="space-y-5 pb-14">
      {/* Header & Switch */}
      <div
        className={`p-5 rounded-3xl border flex flex-col md:flex-row md:items-center justify-between gap-4 ${cardBg}`}
      >
        <div>
          <h2 className="text-lg font-extrabold">
            ടീമുകളും കാറ്റഗറികളും (Teams & Categories)
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            സെൻട്രൽ ഹബ്ബിലെ ടീമുകളും മീലാദ് വിഭാഗങ്ങളും ഇവിടെ നേരിട്ട് സിങ്ക് ചെയ്യാം.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center bg-slate-100 dark:bg-slate-800 p-1 rounded-xl text-xs">
            <button
              type="button"
              onClick={() => setSection("teams")}
              className={`px-3.5 py-1.5 rounded-lg font-bold transition cursor-pointer ${
                section === "teams"
                  ? "bg-emerald-600 text-white"
                  : "text-slate-600 dark:text-slate-300"
              }`}
            >
              ടീമുകൾ ({teams.length})
            </button>
            <button
              type="button"
              onClick={() => setSection("categories")}
              className={`px-3.5 py-1.5 rounded-lg font-bold transition cursor-pointer ${
                section === "categories"
                  ? "bg-emerald-600 text-white"
                  : "text-slate-600 dark:text-slate-300"
              }`}
            >
              കാറ്റഗറികൾ ({categories.length})
            </button>
          </div>

          {onOpenHubSettings && (
            <button
              type="button"
              onClick={() => onOpenHubSettings(section === "categories" ? "meelad" : "teams")}
              className="min-h-[38px] px-3.5 py-2 rounded-xl border border-sky-300 dark:border-sky-700 bg-sky-50 dark:bg-sky-950/40 text-sky-900 dark:text-sky-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Shield className="w-3.5 h-3.5 shrink-0" />
              <span>
                {section === "categories"
                  ? "ഹബ് കാറ്റഗറി റൂൾസ് (05)"
                  : "ഹബ് ടീം സ്റ്റുഡിയോ (04)"}
              </span>
            </button>
          )}

          {hubStudentsCount > 0 && (
            <button
              type="button"
              onClick={() => syncFromCentralHub(false)}
              className="min-h-[38px] px-3.5 py-2 rounded-xl border border-emerald-300 dark:border-emerald-700 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>ഹബ്ബ് സിങ്ക്</span>
            </button>
          )}

          <button
            type="button"
            onClick={() =>
              section === "teams" ? handleOpenTeamModal() : handleOpenCatModal()
            }
            className="min-h-[38px] px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>{section === "teams" ? "പുതിയ ടീം" : "പുതിയ കാറ്റഗറി"}</span>
          </button>
        </div>
      </div>

      {/* SECTION 1: TEAMS */}
      {section === "teams" && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {teams.map((team) => {
            const members = students.filter((s) => s.teamId === team.id);
            const boysCount = members.filter((s) => s.gender === "Male").length;
            const girlsCount = members.filter(
              (s) => s.gender === "Female"
            ).length;
            const filledSlots = programs.reduce(
              (acc, p) =>
                acc + p.participants.filter((pt) => pt.teamId === team.id).length,
              0
            );
            const totalSlots = programs.reduce(
              (acc, p) => acc + p.maxParticipantsPerTeam,
              0
            );
            const progressPct =
              totalSlots > 0 ? Math.round((filledSlots / totalSlots) * 100) : 0;

            return (
              <div
                key={team.id}
                className={`rounded-3xl border p-5 flex flex-col justify-between space-y-4 ${cardBg}`}
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className="w-4 h-4 rounded-full shrink-0"
                        style={{ backgroundColor: team.color }}
                      />
                      <h3 className="font-extrabold text-base truncate">
                        {team.name}
                      </h3>
                    </div>
                    <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 tabular-nums shrink-0">
                      {team.code} · {progressPct}%
                    </span>
                  </div>

                  {team.description && (
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {team.description}
                    </p>
                  )}

                  <div className="space-y-1">
                    <div className="w-full h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{
                          width: `${Math.min(100, progressPct)}%`,
                          backgroundColor: team.color,
                        }}
                      />
                    </div>
                    <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                      <span>എൻട്രികൾ: {filledSlots}</span>
                      <span>ആകെ സ്ലോട്ടുകൾ: {totalSlots}</span>
                    </div>
                  </div>

                  <div className="p-2.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 flex items-center justify-between text-xs">
                    <span className="font-bold flex items-center gap-1.5">
                      <Users className="w-3.5 h-3.5 text-emerald-600" />
                      <span>{members.length} അംഗങ്ങൾ</span>
                    </span>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                      ആൺ {boysCount} · പെൺ {girlsCount}
                    </span>
                  </div>

                  {team.leaderName && (
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                      <User className="w-3.5 h-3.5" />
                      <span>
                        ക്യാപ്റ്റൻ: <strong>{team.leaderName}</strong>
                        {team.leaderPhone ? ` (${team.leaderPhone})` : ""}
                      </span>
                    </div>
                  )}
                </div>

                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => handleOpenTeamModal(team)}
                    className="px-3 py-1.5 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 hover:text-emerald-700 flex items-center gap-1 cursor-pointer"
                  >
                    <Edit2 className="w-3.5 h-3.5" />
                    <span>തിരുത്തുക</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteTeam(team.id)}
                    className="px-3 py-1.5 rounded-xl text-xs font-bold text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 flex items-center gap-1 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>നീക്കുക</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* SECTION 2: CATEGORIES */}
      {section === "categories" && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {categories.map((cat) => {
            const linkedStudents = students.filter(
              (s) => s.categoryId === cat.id
            );
            const linkedPrograms = programs.filter(
              (p) => p.categoryId === cat.id
            );
            return (
              <div
                key={cat.id}
                className={`rounded-3xl border p-5 flex flex-col justify-between space-y-4 ${cardBg}`}
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${
                        cat.gender === "Male"
                          ? "bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/50 dark:text-sky-300 dark:border-sky-800"
                          : cat.gender === "Female"
                          ? "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800"
                          : "bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-950/50 dark:text-purple-300 dark:border-purple-800"
                      }`}
                    >
                      {cat.gender === "Male"
                        ? "ആൺകുട്ടികൾ"
                        : cat.gender === "Female"
                        ? "പെൺകുട്ടികൾ"
                        : "കോമൺ / ജനറൽ"}
                    </span>
                    <span className="text-[11px] font-mono font-bold px-2 py-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 tabular-nums">
                      #{cat.chestRange.start} - #{cat.chestRange.end}
                    </span>
                  </div>

                  <h3 className="font-extrabold text-base">{cat.name}</h3>

                  <div className="flex flex-wrap gap-1">
                    {cat.classes.map((cNum) => (
                      <span
                        key={cNum}
                        className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-[11px] font-bold"
                      >
                        ക്ലാസ് {cNum}
                      </span>
                    ))}
                  </div>

                  <div className="p-2.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 flex items-center justify-between text-xs tabular-nums">
                    <span>കുട്ടികൾ: <strong>{linkedStudents.length}</strong></span>
                    <span>പ്രോഗ്രാമുകൾ: <strong>{linkedPrograms.length}</strong></span>
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => handleOpenCatModal(cat)}
                    className="px-3 py-1.5 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 hover:text-emerald-700 flex items-center gap-1 cursor-pointer"
                  >
                    <Edit2 className="w-3.5 h-3.5" />
                    <span>തിരുത്തുക</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteCat(cat.id)}
                    className="px-3 py-1.5 rounded-xl text-xs font-bold text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 flex items-center gap-1 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>നീക്കുക</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* TEAM MODAL */}
      {isTeamModalOpen && (
        <div
          className="fixed inset-0 z-[120] bg-slate-950/65 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setIsTeamModalOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className={`rounded-3xl border max-w-md w-full p-6 shadow-2xl space-y-4 ${cardBg}`}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 flex items-center justify-center">
                  <Shield className="w-5 h-5" />
                </div>
                <h3 className="font-extrabold text-base">
                  {editingTeam ? "ടീം തിരുത്തുക" : "പുതിയ ടീം ചേർക്കുക"}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsTeamModalOpen(false)}
                className="p-1.5 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveTeam} className="space-y-3.5 text-xs">
              <div>
                <label className="block font-bold mb-1">ടീമിന്റെ പേര് *</label>
                <input
                  type="text"
                  required
                  value={teamForm.name}
                  onChange={(e) =>
                    setTeamForm({ ...teamForm, name: e.target.value })
                  }
                  placeholder="ഉദാ: ബദർ ഹൗസ്"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent font-bold"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold mb-1">കോഡ്</label>
                  <input
                    type="text"
                    value={teamForm.code}
                    onChange={(e) =>
                      setTeamForm({ ...teamForm, code: e.target.value })
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent font-bold"
                  />
                </div>
                <div>
                  <label className="block font-bold mb-1">നിറം (Color)</label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={teamForm.color}
                      onChange={(e) =>
                        setTeamForm({ ...teamForm, color: e.target.value })
                      }
                      className="w-10 h-10 rounded-xl border border-slate-300 cursor-pointer"
                    />
                    <input
                      type="text"
                      value={teamForm.color}
                      onChange={(e) =>
                        setTeamForm({ ...teamForm, color: e.target.value })
                      }
                      className="flex-1 px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent font-mono font-bold"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label className="block font-bold mb-1">വിവരണം / സ്ലോഗൻ</label>
                <input
                  type="text"
                  value={teamForm.description}
                  onChange={(e) =>
                    setTeamForm({ ...teamForm, description: e.target.value })
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold mb-1">ക്യാപ്റ്റൻ പേര്</label>
                  <input
                    type="text"
                    value={teamForm.leaderName}
                    onChange={(e) =>
                      setTeamForm({ ...teamForm, leaderName: e.target.value })
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent"
                  />
                </div>
                <div>
                  <label className="block font-bold mb-1">ഫോൺ നമ്പർ</label>
                  <input
                    type="text"
                    value={teamForm.leaderPhone}
                    onChange={(e) =>
                      setTeamForm({ ...teamForm, leaderPhone: e.target.value })
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent"
                  />
                </div>
              </div>

              <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsTeamModalOpen(false)}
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

      {/* CATEGORY MODAL */}
      {isCatModalOpen && (
        <div
          className="fixed inset-0 z-[120] bg-slate-950/65 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setIsCatModalOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className={`rounded-3xl border max-w-md w-full p-6 shadow-2xl space-y-4 ${cardBg}`}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 flex items-center justify-center">
                  <Layers className="w-5 h-5" />
                </div>
                <h3 className="font-extrabold text-base">
                  {editingCat ? "കാറ്റഗറി തിരുത്തുക" : "പുതിയ കാറ്റഗറി"}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsCatModalOpen(false)}
                className="p-1.5 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveCat} className="space-y-3.5 text-xs">
              <div>
                <label className="block font-bold mb-1">കാറ്റഗറി പേര് *</label>
                <input
                  type="text"
                  required
                  value={catForm.name}
                  onChange={(e) =>
                    setCatForm({ ...catForm, name: e.target.value })
                  }
                  placeholder="ഉദാ: ജൂനിയർ (Junior Boys)"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent font-bold"
                />
              </div>

              <div>
                <label className="block font-bold mb-1">വിഭാഗം (Gender)</label>
                <select
                  value={catForm.gender}
                  onChange={(e) =>
                    setCatForm({
                      ...catForm,
                      gender: e.target.value as "Male" | "Female" | "Mix",
                    })
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-bold"
                >
                  <option value="Male">ആൺകുട്ടികൾ മാത്രം (Boys)</option>
                  <option value="Female">പെൺകുട്ടികൾ മാത്രം (Girls)</option>
                  <option value="Mix">പൊതുവിഭാഗം (Mix / General)</option>
                </select>
              </div>

              <div>
                <label className="block font-bold mb-1">
                  ക്ലാസുകൾ (കോമ ഇട്ട് നൽകുക) *
                </label>
                <input
                  type="text"
                  required
                  value={catForm.classesInput}
                  onChange={(e) =>
                    setCatForm({ ...catForm, classesInput: e.target.value })
                  }
                  placeholder="ഉദാ: 3, 4, 5"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent font-mono font-bold"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold mb-1">ചെസ്റ്റ് തുടക്കം</label>
                  <input
                    type="number"
                    required
                    value={catForm.chestStart}
                    onChange={(e) =>
                      setCatForm({
                        ...catForm,
                        chestStart: Number(e.target.value),
                      })
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent font-mono font-bold"
                  />
                </div>
                <div>
                  <label className="block font-bold mb-1">ചെസ്റ്റ് അവസാനം</label>
                  <input
                    type="number"
                    required
                    value={catForm.chestEnd}
                    onChange={(e) =>
                      setCatForm({
                        ...catForm,
                        chestEnd: Number(e.target.value),
                      })
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent font-mono font-bold"
                  />
                </div>
              </div>

              <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsCatModalOpen(false)}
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
    </div>
  );
};
