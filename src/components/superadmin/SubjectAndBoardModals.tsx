import React from "react";
import { Edit, Plus, Save, X } from "lucide-react";
import TermBlueprintEditor from "../TermBlueprintEditor";
import { EXAM_TERMS, SubjectItem } from "../../data/subjectDirectory";
import {
  ExamTermType,
  OfficialBoardTimetable,
  SubjectCategoryItem,
  SubjectTermBlueprint,
  TermBlueprintKey,
} from "../../types";

export interface DirNewSubjectFormState {
  nameMl: string;
  nameEn: string;
  category: string;
  termBlueprints: Partial<Record<TermBlueprintKey, SubjectTermBlueprint>>;
}

interface AddSubjectModalProps {
  isOpen: boolean;
  dirSelectedClass: string;
  form: DirNewSubjectFormState;
  subjectCategories: SubjectCategoryItem[];
  onChangeForm: (next: DirNewSubjectFormState) => void;
  onClose: () => void;
  onSave: (classKey: string) => void;
}

export const AddSubjectModal: React.FC<AddSubjectModalProps> = ({
  isOpen,
  dirSelectedClass,
  form,
  subjectCategories,
  onChangeForm,
  onClose,
  onSave,
}) => {
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-end sm:items-center justify-center z-50 sm:p-4 animate-in fade-in"
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-subject-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white border border-purple-200 rounded-t-3xl sm:rounded-3xl max-w-4xl w-full shadow-2xl max-h-[92vh] flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200 shrink-0">
          <h4
            id="add-subject-modal-title"
            className="font-extrabold text-sm sm:text-base text-purple-800 flex items-center gap-2"
          >
            <Plus className="w-4 h-4 text-purple-700" />
            <span>{dirSelectedClass} സിലബസിലേക്ക് പുതിയ വിഷയം ചേർക്കുക</span>
          </h4>
          <button
            type="button"
            onClick={onClose}
            aria-label="മോഡൽ അടയ്ക്കുക"
            className="min-w-[44px] min-h-[44px] flex items-center justify-center text-slate-500 hover:text-slate-900 rounded-lg cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-4 text-xs flex-1">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div>
              <label htmlFor="add-subject-name-ml" className="block text-slate-600 font-bold mb-1">
                വിഷയത്തിന്റെ പേര് (മലയാളം - Required):
              </label>
              <input
                id="add-subject-name-ml"
                type="text"
                required
                placeholder="ഉദാ: ദുറൂസുൽ ഇഹ്സാൻ / ഫിഖ്ഹ്"
                value={form.nameMl}
                onChange={(e) => onChangeForm({ ...form, nameMl: e.target.value })}
                className="w-full min-h-[42px] bg-slate-50 border border-slate-200 px-3 py-2 rounded-xl text-slate-900 font-bold outline-none focus:ring-2 focus:ring-purple-500"
              />
            </div>
            <div>
              <label htmlFor="add-subject-name-en" className="block text-slate-600 font-bold mb-1">
                ഇംഗ്ലീഷ് നാമം (English Name):
              </label>
              <input
                id="add-subject-name-en"
                type="text"
                placeholder="e.g. Duroos-ul-Ihsan / Fiqh"
                value={form.nameEn}
                onChange={(e) => onChangeForm({ ...form, nameEn: e.target.value })}
                className="w-full min-h-[42px] bg-slate-50 border border-slate-200 px-3 py-2 rounded-xl text-slate-900 outline-none focus:ring-2 focus:ring-purple-500"
              />
            </div>
            <div>
              <label htmlFor="add-subject-category" className="block text-slate-600 font-bold mb-1">
                വിഭാഗം (Subject Category):
              </label>
              <select
                id="add-subject-category"
                value={form.category}
                onChange={(e) => onChangeForm({ ...form, category: e.target.value })}
                className="w-full min-h-[42px] bg-slate-50 border border-slate-200 px-3 py-2 rounded-xl text-slate-900 font-bold outline-none focus:ring-2 focus:ring-purple-500"
              >
                {subjectCategories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.nameMl} ({cat.nameEn})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <TermBlueprintEditor
            subjectNameMl={form.nameMl}
            termBlueprints={form.termBlueprints}
            onChange={(nextBp) => onChangeForm({ ...form, termBlueprints: nextBp })}
          />
        </div>

        <div className="flex justify-end gap-2 px-5 py-3 border-t border-slate-200 bg-slate-50 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] px-4 py-2 bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 rounded-xl font-bold text-xs transition cursor-pointer"
          >
            റദ്ദാക്കുക
          </button>
          <button
            type="button"
            onClick={() => onSave(dirSelectedClass)}
            className="min-h-[44px] px-5 py-2 bg-purple-600 hover:bg-purple-500 text-white rounded-xl font-bold text-xs transition shadow-md flex items-center gap-1.5 cursor-pointer"
          >
            <Save className="w-4 h-4" />
            <span>സിലബസിൽ ചേർക്കുക ({dirSelectedClass})</span>
          </button>
        </div>
      </div>
    </div>
  );
};

interface EditSubjectModalProps {
  editingSubject: { classKey: string; subject: SubjectItem } | null;
  subjectCategories: SubjectCategoryItem[];
  onChangeEditingSubject: (next: { classKey: string; subject: SubjectItem } | null) => void;
  onSave: (classKey: string, subject: SubjectItem) => void;
  onCopyTermToClassSubjects: (
    classKey: string,
    termKey: TermBlueprintKey,
    blueprint: SubjectTermBlueprint
  ) => void;
}

export const EditSubjectModal: React.FC<EditSubjectModalProps> = ({
  editingSubject,
  subjectCategories,
  onChangeEditingSubject,
  onSave,
  onCopyTermToClassSubjects,
}) => {
  if (!editingSubject) return null;

  return (
    <div
      className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-end sm:items-center justify-center z-50 sm:p-4 animate-in fade-in"
      role="dialog"
      aria-modal="true"
      aria-labelledby="edit-subject-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onChangeEditingSubject(null);
      }}
    >
      <div className="bg-white border border-purple-200 rounded-t-3xl sm:rounded-3xl max-w-4xl w-full shadow-2xl max-h-[92vh] flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200 shrink-0">
          <div className="flex items-center gap-2">
            <span className="p-2 bg-purple-50 text-purple-700 rounded-xl border border-purple-200">
              <Edit className="w-4 h-4" />
            </span>
            <div>
              <h4
                id="edit-subject-modal-title"
                className="font-extrabold text-sm sm:text-base text-slate-900"
              >
                വിഷയവും ടേം-വൈസ് മാർക്കും എഡിറ്റ് ചെയ്യുക
              </h4>
              <p className="text-xs text-purple-700 font-semibold">
                {editingSubject.classKey} സിലബസ് വിഷയം
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onChangeEditingSubject(null)}
            aria-label="മോഡൽ അടയ്ക്കുക"
            className="min-w-[44px] min-h-[44px] flex items-center justify-center text-slate-500 hover:text-slate-900 rounded-lg transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-4 text-xs flex-1">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div>
              <label htmlFor="edit-subject-name-ml" className="block text-slate-600 font-bold mb-1">
                വിഷയത്തിന്റെ പേര് (മലയാളം) <span className="text-red-700">*</span>:
              </label>
              <input
                id="edit-subject-name-ml"
                type="text"
                value={editingSubject.subject.nameMl}
                onChange={(e) =>
                  onChangeEditingSubject({
                    ...editingSubject,
                    subject: { ...editingSubject.subject, nameMl: e.target.value },
                  })
                }
                className="w-full min-h-[42px] bg-slate-50 border border-slate-200 px-3 py-2 rounded-xl text-slate-900 font-bold outline-none focus:ring-2 focus:ring-purple-500"
                placeholder="ഉദാ: ഫിഖ്ഹ് (Fiqh)"
              />
            </div>

            <div>
              <label htmlFor="edit-subject-name-en" className="block text-slate-600 font-bold mb-1">
                ഇംഗ്ലീഷ് നാമം (English Name):
              </label>
              <input
                id="edit-subject-name-en"
                type="text"
                value={editingSubject.subject.nameEn}
                onChange={(e) =>
                  onChangeEditingSubject({
                    ...editingSubject,
                    subject: { ...editingSubject.subject, nameEn: e.target.value },
                  })
                }
                className="w-full min-h-[42px] bg-slate-50 border border-slate-200 px-3 py-2 rounded-xl text-slate-800 outline-none focus:ring-2 focus:ring-purple-500"
                placeholder="Fiqh / Islamic Jurisprudence"
              />
            </div>

            <div>
              <label htmlFor="edit-subject-category" className="block text-slate-600 font-bold mb-1">
                വിഭാഗം (Subject Category):
              </label>
              <select
                id="edit-subject-category"
                value={editingSubject.subject.category}
                onChange={(e) =>
                  onChangeEditingSubject({
                    ...editingSubject,
                    subject: { ...editingSubject.subject, category: e.target.value },
                  })
                }
                className="w-full min-h-[42px] bg-slate-50 border border-slate-200 px-3 py-2 rounded-xl text-slate-900 font-bold outline-none focus:ring-2 focus:ring-purple-500"
              >
                {subjectCategories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.nameMl} ({cat.nameEn})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <TermBlueprintEditor
            subjectNameMl={editingSubject.subject.nameMl}
            termBlueprints={editingSubject.subject.termBlueprints || {}}
            legacyMarkSplit={editingSubject.subject.markSplit}
            onChange={(nextBp) =>
              onChangeEditingSubject({
                ...editingSubject,
                subject: { ...editingSubject.subject, termBlueprints: nextBp },
              })
            }
            onCopyTermToClassSubjects={(termKey, bp) =>
              onCopyTermToClassSubjects(editingSubject.classKey, termKey, bp)
            }
          />
        </div>

        <div className="flex justify-end gap-2 px-5 py-3 border-t border-slate-200 bg-slate-50 shrink-0">
          <button
            type="button"
            onClick={() => onChangeEditingSubject(null)}
            className="min-h-[44px] px-4 py-2 bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 rounded-xl font-bold text-xs transition cursor-pointer"
          >
            റദ്ദാക്കുക (Cancel)
          </button>
          <button
            type="button"
            onClick={() => onSave(editingSubject.classKey, editingSubject.subject)}
            className="min-h-[44px] px-5 py-2 bg-purple-600 hover:bg-purple-500 text-white rounded-xl font-extrabold text-xs transition shadow-lg flex items-center gap-1.5 cursor-pointer"
          >
            <Save className="w-4 h-4" />
            <span>മാറ്റങ്ങൾ സേവ് ചെയ്യുക (Save Changes)</span>
          </button>
        </div>
      </div>
    </div>
  );
};

interface EditBoardDetailsModalProps {
  editingBoardDetails: OfficialBoardTimetable | null;
  onChangeEditingBoardDetails: (next: OfficialBoardTimetable | null) => void;
  onSave: () => void;
}

export const EditBoardDetailsModal: React.FC<EditBoardDetailsModalProps> = ({
  editingBoardDetails,
  onChangeEditingBoardDetails,
  onSave,
}) => {
  if (!editingBoardDetails) return null;

  return (
    <div
      className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center z-50 p-4 animate-in fade-in"
      role="dialog"
      aria-modal="true"
      aria-labelledby="edit-board-details-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onChangeEditingBoardDetails(null);
      }}
    >
      <div className="bg-white border border-amber-200 rounded-3xl p-6 max-w-xl w-full shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between border-b border-slate-200 pb-3">
          <div className="flex items-center gap-2">
            <span className="p-2 bg-amber-50 text-amber-700 rounded-xl border border-amber-200">
              <Edit className="w-4 h-4" />
            </span>
            <div>
              <h4
                id="edit-board-details-modal-title"
                className="font-extrabold text-base text-slate-900"
              >
                ബോർഡ് വിവരങ്ങൾ എഡിറ്റ് ചെയ്യുക (Edit Board Details)
              </h4>
              <p className="text-xs text-amber-700 font-semibold">
                {editingBoardDetails.boardName}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onChangeEditingBoardDetails(null)}
            aria-label="മോഡൽ അടയ്ക്കുക"
            className="min-w-[44px] min-h-[44px] flex items-center justify-center text-slate-500 hover:text-slate-900 rounded-lg transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="space-y-3.5 text-xs">
          <div>
            <label htmlFor="edit-board-name-en" className="block text-slate-600 font-bold mb-1">
              ബോർഡ് നാമം (Board Name - English) <span className="text-red-700">*</span>:
            </label>
            <input
              id="edit-board-name-en"
              type="text"
              value={editingBoardDetails.boardName}
              onChange={(e) =>
                onChangeEditingBoardDetails({
                  ...editingBoardDetails,
                  boardName: e.target.value,
                })
              }
              className="w-full min-h-[42px] bg-slate-50 border border-slate-200 p-2.5 rounded-xl text-slate-900 font-bold outline-none focus:ring-2 focus:ring-amber-500"
            />
          </div>

          <div>
            <label htmlFor="edit-board-name-ml" className="block text-slate-600 font-bold mb-1">
              ബോർഡ് നാമം മലയാളത്തിൽ (Malayalam Title):
            </label>
            <input
              id="edit-board-name-ml"
              type="text"
              value={editingBoardDetails.boardNameMl || ""}
              onChange={(e) =>
                onChangeEditingBoardDetails({
                  ...editingBoardDetails,
                  boardNameMl: e.target.value,
                })
              }
              className="w-full min-h-[42px] bg-slate-50 border border-slate-200 p-2.5 rounded-xl text-slate-900 font-bold outline-none focus:ring-2 focus:ring-amber-500"
              placeholder="ഉദാ: സമസ്ത കേരള ഇസ്‌ലാം മത വിദ്യാഭ്യാസ ബോർഡ്"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="edit-board-academic-year" className="block text-slate-600 font-bold mb-1">
                അധ്യയന വർഷം (Academic Year):
              </label>
              <input
                id="edit-board-academic-year"
                type="text"
                value={editingBoardDetails.academicYear}
                onChange={(e) =>
                  onChangeEditingBoardDetails({
                    ...editingBoardDetails,
                    academicYear: e.target.value,
                  })
                }
                className="w-full min-h-[42px] bg-slate-50 border border-slate-200 p-2.5 rounded-xl text-slate-900 font-mono outline-none focus:ring-2 focus:ring-amber-500"
                placeholder="2025-2026"
              />
            </div>

            <div>
              <label htmlFor="edit-board-term" className="block text-slate-600 font-bold mb-1">
                പരീക്ഷാ ടേം (Exam Term):
              </label>
              <select
                id="edit-board-term"
                value={editingBoardDetails.term || "quarterly"}
                onChange={(e) => {
                  const termVal = e.target.value as ExamTermType;
                  const termObj = EXAM_TERMS.find((t) => t.id === termVal);
                  onChangeEditingBoardDetails({
                    ...editingBoardDetails,
                    term: termVal,
                    termMl: termObj ? termObj.shortMl : "പാദവാർഷികം",
                  });
                }}
                className="w-full min-h-[42px] bg-slate-50 border border-slate-200 p-2.5 rounded-xl text-slate-900 outline-none focus:ring-2 focus:ring-amber-500"
              >
                {EXAM_TERMS.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.labelMl}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="edit-board-category" className="block text-slate-600 font-bold mb-1">
              വിഭാഗം (Board Category):
            </label>
            <select
              id="edit-board-category"
              value={editingBoardDetails.category || "general"}
              onChange={(e) => {
                const catVal = e.target.value as "general" | "school";
                onChangeEditingBoardDetails({
                  ...editingBoardDetails,
                  category: catVal,
                  categoryMl: catVal === "school" ? "സ്കൂൾ മദ്റസ" : "ജനറൽ മദ്റസ",
                });
              }}
              className="w-full min-h-[42px] bg-slate-50 border border-slate-200 p-2.5 rounded-xl text-slate-900 outline-none focus:ring-2 focus:ring-amber-500"
            >
              <option value="general">ജനറൽ മദ്റസ (General Madrasa)</option>
              <option value="school">സ്കൂൾ മദ്റസ (School Madrasa)</option>
            </select>
          </div>

          <div>
            <label htmlFor="edit-board-description" className="block text-slate-600 font-bold mb-1">
              വിവരണം (Description):
            </label>
            <textarea
              id="edit-board-description"
              rows={2}
              value={editingBoardDetails.description || ""}
              onChange={(e) =>
                onChangeEditingBoardDetails({
                  ...editingBoardDetails,
                  description: e.target.value,
                })
              }
              className="w-full bg-slate-50 border border-slate-200 p-2.5 rounded-xl text-slate-800 outline-none focus:ring-2 focus:ring-amber-500"
              placeholder="ടൈംടേബിൾ സംബന്ധിച്ച പൊതുവിവരങ്ങൾ..."
            />
          </div>

          <div className="pt-2">
            <label className="flex items-center gap-2 cursor-pointer bg-slate-50 p-3 rounded-xl border border-slate-200 hover:border-slate-300">
              <input
                type="checkbox"
                checked={!!editingBoardDetails.isVerified}
                onChange={(e) =>
                  onChangeEditingBoardDetails({
                    ...editingBoardDetails,
                    isVerified: e.target.checked,
                    source: e.target.checked ? "superadmin_verified" : "crowdsourced",
                  })
                }
                className="w-4 h-4 accent-emerald-500 rounded"
              />
              <div>
                <span className="text-slate-900 font-bold block">
                  ഔദ്യോഗികമായി വെരിഫൈ ചെയ്തതായി അടയാളപ്പെടുത്തുക (Mark as SuperAdmin Verified)
                </span>
                <span className="text-slate-500 text-3xs">
                  യൂസർമാർക്ക് "Verified Super Admin Data" എന്ന ബാഡ്ജ് കാണിക്കും
                </span>
              </div>
            </label>
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
          <button
            type="button"
            onClick={() => onChangeEditingBoardDetails(null)}
            className="min-h-[44px] px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-600 rounded-xl font-bold text-xs transition cursor-pointer"
          >
            റദ്ദാക്കുക (Cancel)
          </button>
          <button
            type="button"
            onClick={onSave}
            className="min-h-[44px] px-5 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold rounded-xl text-xs transition shadow-lg flex items-center gap-1.5 cursor-pointer"
          >
            <Save className="w-4 h-4" />
            <span>ബോർഡ് വിവരങ്ങൾ സേവ് ചെയ്യുക (Save Details)</span>
          </button>
        </div>
      </div>
    </div>
  );
};
