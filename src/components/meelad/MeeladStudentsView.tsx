import React, { useMemo, useState } from "react";
import {
  Users,
  Search,
  Plus,
  Edit2,
  Trash2,
  RefreshCw,
  BookOpen,
  X,
  QrCode,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";
import { useFest } from "../../context/MeeladFestContext";
import { FestStudent } from "../../types/meeladFest";
import { MeeladQrVisual } from "./MeeladQrVisual";
import { buildCandidateQrUrl } from "../../utils/meeladHubBridge";

export const MeeladStudentsView: React.FC = () => {
  const {
    students,
    teams,
    categories,
    programs,
    addStudent,
    updateStudent,
    deleteStudent,
    assignProgramsToStudent,
    syncFromCentralHub,
    hubStudentsCount,
    institutionUid,
    genderFilter,
    requestConfirm,
    showFestToast,
    isDark,
  } = useFest();

  const [searchQuery, setSearchQuery] = useState("");
  const [selectedTeam, setSelectedTeam] = useState("All");
  const [selectedCategory, setSelectedCategory] = useState("All");

  // Add/Edit Student Modal
  const [isStudentModalOpen, setIsStudentModalOpen] = useState(false);
  const [editingStudent, setEditingStudent] = useState<FestStudent | null>(null);
  const [studentForm, setStudentForm] = useState({
    name: "",
    gender: "Male" as "Male" | "Female",
    categoryId: categories[0]?.id || "",
    classNumber: 1,
    teamId: teams[0]?.id || "",
    phone: "",
    parentName: "",
    customChestNo: "",
  });

  // Program Assignment Modal
  const [assignStudent, setAssignStudent] = useState<FestStudent | null>(null);
  const [selectedProgIds, setSelectedProgIds] = useState<string[]>([]);
  const [limitError, setLimitError] = useState<string>("");

  // Smart QR Card Preview Modal
  const [qrPreviewStudent, setQrPreviewStudent] = useState<FestStudent | null>(
    null
  );

  const cardBg = isDark
    ? "bg-slate-900 border-slate-800"
    : "bg-white border-slate-200";

  const filteredStudents = useMemo(() => {
    return students
      .filter((s) => {
        if (genderFilter !== "All" && s.gender !== genderFilter) return false;
        if (selectedTeam !== "All" && s.teamId !== selectedTeam) return false;
        if (selectedCategory !== "All" && s.categoryId !== selectedCategory)
          return false;
        if (searchQuery.trim()) {
          const q = searchQuery.toLowerCase();
          return (
            s.name.toLowerCase().includes(q) ||
            String(s.chestNo).includes(q) ||
            (s.parentName && s.parentName.toLowerCase().includes(q))
          );
        }
        return true;
      })
      .sort((a, b) => a.chestNo - b.chestNo);
  }, [students, genderFilter, selectedTeam, selectedCategory, searchQuery]);

  const handleOpenAddModal = (stu?: FestStudent) => {
    if (stu) {
      setEditingStudent(stu);
      setStudentForm({
        name: stu.name,
        gender: stu.gender,
        categoryId: stu.categoryId,
        classNumber: stu.classNumber,
        teamId: stu.teamId,
        phone: stu.phone || "",
        parentName: stu.parentName || "",
        customChestNo: String(stu.chestNo),
      });
    } else {
      setEditingStudent(null);
      setStudentForm({
        name: "",
        gender: "Male",
        categoryId: categories[0]?.id || "",
        classNumber: 1,
        teamId: teams[0]?.id || "",
        phone: "",
        parentName: "",
        customChestNo: "",
      });
    }
    setIsStudentModalOpen(true);
  };

  const handleSaveStudent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!studentForm.name.trim()) return;
    if (editingStudent) {
      updateStudent({
        ...editingStudent,
        name: studentForm.name.trim(),
        gender: studentForm.gender,
        categoryId: studentForm.categoryId,
        classNumber: Number(studentForm.classNumber) || 1,
        teamId: studentForm.teamId,
        phone: studentForm.phone,
        parentName: studentForm.parentName,
        chestNo: studentForm.customChestNo
          ? Number(studentForm.customChestNo)
          : editingStudent.chestNo,
      });
      showFestToast("വിദ്യാർത്ഥി വിവരങ്ങൾ അപ്‌ഡേറ്റ് ചെയ്തു.");
    } else {
      addStudent({
        name: studentForm.name.trim(),
        gender: studentForm.gender,
        categoryId: studentForm.categoryId,
        classNumber: Number(studentForm.classNumber) || 1,
        teamId: studentForm.teamId,
        phone: studentForm.phone,
        parentName: studentForm.parentName,
        assignedProgramIds: [],
        customChestNo: studentForm.customChestNo
          ? Number(studentForm.customChestNo)
          : undefined,
      });
      showFestToast("പുതിയ മത്സരാർത്ഥിയെ ചേർത്തു.");
    }
    setIsStudentModalOpen(false);
  };

  const handleDeleteStudent = (stu: FestStudent) => {
    requestConfirm({
      title: `${stu.name}-നെ നീക്കം ചെയ്യണോ?`,
      description: `ചെസ്റ്റ് #${stu.chestNo} മത്സരാർത്ഥിയെയും പ്രോഗ്രാം രജിസ്ട്രേഷനുകളും നീക്കം ചെയ്യും.`,
      confirmLabel: "നീക്കം ചെയ്യുക",
      tone: "rose",
      onConfirm: () => {
        deleteStudent(stu.id);
        showFestToast("മത്സരാർത്ഥിയെ നീക്കം ചെയ്തു.", "amber");
      },
    });
  };

  const handleOpenAssignModal = (stu: FestStudent) => {
    setAssignStudent(stu);
    const currentlyIn = programs
      .filter((p) => p.participants.some((pt) => pt.studentId === stu.id))
      .map((p) => p.id);
    setSelectedProgIds(
      Array.from(new Set([...(stu.assignedProgramIds || []), ...currentlyIn]))
    );
    setLimitError("");
  };

  const eligibleProgramsForStudent = useMemo(() => {
    if (!assignStudent) return [];
    return programs.filter((p) => {
      const genderOk = p.gender === "Mix" || p.gender === assignStudent.gender;
      const catOk =
        Boolean(p.isGeneralOpen) || p.categoryId === assignStudent.categoryId;
      return genderOk && catOk;
    });
  }, [assignStudent, programs]);

  const handleSavePrograms = () => {
    if (!assignStudent) return;
    const res = assignProgramsToStudent(assignStudent.id, selectedProgIds);
    if (!res.success) {
      setLimitError(res.message || "പരിധി കവിഞ്ഞു.");
      return;
    }
    showFestToast(`${assignStudent.name}-ന്റെ പ്രോഗ്രാമുകൾ സേവ് ചെയ്തു!`);
    setAssignStudent(null);
  };

  return (
    <div className="space-y-5 pb-14">
      {/* Header & Controls */}
      <div className={`p-5 rounded-3xl border space-y-4 ${cardBg}`}>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-extrabold flex items-center gap-2">
              <Users className="w-5 h-5 text-emerald-600" />
              <span>മത്സരാർത്ഥി ഡയറക്ടറി ({filteredStudents.length})</span>
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              ചെസ്റ്റ് നമ്പറുകൾ, പ്രോഗ്രാം രജിസ്ട്രേഷൻ, സ്മാർട്ട് QR ഐഡി കാർഡുകൾ.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {hubStudentsCount > 0 && (
              <button
                type="button"
                onClick={() => syncFromCentralHub(false)}
                className="min-h-[40px] px-3.5 py-2 rounded-xl border border-emerald-300 dark:border-emerald-700 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>ഹബ്ബിൽ നിന്ന് സിങ്ക് ({hubStudentsCount})</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => handleOpenAddModal()}
              className="min-h-[40px] px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>പുതിയ കുട്ടി</span>
            </button>
          </div>
        </div>

        {/* Search & Filters */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="പേര് അല്ലെങ്കിൽ ചെസ്റ്റ് നമ്പർ തിരയുക..."
              className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent font-medium"
            />
          </div>
          <select
            value={selectedTeam}
            onChange={(e) => setSelectedTeam(e.target.value)}
            className="px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-bold"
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
            className="px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-bold"
          >
            <option value="All">എല്ലാ കാറ്റഗറികളും</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Students Table */}
      <div className={`rounded-3xl border overflow-hidden ${cardBg}`}>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 text-slate-500 dark:text-slate-400 font-bold">
                <th className="py-3 px-4">ചെസ്റ്റ് #</th>
                <th className="py-3 px-4">പേര് & വിഭാഗം</th>
                <th className="py-3 px-3">ടീം</th>
                <th className="py-3 px-3 text-center">ഇനങ്ങൾ</th>
                <th className="py-3 px-4 text-right">നടപടികൾ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filteredStudents.map((stu) => {
                const team = teams.find((t) => t.id === stu.teamId);
                const cat = categories.find((c) => c.id === stu.categoryId);
                const enrolledProgs = programs.filter((p) =>
                  p.participants.some((pt) => pt.studentId === stu.id)
                );
                return (
                  <tr
                    key={stu.id}
                    className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                  >
                    <td className="py-3 px-4">
                      <span className="font-mono font-extrabold text-sm text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/60 px-2.5 py-1 rounded-lg tabular-nums">
                        #{stu.chestNo}
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-extrabold text-sm">{stu.name}</div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        ക്ലാസ് {stu.classNumber} · {cat?.name || stu.categoryId} ·{" "}
                        {stu.gender === "Male" ? "ആൺ" : "പെൺ"}
                      </div>
                    </td>
                    <td className="py-3 px-3">
                      <span
                        className="font-bold inline-flex items-center gap-1.5"
                        style={{ color: team?.color }}
                      >
                        <span
                          className="w-2.5 h-2.5 rounded-full"
                          style={{ backgroundColor: team?.color }}
                        />
                        {team?.name || "-"}
                      </span>
                    </td>
                    <td className="py-3 px-3 text-center">
                      <button
                        type="button"
                        onClick={() => handleOpenAssignModal(stu)}
                        className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-emerald-100 dark:hover:bg-emerald-950/60 font-bold text-xs inline-flex items-center gap-1 cursor-pointer tabular-nums"
                      >
                        <BookOpen className="w-3.5 h-3.5 text-emerald-600" />
                        <span>{enrolledProgs.length} ഇനങ്ങൾ</span>
                      </button>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => setQrPreviewStudent(stu)}
                          title="QR ചെസ്റ്റ് കാർഡ്"
                          className="p-2 rounded-xl hover:bg-emerald-50 dark:hover:bg-emerald-950/40 text-emerald-600 cursor-pointer"
                        >
                          <QrCode className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleOpenAddModal(stu)}
                          title="തിരുത്തുക"
                          className="p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 cursor-pointer"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteStudent(stu)}
                          title="നീക്കുക"
                          className="p-2 rounded-xl hover:bg-rose-50 dark:hover:bg-rose-950/40 text-rose-600 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* ADD / EDIT STUDENT MODAL */}
      {isStudentModalOpen && (
        <div
          className="fixed inset-0 z-[120] bg-slate-950/65 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setIsStudentModalOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className={`rounded-3xl border max-w-md w-full p-6 shadow-2xl space-y-4 ${cardBg}`}
          >
            <div className="flex items-center justify-between">
              <h3 className="font-extrabold text-base">
                {editingStudent
                  ? "വിദ്യാർത്ഥി വിവരങ്ങൾ തിരുത്തുക"
                  : "പുതിയ മത്സരാർത്ഥി"}
              </h3>
              <button
                type="button"
                onClick={() => setIsStudentModalOpen(false)}
                className="p-1.5 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveStudent} className="space-y-3 text-xs">
              <div>
                <label className="block font-bold mb-1">പേര് *</label>
                <input
                  type="text"
                  required
                  value={studentForm.name}
                  onChange={(e) =>
                    setStudentForm({ ...studentForm, name: e.target.value })
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent font-bold"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold mb-1">വിഭാഗം (Gender)</label>
                  <select
                    value={studentForm.gender}
                    onChange={(e) =>
                      setStudentForm({
                        ...studentForm,
                        gender: e.target.value as "Male" | "Female",
                      })
                    }
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-bold"
                  >
                    <option value="Male">ആൺകുട്ടി</option>
                    <option value="Female">പെൺകുട്ടി</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold mb-1">ക്ലാസ്</label>
                  <input
                    type="number"
                    min={1}
                    max={12}
                    value={studentForm.classNumber}
                    onChange={(e) =>
                      setStudentForm({
                        ...studentForm,
                        classNumber: Number(e.target.value),
                      })
                    }
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent font-bold"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold mb-1">കാറ്റഗറി</label>
                  <select
                    value={studentForm.categoryId}
                    onChange={(e) =>
                      setStudentForm({
                        ...studentForm,
                        categoryId: e.target.value,
                      })
                    }
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-bold"
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-bold mb-1">ടീം</label>
                  <select
                    value={studentForm.teamId}
                    onChange={(e) =>
                      setStudentForm({ ...studentForm, teamId: e.target.value })
                    }
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-bold"
                  >
                    {teams.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold mb-1">
                    ചെസ്റ്റ് നമ്പർ (ഓട്ടോ/മാനുവൽ)
                  </label>
                  <input
                    type="number"
                    placeholder="Auto"
                    value={studentForm.customChestNo}
                    onChange={(e) =>
                      setStudentForm({
                        ...studentForm,
                        customChestNo: e.target.value,
                      })
                    }
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent font-mono font-bold"
                  />
                </div>
                <div>
                  <label className="block font-bold mb-1">ഫോൺ നമ്പർ</label>
                  <input
                    type="text"
                    value={studentForm.phone}
                    onChange={(e) =>
                      setStudentForm({ ...studentForm, phone: e.target.value })
                    }
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent"
                  />
                </div>
              </div>

              <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsStudentModalOpen(false)}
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

      {/* ASSIGN PROGRAMS MODAL */}
      {assignStudent && (
        <div
          className="fixed inset-0 z-[120] bg-slate-950/65 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setAssignStudent(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className={`rounded-3xl border max-w-lg w-full p-6 shadow-2xl space-y-4 max-h-[88vh] flex flex-col ${cardBg}`}
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-extrabold text-base">
                  പ്രോഗ്രാമുകൾ തിരഞ്ഞെടുക്കുക
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  #{assignStudent.chestNo} · {assignStudent.name}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAssignStudent(null)}
                className="p-1.5 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {limitError && (
              <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs font-bold flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{limitError}</span>
              </div>
            )}

            <div className="flex-1 overflow-y-auto space-y-2 pr-1">
              {eligibleProgramsForStudent.map((prog) => {
                const checked = selectedProgIds.includes(prog.id);
                return (
                  <label
                    key={prog.id}
                    className={`p-3 rounded-2xl border flex items-center justify-between gap-3 cursor-pointer transition ${
                      checked
                        ? "border-emerald-500 bg-emerald-50/70 dark:bg-emerald-950/40"
                        : "border-slate-200 dark:border-slate-800"
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => {
                          setLimitError("");
                          setSelectedProgIds((prev) =>
                            checked
                              ? prev.filter((id) => id !== prog.id)
                              : [...prev, prog.id]
                          );
                        }}
                        className="w-4 h-4 accent-emerald-600 rounded"
                      />
                      <div className="min-w-0">
                        <div className="font-bold text-xs truncate">
                          {prog.code} · {prog.name}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">
                          {prog.location} · {prog.type}
                          {prog.isGeneralOpen ? " · ജനറൽ" : ""}
                        </div>
                      </div>
                    </div>
                    {checked && (
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    )}
                  </label>
                );
              })}
            </div>

            <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-slate-500 tabular-nums">
                തിരഞ്ഞെടുത്തത്: {selectedProgIds.length} ഇനങ്ങൾ
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setAssignStudent(null)}
                  className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-bold cursor-pointer"
                >
                  റദ്ദാക്കുക
                </button>
                <button
                  type="button"
                  onClick={handleSavePrograms}
                  className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer"
                >
                  സേവ് ചെയ്യുക
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* SMART QR CHEST CARD PREVIEW MODAL */}
      {qrPreviewStudent && (
        <div
          className="fixed inset-0 z-[120] bg-slate-950/65 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setQrPreviewStudent(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className={`rounded-3xl border max-w-xs w-full p-6 shadow-2xl text-center space-y-4 ${cardBg}`}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-extrabold text-emerald-600">
                സ്മാർട്ട് ചെസ്റ്റ് QR കാർഡ്
              </span>
              <button
                type="button"
                onClick={() => setQrPreviewStudent(null)}
                className="p-1 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 rounded-2xl border-2 border-slate-900 dark:border-slate-700 bg-white text-slate-900 flex flex-col items-center space-y-2.5">
              <div className="text-[10px] font-black uppercase tracking-wider px-2.5 py-0.5 rounded bg-slate-900 text-white">
                CHEST #{qrPreviewStudent.chestNo}
              </div>
              <MeeladQrVisual
                value={buildCandidateQrUrl(
                  institutionUid,
                  qrPreviewStudent.chestNo
                )}
                size={140}
              />
              <div>
                <div className="font-extrabold text-sm">
                  {qrPreviewStudent.name}
                </div>
                <div className="text-[11px] text-slate-500">
                  {categories.find((c) => c.id === qrPreviewStudent.categoryId)
                    ?.name || ""}{" "}
                  ·{" "}
                  {teams.find((t) => t.id === qrPreviewStudent.teamId)?.name ||
                    ""}
                </div>
              </div>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              ഏത് മൊബൈൽ ക്യാമറയിലും ഈ QR സ്കാൻ ചെയ്താൽ കുട്ടിയുടെ പ്രോഗ്രാമുകളും റിസൾട്ടും കാണാം.
            </p>
          </div>
        </div>
      )}
    </div>
  );
};
