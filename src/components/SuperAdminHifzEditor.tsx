import React, { useState, useEffect } from "react";
import {
  BookOpen,
  Plus,
  Save,
  Trash2,
  Edit3,
  ArrowUp,
  ArrowDown,
  X,
  CheckCircle2,
  RefreshCw,
} from "lucide-react";
import { HifzItemType, HifzMonthlySegment, HifzSurahItem, HifzSyllabusData } from "../types";
import {
  buildAyahNumberSequence,
  buildAyahNumberSequenceFromBounds,
  EMPTY_HIFZ_SYLLABUS,
  fetchHifzSyllabus,
  formatAyahRangeInputValue,
  formatExpandedAyahString,
  getArabicClassTitle,
  parseAyahRangeInput,
  saveHifzSyllabus,
} from "../utils/hifzSyllabus";
import { SavingButtonContent } from "./SavingProgressLabel";

interface SuperAdminHifzEditorProps {
  onShowToast?: (msg: string, type?: "success" | "error") => void;
  onDirtyChange?: (dirty: boolean) => void;
  onRequestConfirm?: (title: string, message: string, onConfirm: () => void) => void;
}

const CLASSES_1_TO_12 = Array.from({ length: 12 }, (_, i) => `Class ${i + 1}`);

interface MonthlySegmentDraft {
  monthLabel: string;
  rangeText: string;
}

export default function SuperAdminHifzEditor({ onShowToast, onDirtyChange, onRequestConfirm }: SuperAdminHifzEditorProps) {
  const [syllabus, setSyllabus] = useState<HifzSyllabusData>(EMPTY_HIFZ_SYLLABUS);
  const [selectedClass, setSelectedClass] = useState<string>("Class 2");
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState<boolean>(false);
  const [feedback, setFeedback] = useState<{ text: string; type: "success" | "error" } | null>(null);

  useEffect(() => {
    onDirtyChange?.(hasUnsavedChanges);
  }, [hasUnsavedChanges, onDirtyChange]);

  const [isItemModalOpen, setIsItemModalOpen] = useState<boolean>(false);
  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [itemForm, setItemForm] = useState<{
    nameAr: string;
    nameMl: string;
    monthLabel: string;
    itemType: HifzItemType;
    rangeText: string;
    monthlySegments: MonthlySegmentDraft[];
    isRevision: boolean;
  }>({
    nameAr: "",
    nameMl: "",
    monthLabel: "",
    itemType: "ayah_range",
    rangeText: "1-7",
    monthlySegments: [],
    isRevision: false,
  });

  const loadSyllabus = async (forceRefresh = false) => {
    setIsLoading(true);
    try {
      const data = await fetchHifzSyllabus(forceRefresh);
      setSyllabus(data);
      setHasUnsavedChanges(false);
    } catch (err: any) {
      setFeedback({ text: err?.message || "ഹിഫ്‌സ് സിലബസ് ലോഡ് ചെയ്യാനായില്ല.", type: "error" });
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadSyllabus(true);
  }, []);

  const currentClassItems: HifzSurahItem[] = [...(syllabus.classes[selectedClass] || [])].sort(
    (a, b) => (Number(a.order) || 0) - (Number(b.order) || 0)
  );

  const handleSaveToCloud = async () => {
    setIsSaving(true);
    setFeedback(null);
    try {
      const res = await saveHifzSyllabus(syllabus);
      setSyllabus(res.syllabus);
      setHasUnsavedChanges(false);
      const msg = "ഹിഫ്‌സ് സിലബസ് ക്ലൗഡിലും സെർവറിലും വിജയകരമായി സേവ് ചെയ്തു!";
      setFeedback({ text: msg, type: "success" });
      onShowToast?.(msg, "success");
    } catch (err: any) {
      const msg = err?.message || "സേവ് ചെയ്യുന്നതിൽ പിശക് സംഭവിച്ചു.";
      setFeedback({ text: msg, type: "error" });
      onShowToast?.(msg, "error");
    } finally {
      setIsSaving(false);
    }
  };

  const openAddModal = () => {
    setEditingItemId(null);
    setItemForm({
      nameAr: "",
      nameMl: "",
      monthLabel: "",
      itemType: "ayah_range",
      rangeText: "1-5",
      monthlySegments: [],
      isRevision: false,
    });
    setIsItemModalOpen(true);
  };

  const openEditModal = (item: HifzSurahItem) => {
    setEditingItemId(item.id);
    setItemForm({
      nameAr: item.nameAr || "",
      nameMl: item.nameMl || "",
      monthLabel: item.monthLabel || "",
      itemType: item.itemType || "ayah_range",
      rangeText: formatAyahRangeInputValue(item.startAyah || 1, item.endAyah || 1),
      monthlySegments: Array.isArray(item.monthlyTargets)
        ? item.monthlyTargets.map((m) => ({
            monthLabel: m.monthLabel || "",
            rangeText: formatAyahRangeInputValue(m.startAyah, m.endAyah),
          }))
        : [],
      isRevision: Boolean(item.isRevision),
    });
    setIsItemModalOpen(true);
  };

  const parsedMainRange = parseAyahRangeInput(itemForm.rangeText) || { startAyah: 1, endAyah: 1 };

  const handleSaveItemForm = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanAr = itemForm.nameAr.trim();
    const cleanMl = itemForm.nameMl.trim();
    if (!cleanAr && !cleanMl) return;

    const { startAyah, endAyah } =
      itemForm.itemType === "ayah_range" ? parsedMainRange : { startAyah: 1, endAyah: 1 };

    const normalizedMonthlyTargets: HifzMonthlySegment[] =
      itemForm.itemType === "ayah_range"
        ? itemForm.monthlySegments
            .map((seg) => {
              const label = seg.monthLabel.trim();
              const parsedSeg = parseAyahRangeInput(seg.rangeText);
              if (!label || !parsedSeg) return null;
              return {
                monthLabel: label,
                startAyah: parsedSeg.startAyah,
                endAyah: parsedSeg.endAyah,
              };
            })
            .filter((x): x is HifzMonthlySegment => x !== null)
        : [];

    const existingList = [...currentClassItems];
    let nextList: HifzSurahItem[];

    if (editingItemId) {
      nextList = existingList.map((item) =>
        item.id === editingItemId
          ? {
              ...item,
              nameAr: cleanAr || cleanMl,
              nameMl: cleanMl,
              monthLabel: itemForm.monthLabel.trim(),
              itemType: itemForm.itemType,
              startAyah,
              endAyah,
              monthlyTargets: normalizedMonthlyTargets.length > 0 ? normalizedMonthlyTargets : undefined,
              isRevision: itemForm.isRevision,
            }
          : item
      );
    } else {
      const nextOrder = existingList.length + 1;
      const newItem: HifzSurahItem = {
        id: `hifz_${selectedClass.replace(/\s+/g, "_").toLowerCase()}_${Date.now()}`,
        nameAr: cleanAr || cleanMl,
        nameMl: cleanMl,
        monthLabel: itemForm.monthLabel.trim(),
        itemType: itemForm.itemType,
        startAyah,
        endAyah,
        monthlyTargets: normalizedMonthlyTargets.length > 0 ? normalizedMonthlyTargets : undefined,
        isRevision: itemForm.isRevision,
        order: nextOrder,
      };
      nextList = [...existingList, newItem];
    }

    setSyllabus((prev) => ({
      ...prev,
      classes: {
        ...prev.classes,
        [selectedClass]: nextList.map((it, idx) => ({ ...it, order: idx + 1 })),
      },
    }));
    setHasUnsavedChanges(true);
    setIsItemModalOpen(false);
  };

  const handleMoveItem = (index: number, direction: "up" | "down") => {
    const list = [...currentClassItems];
    const targetIdx = direction === "up" ? index - 1 : index + 1;
    if (targetIdx < 0 || targetIdx >= list.length) return;
    [list[index], list[targetIdx]] = [list[targetIdx], list[index]];
    const normalized = list.map((it, idx) => ({ ...it, order: idx + 1 }));
    setSyllabus((prev) => ({
      ...prev,
      classes: {
        ...prev.classes,
        [selectedClass]: normalized,
      },
    }));
    setHasUnsavedChanges(true);
  };

  useEffect(() => {
    if (!isItemModalOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setIsItemModalOpen(false);
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [isItemModalOpen]);

  const handleDeleteItem = (itemId: string) => {
    const target = currentClassItems.find((it) => it.id === itemId);
    const executeDelete = () => {
      const filtered = currentClassItems
        .filter((it) => it.id !== itemId)
        .map((it, idx) => ({ ...it, order: idx + 1 }));
      setSyllabus((prev) => ({
        ...prev,
        classes: {
          ...prev.classes,
          [selectedClass]: filtered,
        },
      }));
      setHasUnsavedChanges(true);
    };
    if (onRequestConfirm && target) {
      onRequestConfirm(
        "സൂറത്ത് നീക്കം ചെയ്യണോ?",
        `${selectedClass} സിലബസിൽ നിന്ന് "${target.nameMl || target.nameAr}" നീക്കം ചെയ്യണോ?`,
        executeDelete
      );
    } else {
      executeDelete();
    }
  };

  const previewAyahs =
    itemForm.itemType === "ayah_range"
      ? buildAyahNumberSequenceFromBounds(parsedMainRange.startAyah, parsedMainRange.endAyah)
      : [];

  return (
    <div className="space-y-5">
      {/* Header Control Bar */}
      <div className="bg-white border border-emerald-200 rounded-3xl p-5 sm:p-6 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1.5 min-w-0">
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
            <span className="font-bold text-emerald-700">എഡിറ്റബിൾ ഹിഫ്‌സ് സിലബസ്</span>
            <span aria-hidden="true">·</span>
            <span>ഹാർഡ്കോഡ് ഇല്ലാത്ത ക്ലൗഡ് ഡാറ്റാബേസ്</span>
            {syllabus.academicCode && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums text-slate-700 font-semibold">
                  {syllabus.academicCode}
                </span>
              </>
            )}
          </div>
          <h3 className="font-black text-lg sm:text-xl text-slate-900 flex items-center gap-2">
            <BookOpen className="w-5 h-5 text-emerald-700 shrink-0" />
            <span>ക്ലാസ് തിരിച്ചുള്ള ഹിഫ്‌സ് സിലബസ് മാനേജർ</span>
          </h3>
          <p className="text-xs text-slate-600 max-w-2xl leading-relaxed">
            ഇവിടെ ക്രമീകരിക്കുന്ന സൂറത്തുകളുടെ കൃത്യമായ അറബിക് പേരുകളും ആയത്ത് റേഞ്ചുകളുമാണ് ഉസ്താദുമാർക്കും സദർ ഉസ്താദിനും വാർഷിക പ്രിന്റൗട്ട് ഷീറ്റുകളിൽ ലഭിക്കുക. സിലബസ് മാറുമ്പോൾ ഇവിടെ എളുപ്പത്തിൽ തിരുത്തി സേവ് ചെയ്യാം.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => loadSyllabus(true)}
            disabled={isLoading}
            className="min-h-[44px] px-3.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-xl text-xs transition flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <RefreshCw className={`w-4 h-4 ${isLoading ? "animate-spin" : ""}`} />
            <span>റീലോഡ്</span>
          </button>

          <button
            type="button"
            onClick={openAddModal}
            className="min-h-[44px] px-4 bg-slate-900 hover:bg-slate-800 text-white font-bold rounded-xl text-xs transition flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>{selectedClass}-ലേക്ക് സൂറത്ത് ചേർക്കുക</span>
          </button>

          <button
            type="button"
            onClick={handleSaveToCloud}
            disabled={isSaving}
            className={`min-h-[44px] px-4 font-bold rounded-xl text-xs transition flex items-center gap-1.5 cursor-pointer whitespace-nowrap shadow-sm ${
              hasUnsavedChanges
                ? "bg-emerald-600 hover:bg-emerald-500 text-white ring-2 ring-emerald-300"
                : "bg-emerald-600 hover:bg-emerald-500 text-white"
            } disabled:opacity-80 ${isSaving ? "btn-saving-active" : ""}`}
          >
            <SavingButtonContent
              isSaving={isSaving}
              savingLabel="സേവ് ചെയ്യുന്നു..."
              idleLabel={hasUnsavedChanges ? "മാറ്റങ്ങൾ ക്ലൗഡിൽ സേവ് ചെയ്യുക *" : "ക്ലൗഡിൽ സേവ് ചെയ്യുക"}
              icon={<Save className="w-4 h-4 shrink-0" />}
            />
          </button>
        </div>
      </div>

      {feedback && (
        <div
          className={`p-3.5 rounded-2xl text-xs font-bold flex items-center justify-between gap-2 border ${
            feedback.type === "error"
              ? "bg-rose-50 border-rose-200 text-rose-800"
              : "bg-emerald-50 border-emerald-200 text-emerald-800"
          }`}
        >
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{feedback.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            aria-label="സന്ദേശം അടയ്ക്കുക"
            className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg hover:bg-black/5 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Global Header Settings for Printout */}
      <div className="bg-white border border-slate-200 rounded-3xl p-4 sm:p-5 shadow-xs grid grid-cols-1 md:grid-cols-2 gap-3.5">
        <div>
          <label htmlFor="hifz-syllabus-title" className="block text-xs font-bold text-slate-700 mb-1">
            പ്രിന്റ് ഷീറ്റ് തലക്കെട്ട് (Print Sheet Title):
          </label>
          <input
            id="hifz-syllabus-title"
            type="text"
            value={syllabus.syllabusTitle}
            onChange={(e) => {
              setSyllabus((prev) => ({ ...prev, syllabusTitle: e.target.value }));
              setHasUnsavedChanges(true);
            }}
            placeholder="Memorize quran"
            className="w-full min-h-[44px] bg-slate-50 border border-slate-200 px-3.5 py-2 rounded-xl text-sm font-bold text-slate-900 outline-none focus:border-emerald-500"
          />
        </div>
        <div>
          <label htmlFor="hifz-academic-code" className="block text-xs font-bold text-slate-700 mb-1">
            സിലബസ് കോഡ് / അധ്യയന വർഷം (Syllabus Code):
          </label>
          <input
            id="hifz-academic-code"
            type="text"
            value={syllabus.academicCode}
            onChange={(e) => {
              setSyllabus((prev) => ({ ...prev, academicCode: e.target.value }));
              setHasUnsavedChanges(true);
            }}
            placeholder="G-2026-27"
            className="w-full min-h-[44px] bg-slate-50 border border-slate-200 px-3.5 py-2 rounded-xl text-sm font-mono font-bold text-slate-900 outline-none focus:border-emerald-500"
          />
        </div>
      </div>

      {/* Class Selector */}
      <div className="bg-white border border-slate-200 rounded-3xl p-4 sm:p-5 shadow-xs space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-extrabold text-slate-700">
            ക്ലാസ് തിരഞ്ഞെടുക്കുക (Select Class)
          </span>
          <span className="text-xs font-semibold text-slate-500 tabular-nums">
            {selectedClass} ({getArabicClassTitle(selectedClass)}) · {currentClassItems.length} സൂറത്തുകൾ
          </span>
        </div>

        <div className="flex flex-wrap gap-2">
          {CLASSES_1_TO_12.map((clsKey) => {
            const count = (syllabus.classes[clsKey] || []).length;
            const isActive = selectedClass === clsKey;
            return (
              <button
                key={clsKey}
                type="button"
                onClick={() => setSelectedClass(clsKey)}
                className={`min-h-[40px] px-3.5 rounded-xl text-xs font-bold transition flex items-center gap-2 cursor-pointer whitespace-nowrap shrink-0 ${
                  isActive
                    ? "bg-emerald-600 text-white shadow-sm"
                    : "bg-slate-100 text-slate-600 hover:text-slate-900 hover:bg-slate-200 border border-slate-200"
                }`}
              >
                <span>{clsKey}</span>
                <span className={`font-mono tabular-nums text-[11px] ${isActive ? "text-emerald-100" : "text-slate-400"}`}>
                  {count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Surah List for Selected Class */}
      <div className="bg-white border border-slate-200 rounded-3xl p-4 sm:p-6 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
          <div>
            <h4 className="font-extrabold text-sm sm:text-base text-slate-900">
              {selectedClass} · {getArabicClassTitle(selectedClass)} ഹിഫ്‌സ് പട്ടിക
            </h4>
            <p className="text-xs text-slate-500 mt-0.5">
              ഇവിടെ കാണുന്ന ക്രമത്തിലാണ് വാർഷിക പ്രിന്റ് ഷീറ്റിലെ കോളങ്ങൾ വരിക.
            </p>
          </div>
          <button
            type="button"
            onClick={openAddModal}
            className="min-h-[40px] px-3.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>സൂറത്ത് ചേർക്കുക</span>
          </button>
        </div>

        {isLoading ? (
          <div className="py-10 text-center text-xs text-slate-500">
            ഹിഫ്‌സ് സിലബസ് ലോഡ് ചെയ്യുന്നു...
          </div>
        ) : currentClassItems.length === 0 ? (
          <div className="p-8 text-center bg-slate-50 border border-slate-200 rounded-2xl space-y-2.5">
            <BookOpen className="w-8 h-8 text-slate-400 mx-auto" />
            <p className="text-xs font-bold text-slate-700">
              {selectedClass}-ലേക്ക് നിലവിൽ ഹിഫ്‌സ് സിലബസ് ചേർത്തിട്ടില്ല.
            </p>
            <p className="text-[11px] text-slate-500 max-w-md mx-auto">
              സൂറത്തുകൾ ചേർക്കാത്ത ക്ലാസുകളിൽ ഉസ്താദ്/സദർ പോർട്ടലിൽ ഹിഫ്‌സ് പ്രിന്റൗട്ട് ഓപ്ഷൻ കാണിക്കില്ല. ഈ ക്ലാസിൽ ഹിഫ്‌സ് വേണമെങ്കിൽ താഴെയുള്ള ബട്ടൺ വഴി ചേർക്കാം.
            </p>
            <button
              type="button"
              onClick={openAddModal}
              className="min-h-[42px] px-4 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>ആദ്യ സൂറത്ത് ചേർക്കുക</span>
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {currentClassItems.map((item, idx) => {
              const ayahs = buildAyahNumberSequence(item);
              const monthlyCount = item.monthlyTargets?.length || 0;
              return (
                <div
                  key={item.id}
                  className="bg-slate-50 border border-slate-200 rounded-2xl p-4 flex flex-col justify-between gap-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-2 text-xs text-slate-500">
                        <span className="font-mono font-bold text-emerald-700 tabular-nums">
                          #{idx + 1}
                        </span>
                        {item.monthLabel && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="truncate">{item.monthLabel}</span>
                          </>
                        )}
                        {monthlyCount > 0 && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-emerald-700 font-semibold tabular-nums">
                              {monthlyCount} മാസ ടാർഗെറ്റ്
                            </span>
                          </>
                        )}
                      </div>
                      <h5 className="text-base font-extrabold text-slate-900 leading-snug" dir="auto">
                        {item.nameAr}
                      </h5>
                      {item.nameMl && (
                        <p className="text-xs font-medium text-slate-600 truncate">
                          {item.nameMl}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => handleMoveItem(idx, "up")}
                        title="മുകളിലേക്ക് നീക്കുക"
                        aria-label="മുകളിലേക്ക് നീക്കുക"
                        className="min-w-[40px] min-h-[40px] flex items-center justify-center bg-white border border-slate-200 hover:bg-slate-100 rounded-lg text-slate-600 disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowUp className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === currentClassItems.length - 1}
                        onClick={() => handleMoveItem(idx, "down")}
                        title="താഴേക്ക് നീക്കുക"
                        aria-label="താഴേക്ക് നീക്കുക"
                        className="min-w-[40px] min-h-[40px] flex items-center justify-center bg-white border border-slate-200 hover:bg-slate-100 rounded-lg text-slate-600 disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowDown className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => openEditModal(item)}
                        title="എഡിറ്റ് ചെയ്യുക"
                        aria-label="എഡിറ്റ് ചെയ്യുക"
                        className="min-w-[40px] min-h-[40px] flex items-center justify-center bg-white border border-slate-200 hover:border-emerald-300 hover:text-emerald-700 rounded-lg text-slate-600 cursor-pointer"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteItem(item.id)}
                        title="നീക്കം ചെയ്യുക"
                        aria-label="നീക്കം ചെയ്യുക"
                        className="min-w-[40px] min-h-[40px] flex items-center justify-center bg-rose-50 border border-rose-200 hover:bg-rose-100 rounded-lg text-rose-700 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  <div className="pt-2 border-t border-slate-200 space-y-1 text-xs">
                    {item.itemType === "ayah_range" ? (
                      <>
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono font-bold text-slate-800 tabular-nums">
                            ഇൻപുട്ട്: {formatAyahRangeInputValue(item.startAyah, item.endAyah)}
                          </span>
                          <span className="text-[11px] text-slate-500 tabular-nums">
                            ആകെ {ayahs.length} ആയത്ത്
                          </span>
                        </div>
                        <p className="text-[11px] font-mono text-slate-600 truncate tabular-nums">
                          {formatExpandedAyahString(ayahs.slice(0, 7))}
                          {ayahs.length > 7 ? " ..." : ""}
                        </p>
                      </>
                    ) : (
                      <span className="text-slate-600 font-semibold">
                        {item.isRevision ? "റിവിഷൻ / ചെക്ക് ബോക്സ്" : "ഒറ്റ ചെക്ക് ബോക്സ്"}
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Add / Edit Modal */}
      {isItemModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4 animate-in fade-in"
          onClick={() => setIsItemModalOpen(false)}
        >
          <form
            role="dialog"
            aria-modal="true"
            aria-labelledby="hifz-item-modal-title"
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleSaveItemForm}
            className="bg-white border border-slate-200 rounded-t-3xl sm:rounded-3xl max-w-lg w-full shadow-2xl overflow-hidden flex flex-col max-h-[92vh] animate-in zoom-in-95"
          >
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <h4 id="hifz-item-modal-title" className="font-extrabold text-sm sm:text-base text-slate-900">
                {editingItemId
                  ? `${selectedClass} — സൂറത്ത് തിരുത്തുക`
                  : `${selectedClass} — പുതിയ സൂറത്ത് ചേർക്കുക`}
              </h4>
              <button
                type="button"
                aria-label="അടയ്ക്കുക"
                onClick={() => setIsItemModalOpen(false)}
                className="min-w-[44px] min-h-[44px] -mr-2 flex items-center justify-center text-slate-500 hover:text-slate-900 rounded-xl hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-4 text-xs">
              <div>
                <label htmlFor="hifz-name-ar" className="block font-bold text-slate-700 mb-1">
                  സൂറത്തിന്റെ കൃത്യമായ അറബിക് പേര് (Arabic Surah Name) *
                </label>
                <input
                  id="hifz-name-ar"
                  type="text"
                  required
                  dir="auto"
                  value={itemForm.nameAr}
                  onChange={(e) => setItemForm({ ...itemForm, nameAr: e.target.value })}
                  placeholder="ഉദാ: الفاتحة അല്ലെങ്കിൽ يس"
                  className="w-full min-h-[44px] bg-slate-50 border border-slate-200 px-3.5 py-2 rounded-xl text-sm font-bold text-slate-900 outline-none focus:border-emerald-500"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="hifz-name-ml" className="block font-bold text-slate-700 mb-1">
                    മലയാളം നാമം (Optional)
                  </label>
                  <input
                    id="hifz-name-ml"
                    type="text"
                    value={itemForm.nameMl}
                    onChange={(e) => setItemForm({ ...itemForm, nameMl: e.target.value })}
                    placeholder="ഉദാ: അൽ ഫാതിഹ"
                    className="w-full min-h-[44px] bg-slate-50 border border-slate-200 px-3.5 py-2 rounded-xl text-sm text-slate-900 outline-none focus:border-emerald-500"
                  />
                </div>
                <div>
                  <label htmlFor="hifz-month-label" className="block font-bold text-slate-700 mb-1">
                    മാസം / യൂണിറ്റ് (Optional)
                  </label>
                  <input
                    id="hifz-month-label"
                    type="text"
                    value={itemForm.monthLabel}
                    onChange={(e) => setItemForm({ ...itemForm, monthLabel: e.target.value })}
                    placeholder="ഉദാ: شوال"
                    className="w-full min-h-[44px] bg-slate-50 border border-slate-200 px-3.5 py-2 rounded-xl text-sm text-slate-900 outline-none focus:border-emerald-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="hifz-item-type" className="block font-bold text-slate-700 mb-1">
                    സെൽ പ്രിന്റ് രീതി (Cell Style)
                  </label>
                  <select
                    id="hifz-item-type"
                    value={itemForm.itemType}
                    onChange={(e) =>
                      setItemForm({ ...itemForm, itemType: e.target.value as HifzItemType })
                    }
                    className="w-full min-h-[44px] bg-slate-50 border border-slate-200 px-3 py-2 rounded-xl text-sm font-bold text-slate-900 outline-none focus:border-emerald-500"
                  >
                    <option value="ayah_range">ആയത്ത് നമ്പറുകൾ (1 , 2 , 3 ...)</option>
                    <option value="check_only">ചെക്ക് / റിവിഷൻ ബോക്സ് മാത്രം</option>
                  </select>
                </div>

                <label className="flex items-center gap-2.5 pt-5 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={itemForm.isRevision}
                    onChange={(e) => setItemForm({ ...itemForm, isRevision: e.target.checked })}
                    className="w-4 h-4 rounded accent-emerald-600"
                  />
                  <span className="font-bold text-slate-700">റിവിഷൻ കോളം (Revision)</span>
                </label>
              </div>

              {itemForm.itemType === "ayah_range" && (
                <div className="space-y-4">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">
                      ആയത്ത് റേഞ്ച് നൽകുക (ഉദാ: 1-5 അല്ലെങ്കിൽ 1-83 അല്ലെങ്കിൽ 255)
                    </label>
                    <input
                      type="text"
                      required
                      value={itemForm.rangeText}
                      onChange={(e) => setItemForm({ ...itemForm, rangeText: e.target.value })}
                      placeholder="1-5"
                      className="w-full min-h-[44px] bg-slate-50 border border-slate-200 px-3.5 py-2 rounded-xl text-sm font-mono font-bold text-slate-900 outline-none focus:border-emerald-500 tabular-nums"
                    />
                    <p className="text-[11px] text-slate-500 mt-1">
                      ഇത് ഇൻപുട്ട് മാത്രമാണ് — പ്രിന്റ് ഷീറ്റിലെ എല്ലാ സെല്ലിലും 1 , 2 , 3 ... എന്നിങ്ങനെ വെവ്വേറെ നമ്പറുകളായാണ് പ്രിന്റ് ആവുക.
                    </p>
                  </div>

                  {/* Optional Monthly Syllabus Targets for Bottom Syllabus Row */}
                  <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <p className="font-bold text-slate-800">
                          താഴത്തെ Syllabus വരിയിലെ മാസ-ലക്ഷ്യങ്ങൾ (Optional)
                        </p>
                        <p className="text-[11px] text-slate-500">
                          ഒരു സൂറത്ത് പല മാസങ്ങളിലായി പഠിപ്പിക്കുന്നുണ്ടെങ്കിൽ ഓരോ മാസവും തീർക്കേണ്ട റേഞ്ച് ചേർക്കാം.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setItemForm((prev) => ({
                            ...prev,
                            monthlySegments: [
                              ...prev.monthlySegments,
                              { monthLabel: "", rangeText: "1-5" },
                            ],
                          }))
                        }
                        className="min-h-[34px] px-2.5 rounded-lg bg-white border border-slate-200 hover:bg-slate-100 text-slate-800 font-bold text-[11px] flex items-center gap-1 shrink-0 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>മാസം ചേർക്കുക</span>
                      </button>
                    </div>

                    {itemForm.monthlySegments.length > 0 && (
                      <div className="space-y-2 max-h-44 overflow-y-auto pr-1">
                        {itemForm.monthlySegments.map((seg, sIdx) => (
                          <div key={sIdx} className="flex items-center gap-2">
                            <input
                              type="text"
                              dir="auto"
                              value={seg.monthLabel}
                              onChange={(e) => {
                                const val = e.target.value;
                                setItemForm((prev) => ({
                                  ...prev,
                                  monthlySegments: prev.monthlySegments.map((item, idx) =>
                                    idx === sIdx ? { ...item, monthLabel: val } : item
                                  ),
                                }));
                              }}
                              placeholder="മാസം (ഉദാ: شوال)"
                              className="flex-1 min-h-[38px] bg-white border border-slate-200 px-2.5 py-1.5 rounded-lg text-xs font-bold text-slate-900 outline-none focus:border-emerald-500"
                            />
                            <input
                              type="text"
                              value={seg.rangeText}
                              onChange={(e) => {
                                const val = e.target.value;
                                setItemForm((prev) => ({
                                  ...prev,
                                  monthlySegments: prev.monthlySegments.map((item, idx) =>
                                    idx === sIdx ? { ...item, rangeText: val } : item
                                  ),
                                }));
                              }}
                              placeholder="1-5"
                              className="w-24 min-h-[38px] bg-white border border-slate-200 px-2.5 py-1.5 rounded-lg text-xs font-mono font-bold text-slate-900 outline-none focus:border-emerald-500 tabular-nums"
                            />
                            <button
                              type="button"
                              onClick={() =>
                                setItemForm((prev) => ({
                                  ...prev,
                                  monthlySegments: prev.monthlySegments.filter((_, idx) => idx !== sIdx),
                                }))
                              }
                              className="p-2 rounded-lg bg-rose-50 text-rose-700 hover:bg-rose-100 cursor-pointer"
                              aria-label="നീക്കം ചെയ്യുക"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Live Cell Preview */}
              <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-1.5">
                <p className="text-[11px] font-bold text-slate-500">
                  പ്രിന്റൗട്ടിൽ ഓരോ കുട്ടിയുടെയും സെല്ലിൽ കാണുന്ന രീതി:
                </p>
                <div className="bg-white border border-slate-800 p-2 text-center max-h-28 overflow-y-auto">
                  {itemForm.itemType === "ayah_range" ? (
                    <div className="flex flex-wrap items-center justify-center gap-x-1 gap-y-0.5 font-mono text-[11px] text-slate-800 tabular-nums">
                      {previewAyahs.map((n, idx) => (
                        <span key={n} className="whitespace-nowrap">
                          {n}
                          {idx < previewAyahs.length - 1 ? " ," : ""}
                        </span>
                      ))}
                    </div>
                  ) : (
                    <div className="text-[11px] text-slate-400 font-mono">☐</div>
                  )}
                </div>
              </div>
            </div>

            <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setIsItemModalOpen(false)}
                className="min-h-[44px] px-4 rounded-xl bg-white border border-slate-200 text-slate-700 font-bold text-xs cursor-pointer"
              >
                റദ്ദാക്കുക
              </button>
              <button
                type="submit"
                className="min-h-[44px] px-5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs cursor-pointer"
              >
                {editingItemId ? "മാറ്റങ്ങൾ അപ്‌ഡേറ്റ് ചെയ്യുക" : "ലിസ്റ്റിലേക്ക് ചേർക്കുക"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
