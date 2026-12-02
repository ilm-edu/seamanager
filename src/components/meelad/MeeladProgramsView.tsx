import React, { useMemo, useState } from "react";
import {
  BookOpen,
  Search,
  Plus,
  Edit2,
  Trash2,
  Users,
  X,
  AlertCircle,
  CheckCircle2,
  QrCode,
} from "lucide-react";
import { useFest } from "../../context/MeeladFestContext";
import {
  FestProgram,
  ProgramLocation,
  ProgramParticipant,
  ProgramStatus,
  ProgramType,
} from "../../types/meeladFest";

export const MeeladProgramsView: React.FC = () => {
  const {
    programs,
    categories,
    students,
    teams,
    stages,
    addProgram,
    updateProgram,
    deleteProgram,
    updateProgramParticipants,
    genderFilter,
    requestConfirm,
    showFestToast,
    isDark,
  } = useFest();

  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("All");
  const [selectedLocation, setSelectedLocation] = useState<string>("All");
  const [selectedStatus, setSelectedStatus] = useState<string>("All");

  // Add/Edit Program Modal
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [editingProgram, setEditingProgram] = useState<FestProgram | null>(
    null
  );
  const [progForm, setProgForm] = useState({
    name: "",
    malayalamName: "",
    categoryId: categories[0]?.id || "",
    isGeneralOpen: false,
    gender: "Male" as "Male" | "Female" | "Mix",
    location: "Stage" as ProgramLocation,
    type: "Individual" as ProgramType,
    maxParticipantsPerTeam: 2,
    durationMinutes: 20,
    stageId: stages[0]?.id || "",
    hasPrelimRound: false,
  });

  // Assign Contestants Modal
  const [assignModalProgram, setAssignModalProgram] =
    useState<FestProgram | null>(null);
  const [selectedStudentIds, setSelectedStudentIds] = useState<string[]>([]);
  const [participantCodeLetters, setParticipantCodeLetters] = useState<
    Record<string, string>
  >({});
  const [teamLimitError, setTeamLimitError] = useState<string | null>(null);

  const cardBg = isDark
    ? "bg-slate-900 border-slate-800"
    : "bg-white border-slate-200";

  const filteredPrograms = useMemo(() => {
    return programs.filter((prog) => {
      const q = searchQuery.toLowerCase();
      const matchSearch =
        !q ||
        prog.name.toLowerCase().includes(q) ||
        prog.code.toLowerCase().includes(q) ||
        (prog.malayalamName && prog.malayalamName.includes(searchQuery));
      if (!matchSearch) return false;
      if (
        selectedCategory !== "All" &&
        prog.categoryId !== selectedCategory &&
        !prog.isGeneralOpen
      )
        return false;
      if (
        genderFilter !== "All" &&
        prog.gender !== genderFilter &&
        prog.gender !== "Mix"
      )
        return false;
      if (selectedLocation !== "All" && prog.location !== selectedLocation)
        return false;
      if (selectedStatus !== "All" && prog.status !== selectedStatus)
        return false;
      return true;
    });
  }, [
    programs,
    searchQuery,
    selectedCategory,
    genderFilter,
    selectedLocation,
    selectedStatus,
  ]);

  const handleOpenAddModal = (program?: FestProgram) => {
    if (program) {
      setEditingProgram(program);
      setProgForm({
        name: program.name,
        malayalamName: program.malayalamName || "",
        categoryId: program.categoryId,
        isGeneralOpen: Boolean(program.isGeneralOpen),
        gender: program.gender,
        location: program.location,
        type: program.type,
        maxParticipantsPerTeam: program.maxParticipantsPerTeam,
        durationMinutes: program.durationMinutes,
        stageId: program.stageId || stages[0]?.id || "",
        hasPrelimRound: Boolean(program.hasPrelimRound),
      });
    } else {
      setEditingProgram(null);
      setProgForm({
        name: "",
        malayalamName: "",
        categoryId: categories[0]?.id || "",
        isGeneralOpen: false,
        gender: genderFilter === "Female" ? "Female" : "Male",
        location: "Stage",
        type: "Individual",
        maxParticipantsPerTeam: 2,
        durationMinutes: 20,
        stageId: stages[0]?.id || "",
        hasPrelimRound: false,
      });
    }
    setIsAddModalOpen(true);
  };

  const handleSaveProgram = (e: React.FormEvent) => {
    e.preventDefault();
    if (!progForm.name.trim()) return;
    if (editingProgram) {
      updateProgram({
        ...editingProgram,
        ...progForm,
        maxParticipantsPerTeam: Number(progForm.maxParticipantsPerTeam) || 2,
        durationMinutes: Number(progForm.durationMinutes) || 20,
      });
      showFestToast("പ്രോഗ്രാം അപ്‌ഡേറ്റ് ചെയ്തു.");
    } else {
      addProgram({
        ...progForm,
        status: "Pending",
        maxParticipantsPerTeam: Number(progForm.maxParticipantsPerTeam) || 2,
        durationMinutes: Number(progForm.durationMinutes) || 20,
        judgesAssigned: [],
        participants: [],
      });
      showFestToast("പുതിയ പ്രോഗ്രാം ചേർത്തു.");
    }
    setIsAddModalOpen(false);
  };

  const handleDeleteProgram = (prog: FestProgram) => {
    requestConfirm({
      title: `${prog.name} നീക്കം ചെയ്യണോ?`,
      description: `കോഡ് ${prog.code} പ്രോഗ്രാമും അതിലെ മാർക്കുകളും നീക്കം ചെയ്യപ്പെടും.`,
      confirmLabel: "നീക്കം ചെയ്യുക",
      tone: "rose",
      onConfirm: () => {
        deleteProgram(prog.id);
        showFestToast("പ്രോഗ്രാം നീക്കം ചെയ്തു.", "amber");
      },
    });
  };

  const handleOpenAssignModal = (prog: FestProgram) => {
    setAssignModalProgram(prog);
    setSelectedStudentIds(prog.participants.map((pt) => pt.studentId));
    const letters: Record<string, string> = {};
    prog.participants.forEach((pt) => {
      if (pt.codeLetter) letters[pt.studentId] = pt.codeLetter;
    });
    setParticipantCodeLetters(letters);
    setTeamLimitError(null);
  };

  const eligibleStudentsForProgram = useMemo(() => {
    if (!assignModalProgram) return [];
    return students
      .filter((s) => {
        const matchGender =
          assignModalProgram.gender === "Mix" ||
          s.gender === assignModalProgram.gender;
        const matchCat =
          Boolean(assignModalProgram.isGeneralOpen) ||
          s.categoryId === assignModalProgram.categoryId;
        return matchGender && matchCat;
      })
      .sort((a, b) => a.chestNo - b.chestNo);
  }, [assignModalProgram, students]);

  const handleSaveProgramParticipants = () => {
    if (!assignModalProgram) return;
    const teamCounts: Record<string, number> = {};
    selectedStudentIds.forEach((sId) => {
      const stu = students.find((s) => s.id === sId);
      if (stu?.teamId) {
        teamCounts[stu.teamId] = (teamCounts[stu.teamId] || 0) + 1;
      }
    });

    for (const [teamId, count] of Object.entries(teamCounts)) {
      if (count > assignModalProgram.maxParticipantsPerTeam) {
        const tName = teams.find((t) => t.id === teamId)?.name || "Team";
        setTeamLimitError(
          `${tName}-ൽ നിന്ന് ${count} കുട്ടികളെ തിരഞ്ഞെടുത്തു (പരമാവധി പരിധി: ${assignModalProgram.maxParticipantsPerTeam}).`
        );
        return;
      }
    }

    const existingMap = new Map<string, ProgramParticipant>(
      assignModalProgram.participants.map((pt) => [pt.studentId, pt])
    );
    const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
    const newParticipants = selectedStudentIds.map((studentId, idx) => {
      const stu = students.find((s) => s.id === studentId)!;
      const existing = existingMap.get(studentId);
      return {
        studentId,
        chestNo: stu.chestNo,
        teamId: stu.teamId,
        codeLetter:
          participantCodeLetters[studentId] ||
          existing?.codeLetter ||
          alphabet[idx % alphabet.length],
        marks: existing?.marks,
        grade: existing?.grade,
        rank: existing?.rank,
        judgesScores: existing?.judgesScores,
        isPrelimQualified: existing?.isPrelimQualified,
        prelimScore: existing?.prelimScore,
        checkedInAt: existing?.checkedInAt,
        checkedInBy: existing?.checkedInBy,
      };
    });

    updateProgramParticipants(assignModalProgram.id, newParticipants);
    showFestToast(
      `${assignModalProgram.name}: ${newParticipants.length} മത്സരാർത്ഥികളെ സേവ് ചെയ്തു.`
    );
    setAssignModalProgram(null);
  };

  const getStatusBadge = (status: ProgramStatus) => {
    switch (status) {
      case "Published":
        return (
          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
            പബ്ലിഷ് ചെയ്തു
          </span>
        );
      case "Evaluated":
        return (
          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
            മൂല്യനിർണ്ണയം പൂർണം
          </span>
        );
      case "In Progress":
        return (
          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-sky-100 text-sky-800 dark:bg-sky-950/60 dark:text-sky-300">
            വേദിയിൽ ലൈവ്
          </span>
        );
      default:
        return (
          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
            Pending
          </span>
        );
    }
  };

  return (
    <div className="space-y-5 pb-14">
      {/* Header & Filters */}
      <div className={`p-5 rounded-3xl border space-y-4 ${cardBg}`}>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-extrabold flex items-center gap-2">
              <BookOpen className="w-5 h-5 text-emerald-600" />
              <span>പ്രോഗ്രാമുകൾ & മത്സര ഇനങ്ങൾ ({filteredPrograms.length})</span>
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              സ്റ്റേജ്, ഓഫ്-സ്റ്റേജ്, സ്പോർട്സ് ഇനങ്ങൾ, ടീം പരിധി, പ്രിലിംസ് എന്നിവ കൈകാര്യം ചെയ്യുക.
            </p>
          </div>
          <button
            type="button"
            onClick={() => handleOpenAddModal()}
            className="min-h-[40px] px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer self-start sm:self-auto"
          >
            <Plus className="w-4 h-4" />
            <span>പുതിയ പ്രോഗ്രാം</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 text-xs">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="പ്രോഗ്രാം പേര് അല്ലെങ്കിൽ കോഡ്..."
              className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent font-medium"
            />
          </div>
          <select
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            className="px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-bold"
          >
            <option value="All">എല്ലാ കാറ്റഗറികളും</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <select
            value={selectedLocation}
            onChange={(e) => setSelectedLocation(e.target.value)}
            className="px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-bold"
          >
            <option value="All">സ്റ്റേജ് & ഓഫ്-സ്റ്റേജ് (എല്ലാം)</option>
            <option value="Stage">സ്റ്റേജ് (On Stage)</option>
            <option value="Off Stage">ഓഫ്-സ്റ്റേജ് (Off Stage)</option>
            <option value="Sports">സ്പോർട്സ് (Sports)</option>
          </select>
          <select
            value={selectedStatus}
            onChange={(e) => setSelectedStatus(e.target.value)}
            className="px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-bold"
          >
            <option value="All">എല്ലാ സ്റ്റാറ്റസും</option>
            <option value="Pending">Pending</option>
            <option value="In Progress">Live / In Progress</option>
            <option value="Evaluated">Evaluated (പബ്ലിഷ് ചെയ്യാൻ തയ്യാർ)</option>
            <option value="Published">Published</option>
          </select>
        </div>
      </div>

      {/* Programs Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filteredPrograms.map((prog) => {
          const cat = categories.find((c) => c.id === prog.categoryId);
          const reportedCount = prog.participants.filter(
            (pt) => pt.checkedInAt
          ).length;

          return (
            <div
              key={prog.id}
              className={`rounded-3xl border p-5 flex flex-col justify-between space-y-4 ${cardBg}`}
            >
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs font-extrabold px-2.5 py-0.5 rounded-lg bg-slate-100 dark:bg-slate-800">
                    {prog.code}
                  </span>
                  {getStatusBadge(prog.status)}
                </div>

                <div>
                  <h3 className="font-extrabold text-sm leading-snug">
                    {prog.name}
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    {prog.isGeneralOpen
                      ? "ജനറൽ / ഓപ്പൺ (എല്ലാവർക്കും)"
                      : cat?.name || ""}{" "}
                    · {prog.location} · {prog.type}
                  </p>
                </div>

                <div className="flex flex-wrap gap-1.5 text-[10px] font-bold">
                  <span className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800">
                    {prog.gender === "Male"
                      ? "ആൺകുട്ടികൾ"
                      : prog.gender === "Female"
                      ? "പെൺകുട്ടികൾ"
                      : "കോമൺ"}
                  </span>
                  <span className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 tabular-nums">
                    Max {prog.maxParticipantsPerTeam}/Team
                  </span>
                  {prog.hasPrelimRound && (
                    <span className="px-2 py-0.5 rounded-md bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300">
                      പ്രിലിംസ്
                    </span>
                  )}
                  {reportedCount > 0 && (
                    <span className="px-2 py-0.5 rounded-md bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 inline-flex items-center gap-1 tabular-nums">
                      <QrCode className="w-3 h-3" />
                      {reportedCount}/{prog.participants.length} Reported
                    </span>
                  )}
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => handleOpenAssignModal(prog)}
                  className="px-3 py-1.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 text-xs font-bold flex items-center gap-1.5 cursor-pointer tabular-nums"
                >
                  <Users className="w-3.5 h-3.5" />
                  <span>മത്സരാർത്ഥികൾ ({prog.participants.length})</span>
                </button>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => handleOpenAddModal(prog)}
                    className="p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 cursor-pointer"
                  >
                    <Edit2 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteProgram(prog)}
                    className="p-2 rounded-xl hover:bg-rose-50 dark:hover:bg-rose-950/40 text-rose-600 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* ADD / EDIT PROGRAM MODAL */}
      {isAddModalOpen && (
        <div
          className="fixed inset-0 z-[120] bg-slate-950/65 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setIsAddModalOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className={`rounded-3xl border max-w-lg w-full p-6 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto ${cardBg}`}
          >
            <div className="flex items-center justify-between">
              <h3 className="font-extrabold text-base">
                {editingProgram ? "പ്രോഗ്രാം തിരുത്തുക" : "പുതിയ പ്രോഗ്രാം"}
              </h3>
              <button
                type="button"
                onClick={() => setIsAddModalOpen(false)}
                className="p-1.5 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveProgram} className="space-y-3.5 text-xs">
              <div>
                <label className="block font-bold mb-1">പ്രോഗ്രാമിന്റെ പേര് *</label>
                <input
                  type="text"
                  required
                  value={progForm.name}
                  onChange={(e) =>
                    setProgForm({ ...progForm, name: e.target.value })
                  }
                  placeholder="ഉദാ: ഖുർആൻ പാരായണം (Qira'ath)"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent font-bold"
                />
              </div>

              <label className="p-3 rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 flex items-start gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={progForm.isGeneralOpen}
                  onChange={(e) =>
                    setProgForm({
                      ...progForm,
                      isGeneralOpen: e.target.checked,
                    })
                  }
                  className="mt-0.5 w-4 h-4 accent-emerald-600"
                />
                <span>
                  <strong className="block font-bold">
                    ജനറൽ / ഓപ്പൺ ഇവന്റ് (എല്ലാവർക്കും)
                  </strong>
                  <span className="text-slate-600 dark:text-slate-400">
                    പ്രായ/ക്ലാസ് വിഭാഗം നോക്കാതെ എല്ലാവർക്കും പങ്കെടുക്കാവുന്ന മത്സരം.
                  </span>
                </span>
              </label>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold mb-1">കാറ്റഗറി</label>
                  <select
                    value={progForm.categoryId}
                    disabled={progForm.isGeneralOpen}
                    onChange={(e) =>
                      setProgForm({ ...progForm, categoryId: e.target.value })
                    }
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-bold disabled:opacity-50"
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-bold mb-1">വിഭാഗം</label>
                  <select
                    value={progForm.gender}
                    onChange={(e) =>
                      setProgForm({
                        ...progForm,
                        gender: e.target.value as "Male" | "Female" | "Mix",
                      })
                    }
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-bold"
                  >
                    <option value="Male">ആൺകുട്ടികൾ</option>
                    <option value="Female">പെൺകുട്ടികൾ</option>
                    <option value="Mix">കോമൺ / Mix</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold mb-1">വേദി തരം</label>
                  <select
                    value={progForm.location}
                    onChange={(e) =>
                      setProgForm({
                        ...progForm,
                        location: e.target.value as ProgramLocation,
                      })
                    }
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-bold"
                  >
                    <option value="Stage">സ്റ്റേജ് (Stage)</option>
                    <option value="Off Stage">ഓഫ്-സ്റ്റേജ് (Off Stage)</option>
                    <option value="Sports">സ്പോർട്സ് (Sports)</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold mb-1">മത്സര രീതി</label>
                  <select
                    value={progForm.type}
                    onChange={(e) =>
                      setProgForm({
                        ...progForm,
                        type: e.target.value as ProgramType,
                      })
                    }
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-bold"
                  >
                    <option value="Individual">വ്യക്തിഗതം (Individual)</option>
                    <option value="Group">ഗ്രൂപ്പ് (Group)</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold mb-1">
                    ഒരു ടീമിൽ പരമാവധി
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={20}
                    value={progForm.maxParticipantsPerTeam}
                    onChange={(e) =>
                      setProgForm({
                        ...progForm,
                        maxParticipantsPerTeam: Number(e.target.value),
                      })
                    }
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent font-bold"
                  />
                </div>
                <div>
                  <label className="block font-bold mb-1">സമയം (മിനിറ്റ്)</label>
                  <input
                    type="number"
                    min={5}
                    max={180}
                    value={progForm.durationMinutes}
                    onChange={(e) =>
                      setProgForm({
                        ...progForm,
                        durationMinutes: Number(e.target.value),
                      })
                    }
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent font-bold"
                  />
                </div>
              </div>

              <label className="p-3 rounded-2xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 flex items-start gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={progForm.hasPrelimRound}
                  onChange={(e) =>
                    setProgForm({
                      ...progForm,
                      hasPrelimRound: e.target.checked,
                    })
                  }
                  className="mt-0.5 w-4 h-4 accent-amber-600"
                />
                <span>
                  <strong className="block font-bold">
                    പ്രിലിമിനറി റൗണ്ട് (Prelim Screening)
                  </strong>
                  <span className="text-slate-600 dark:text-slate-400">
                    കൂടുതൽ കുട്ടികളുള്ള ഇനങ്ങളിൽ ഫൈനലിസ്റ്റുകളെ തിരഞ്ഞെടുക്കാൻ.
                  </span>
                </span>
              </label>

              <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(false)}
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

      {/* PROGRAM PARTICIPANTS ASSIGNMENT MODAL */}
      {assignModalProgram && (
        <div
          className="fixed inset-0 z-[120] bg-slate-950/65 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setAssignModalProgram(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className={`rounded-3xl border max-w-xl w-full p-6 shadow-2xl space-y-4 max-h-[88vh] flex flex-col ${cardBg}`}
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-extrabold text-base">
                  {assignModalProgram.code} · {assignModalProgram.name}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  യോഗ്യരായ കുട്ടികൾ: {eligibleStudentsForProgram.length} · ടീം പരിധി:{" "}
                  {assignModalProgram.maxParticipantsPerTeam}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAssignModalProgram(null)}
                className="p-1.5 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {teamLimitError && (
              <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs font-bold flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{teamLimitError}</span>
              </div>
            )}

            <div className="flex-1 overflow-y-auto space-y-2 pr-1">
              {eligibleStudentsForProgram.map((stu) => {
                const isSelected = selectedStudentIds.includes(stu.id);
                const team = teams.find((t) => t.id === stu.teamId);
                return (
                  <div
                    key={stu.id}
                    className={`p-3 rounded-2xl border flex items-center justify-between gap-2 ${
                      isSelected
                        ? "border-emerald-500 bg-emerald-50/70 dark:bg-emerald-950/40"
                        : "border-slate-200 dark:border-slate-800"
                    }`}
                  >
                    <label className="flex items-center gap-3 flex-1 min-w-0 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => {
                          setTeamLimitError(null);
                          setSelectedStudentIds((prev) =>
                            isSelected
                              ? prev.filter((id) => id !== stu.id)
                              : [...prev, stu.id]
                          );
                        }}
                        className="w-4 h-4 accent-emerald-600"
                      />
                      <span className="font-mono font-bold text-xs px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 tabular-nums">
                        #{stu.chestNo}
                      </span>
                      <div className="min-w-0">
                        <div className="font-bold text-xs truncate">
                          {stu.name}
                        </div>
                        <div
                          className="text-[11px] font-bold"
                          style={{ color: team?.color }}
                        >
                          {team?.name} · ക്ലാസ് {stu.classNumber}
                        </div>
                      </div>
                    </label>

                    {isSelected && (
                      <input
                        type="text"
                        maxLength={3}
                        placeholder="Code"
                        value={participantCodeLetters[stu.id] || ""}
                        onChange={(e) =>
                          setParticipantCodeLetters({
                            ...participantCodeLetters,
                            [stu.id]: e.target.value.toUpperCase(),
                          })
                        }
                        className="w-14 px-2 py-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-center font-mono font-bold text-xs"
                        title="Secret Code Letter"
                      />
                    )}
                  </div>
                );
              })}
            </div>

            <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <span className="text-xs font-bold text-slate-500 flex items-center gap-1 tabular-nums">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                തിരഞ്ഞെടുത്തത്: {selectedStudentIds.length}
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setAssignModalProgram(null)}
                  className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-bold cursor-pointer"
                >
                  റദ്ദാക്കുക
                </button>
                <button
                  type="button"
                  onClick={handleSaveProgramParticipants}
                  className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer"
                >
                  സേവ് ചെയ്യുക
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
