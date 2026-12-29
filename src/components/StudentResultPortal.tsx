import React, { useState, useEffect, useMemo, useCallback, useRef } from "react";
import { 
  Search, 
  CheckCircle2, 
  AlertTriangle, 
  PhoneCall, 
  MessageCircle, 
  Printer, 
  Award, 
  ArrowLeft, 
  GraduationCap, 
  Calendar, 
  Building2, 
  Layers, 
  Share2,
  Lock,
  Unlock,
  Sparkles,
  ExternalLink,
  Clock,
  KeyRound,
  ShieldCheck,
  RefreshCw,
  UserCheck,
  Sun,
  Moon,
  Eye,
  EyeOff
} from "lucide-react";
import confetti from "canvas-confetti";
import {
  StudentResultEntry,
  MadrasaExamResult,
  PublicAccessSecurity,
  deriveStudentPin,
  verifyStudentPin,
  getEffectiveStudentPinInfo,
  doesDobMatch,
  formatDobReadable,
  toDobDateInputValue
} from "../types";
import { doc, getDoc } from "firebase/firestore";
import { db } from "../firebase";
import { getLocalMadrasaResults } from "./ResultManager";
import { parseDeadlineTimestampMs, formatDeadlineDisplayMl } from "../utils/deadlineTime";
import { fetchWithWakeupRetry, wakeUpServerInBackground } from "../utils/adminAuthHeaders";
import PrivacyPolicyModal from "./PrivacyPolicyModal";
import { 
  evaluateSubjectScore, 
  getSubjectMarkRules, 
  calculateStudentOverallResult, 
  OFFICIAL_BOARD_GRADE_RULES,
  sortStudentsByRegisterOrder,
  resolveSubjectAssessment,
  getStudentComponentMarkValue
} from "../utils/resultUtils";

export const sortClassNames = (classes: string[]): string[] => {
  return [...classes].sort((a, b) => {
    const numA = parseInt(a.replace(/\D/g, ""), 10) || 0;
    const numB = parseInt(b.replace(/\D/g, ""), 10) || 0;
    if (numA !== numB) return numA - numB;
    return a.localeCompare(b, undefined, { numeric: true });
  });
};

interface StudentResultPortalProps {
  onBackToApp?: () => void;
  defaultMadrasaId?: string;
  isPublicPortal?: boolean;
  isAdminPreview?: boolean;
  initialResultData?: MadrasaExamResult;
}

// Trigger celebratory phone vibration & colorful paper confetti
export const triggerCelebration = () => {
  // 1. Phone Vibration (haptic feedback)
  if (typeof navigator !== "undefined" && "vibrate" in navigator) {
    try {
      navigator.vibrate([120, 80, 200, 80, 400]);
    } catch (e) {}
  }

  // 2. Confetti Cannon from left & right sides
  try {
    confetti({
      particleCount: 75,
      angle: 60,
      spread: 70,
      origin: { x: 0.05, y: 0.65 },
      colors: ['#10b981', '#f59e0b', '#6366f1', '#ec4899', '#3b82f6', '#14b8a6']
    });
    confetti({
      particleCount: 75,
      angle: 120,
      spread: 70,
      origin: { x: 0.95, y: 0.65 },
      colors: ['#10b981', '#f59e0b', '#6366f1', '#ec4899', '#3b82f6', '#14b8a6']
    });

    // Center celebratory shower after brief delay
    setTimeout(() => {
      confetti({
        particleCount: 90,
        spread: 100,
        origin: { y: 0.45 },
        colors: ['#10b981', '#f59e0b', '#6366f1', '#ec4899', '#3b82f6', '#14b8a6']
      });
    }, 200);
  } catch (e) {}
};

let lastCelebrationTapTs = 0;

export const shouldSkipTapCelebration = (target: EventTarget | null): boolean => {
  if (!(target instanceof Element)) return false;
  return Boolean(
    target.closest("button, a, input, select, textarea, label, [role='button']")
  );
};

export const triggerCelebrationDebounced = () => {
  const now = Date.now();
  if (now - lastCelebrationTapTs < 280) return;
  lastCelebrationTapTs = now;
  triggerCelebration();
};

function getRandomCaptcha(): string {
  const chars = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
  let code = "";
  for (let i = 0; i < 4; i++) {
    code += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return code;
}

export default function StudentResultPortal({ 
  onBackToApp, 
  defaultMadrasaId,
  isPublicPortal = false,
  isAdminPreview = false,
  initialResultData
}: StudentResultPortalProps) {
  // Read madrasa and timetable from URL search params if present: ?madrasa=xxx&timetable=yyy
  const urlParams = new URLSearchParams(window.location.search);
  const paramMadrasa = urlParams.get("madrasa") || defaultMadrasaId || "demo_madrasa";
  const paramTimetable = urlParams.get("timetable") || "";

  const [madrasaId, setMadrasaId] = useState<string>(paramMadrasa);
  const [timetableId, setTimetableId] = useState<string>(paramTimetable);
  const [resultData, setResultData] = useState<MadrasaExamResult>(() => initialResultData || getLocalMadrasaResults(paramMadrasa, paramTimetable));
  const settings = useMemo(() => resultData.settings, [resultData]);
  const [isLoading, setIsLoading] = useState(false);

  // Synchronize when initialResultData updates (e.g. live admin preview)
  useEffect(() => {
    if (initialResultData) {
      setResultData(initialResultData);
    }
  }, [initialResultData]);

  // Portal Theme: strictly light mode as requested
  const isDark = false;

  const [viewMode, setViewMode] = useState<"live_search" | "dropdown">(
    settings?.publicSearchMethod === "live_search" ? "live_search" : "dropdown"
  );

  // Helper to check if both are available
  const canToggle = settings?.publicSearchMethod === "all";

  const [selectedClass, setSelectedClass] = useState<string>("");
  const [selectedDivision, setSelectedDivision] = useState<string>("");
  const [selectedStudentId, setSelectedStudentId] = useState<string>("");
  const [studentSearch, setStudentSearch] = useState<string>("");

  // Result display & loading transition states
  const [displayedStudentId, setDisplayedStudentId] = useState<string | null>(null);
  const [isResultLoading, setIsResultLoading] = useState<boolean>(false);

  // Countdown & Scheduling State
  const [currentTime, setCurrentTime] = useState<number>(Date.now());
  const [bypassCountdown, setBypassCountdown] = useState<boolean>(false);
  const [isRefreshingSchedule, setIsRefreshingSchedule] = useState<boolean>(false);
  const [resolvedResultDocId, setResolvedResultDocId] = useState<string>(madrasaId);
  const loadedSubdocClassesRef = useRef<Set<string>>(new Set());

  // Security & Captcha State
  const [enteredPassword, setEnteredPassword] = useState<string>("");
  const [enteredDob, setEnteredDob] = useState<string>("");
  const [showPinText, setShowPinText] = useState<boolean>(false);
  const [captchaCode, setCaptchaCode] = useState<string>(() => getRandomCaptcha());
  const [enteredCaptcha, setEnteredCaptcha] = useState<string>("");
  const [authError, setAuthError] = useState<string | null>(null);
  const [authenticatedStudentId, setAuthenticatedStudentId] = useState<string | null>(null);

  // Intercept browser back button when in public mode to protect admin software
  useEffect(() => {
    const isPublic = isPublicPortal || window.location.search.includes("view=result") || window.location.search.includes("portal=result");
    if (!isPublic) return;

    window.history.pushState({ portal: true }, "", window.location.href);

    const handlePopState = () => {
      // If result sheet is currently open, close it back to selection form
      if (displayedStudentId) {
        setDisplayedStudentId(null);
        setSelectedStudentId("");
        window.history.pushState({ portal: true }, "", window.location.href);
      } else {
        // Keep them safely on the public portal
        window.history.pushState({ portal: true }, "", window.location.href);
      }
    };

    window.addEventListener("popstate", handlePopState);
    return () => {
      window.removeEventListener("popstate", handlePopState);
    };
  }, [isPublicPortal, displayedStudentId]);

  // Update current time every second for live countdown
  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTime(Date.now());
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  // Fetch from Session Cache -> Server Cache (0 Firestore reads) -> Firestore fallback
  useEffect(() => {
    async function loadRemoteResult() {
      if (initialResultData) {
        setIsLoading(false);
        const sorted = sortClassNames(Object.keys(initialResultData.classes || {}).filter(c => (initialResultData.classes[c] || []).length > 0));
        if (sorted.length > 0 && !selectedClass) setSelectedClass(sorted[0]);
        return;
      }

      const hasClassEntries = (res: MadrasaExamResult, cls: string): boolean => {
        if ((res.classes?.[cls] || []).length > 0) return true;
        if (res.recordsInSubdocs) {
          const counts = (res as any).classStudentCounts as Record<string, number> | undefined;
          if (counts && typeof counts === "object") {
            return Number(counts[cls] || 0) > 0;
          }
          return Array.isArray(res.classes?.[cls]);
        }
        return false;
      };

      setIsLoading(true);
      const cacheKey = timetableId ? `result_cache_${madrasaId}_${timetableId}` : `result_cache_${madrasaId}`;
      const localCacheKey = `l${cacheKey}`;
      const RESULT_CACHE_TTL_MS = 6 * 60 * 60 * 1000;
      const docPath = timetableId ? `madrasa_results_${madrasaId}_${timetableId}` : `madrasa_results_${madrasaId}`;

      try {
        // 1. Check sessionStorage first (instant tab switch, 0 reads)
        try {
          const cachedSession = sessionStorage.getItem(cacheKey);
          if (cachedSession) {
            const parsed = JSON.parse(cachedSession) as MadrasaExamResult;
            if (parsed && parsed.classes && Object.keys(parsed.classes).length > 0) {
              try {
                const metaRaw = localStorage.getItem(localCacheKey);
                if (metaRaw) {
                  const meta = JSON.parse(metaRaw) as { docId?: string };
                  if (meta?.docId) setResolvedResultDocId(meta.docId);
                }
              } catch {}
              setResultData(parsed);
              const sorted = sortClassNames(Object.keys(parsed.classes).filter(c => hasClassEntries(parsed, c)));
              if (sorted.length > 0) setSelectedClass(sorted[0]);
              setIsLoading(false);
              return;
            }
          }
        } catch {}

        // 2. Check persistent localStorage cache (6-hour TTL so reopening WhatsApp links uses 0 Firestore reads)
        if (!isAdminPreview) {
          try {
            const rawLocalCache = localStorage.getItem(localCacheKey);
            if (rawLocalCache) {
              const envelope = JSON.parse(rawLocalCache) as { cachedAt?: number; docId?: string; data?: MadrasaExamResult };
              const fresh = envelope?.cachedAt && Date.now() - envelope.cachedAt < RESULT_CACHE_TTL_MS;
              const cachedData = envelope?.data;
              if (fresh && cachedData && cachedData.classes && Object.keys(cachedData.classes).length > 0) {
                if (envelope.docId) setResolvedResultDocId(envelope.docId);
                setResultData(cachedData);
                try { sessionStorage.setItem(cacheKey, JSON.stringify(cachedData)); } catch {}
                const sorted = sortClassNames(Object.keys(cachedData.classes).filter(c => hasClassEntries(cachedData, c)));
                if (sorted.length > 0) setSelectedClass(sorted[0]);
                setIsLoading(false);
                return;
              }
            }
          } catch {}
        }

        // 3. Check localStorage if on same device
        const local = getLocalMadrasaResults(madrasaId, timetableId);
        const localHasClasses = Object.keys(local.classes || {}).some(c => (local.classes[c] || []).length > 0);
        if (localHasClasses && local.isPubliclyPublished) {
          setResultData(local);
          const sorted = sortClassNames(Object.keys(local.classes || {}).filter(c => (local.classes[c] || []).length > 0));
          if (sorted.length > 0) setSelectedClass(sorted[0]);
          setIsLoading(false);
          return;
        }

        // 4. Fallback to Firestore only if not in session/local cache or same-device storage
        let snap = await getDoc(doc(db, "madrasa_results", madrasaId));
        if (!snap.exists() && docPath !== madrasaId) {
          snap = await getDoc(doc(db, "madrasa_results", docPath));
        }
        if (snap.exists()) {
          const data = snap.data() as MadrasaExamResult;
          loadedSubdocClassesRef.current.clear();
          setResolvedResultDocId(snap.id);
          setResultData(data);
          try { sessionStorage.setItem(cacheKey, JSON.stringify(data)); } catch {}
          try {
            localStorage.setItem(
              localCacheKey,
              JSON.stringify({ cachedAt: Date.now(), docId: snap.id, data })
            );
          } catch {}
          const sorted = sortClassNames(
            Object.keys(data.classes || {}).filter((c) => hasClassEntries(data, c))
          );
          if (sorted.length > 0) {
            setSelectedClass(sorted[0]);
          }
        } else {
          setResultData(local);
          const sorted = sortClassNames(Object.keys(local.classes || {}).filter(c => (local.classes[c] || []).length > 0));
          if (sorted.length > 0) {
            setSelectedClass(sorted[0]);
          }
        }
      } catch (e) {
        console.warn("Could not load remote result:", e);
        const local = getLocalMadrasaResults(madrasaId, timetableId);
        setResultData(local);
      } finally {
        setIsLoading(false);
      }
    }

    loadRemoteResult();
  }, [madrasaId, timetableId, initialResultData]);

  const handleRefreshScheduledResult = useCallback(async () => {
    if (isRefreshingSchedule) return;
    setIsRefreshingSchedule(true);
    setCurrentTime(Date.now());
    const cacheKey = timetableId ? `result_cache_${madrasaId}_${timetableId}` : `result_cache_${madrasaId}`;
    const localCacheKey = `l${cacheKey}`;
    const docPath = timetableId ? `madrasa_results_${madrasaId}_${timetableId}` : `madrasa_results_${madrasaId}`;
    try {
      try { sessionStorage.removeItem(cacheKey); } catch {}
      try { localStorage.removeItem(localCacheKey); } catch {}
      // Zero-server mode: refresh directly from Firestore
      let snap = await getDoc(doc(db, "madrasa_results", madrasaId));
      if (!snap.exists() && docPath !== madrasaId) {
        snap = await getDoc(doc(db, "madrasa_results", docPath));
      }
      if (snap.exists()) {
        const rawData = snap.data() as MadrasaExamResult;
        loadedSubdocClassesRef.current.clear();
        setResolvedResultDocId(snap.id);
        setResultData(rawData);
        try { sessionStorage.setItem(cacheKey, JSON.stringify(rawData)); } catch {}
        try {
          localStorage.setItem(
            localCacheKey,
            JSON.stringify({ cachedAt: Date.now(), docId: snap.id, data: rawData })
          );
        } catch {}
      }
    } catch {} finally {
      setCurrentTime(Date.now());
      setTimeout(() => setIsRefreshingSchedule(false), 350);
    }
  }, [isRefreshingSchedule, madrasaId, timetableId]);


  // Classes available with published results, sorted numerically ascending (Class 1, Class 2, ... Class 12)
  const availableClassesWithResults = useMemo(() => {
    const classCounts = (resultData as any).classStudentCounts as Record<string, number> | undefined;
    const filtered = Object.keys(resultData.classes || {}).filter(cls => {
      const hasLoadedStudents = (resultData.classes[cls] || []).length > 0;
      const hasSubdocStudents =
        Boolean(resultData.recordsInSubdocs) &&
        (classCounts && typeof classCounts === "object"
          ? Number(classCounts[cls] || 0) > 0
          : Array.isArray(resultData.classes[cls]));
      const hasStudents = hasLoadedStudents || hasSubdocStudents;
      if (isAdminPreview) return hasStudents;
      const isPublished = settings?.publishedClasses ? settings.publishedClasses[cls] !== false : true;
      return hasStudents && isPublished;
    });
    return sortClassNames(filtered);
  }, [resultData.classes, resultData.recordsInSubdocs, (resultData as any).classStudentCounts, isAdminPreview, settings?.publishedClasses]);

  // When classes change, auto-select first class if none selected or invalid
  useEffect(() => {
    if (!selectedClass && availableClassesWithResults.length > 0) {
      setSelectedClass(availableClassesWithResults[0]);
    } else if (selectedClass && availableClassesWithResults.length > 0 && !availableClassesWithResults.includes(selectedClass)) {
      setSelectedClass(availableClassesWithResults[0]);
    }
  }, [availableClassesWithResults, selectedClass]);

  // Lazy-load ONLY the selected class result subdocument on demand (1 Firestore read instead of all classes)
  useEffect(() => {
    if (!selectedClass || !resultData?.recordsInSubdocs) return;
    if (loadedSubdocClassesRef.current.has(selectedClass)) return;
    const currentEntries = resultData.classes?.[selectedClass];
    if (Array.isArray(currentEntries) && currentEntries.length > 0) {
      loadedSubdocClassesRef.current.add(selectedClass);
      return;
    }

    let cancelled = false;
    const targetDocId = resolvedResultDocId || madrasaId;
    const cacheKey = timetableId ? `result_cache_${madrasaId}_${timetableId}` : `result_cache_${madrasaId}`;

    const loadSubdoc = async () => {
      try {
        const subSnap = await getDoc(
          doc(db, "madrasa_results", targetDocId, "classes", encodeURIComponent(selectedClass))
        );
        loadedSubdocClassesRef.current.add(selectedClass);
        if (!cancelled && subSnap.exists()) {
          const subData = subSnap.data() as {
            classKey?: string;
            term?: string;
            entries?: any[];
            termEntries?: Record<string, any[]>;
          };
          const targetKey = subData.classKey || selectedClass;
          const activeEntries = Array.isArray(subData.entries) ? subData.entries : undefined;
          setResultData(prev => {
            const nextClasses = {
              ...(prev.classes || {}),
              [targetKey]: activeEntries ?? (prev.classes?.[targetKey] || []),
            };
            const nextByTerm: Record<string, any> = { ...(prev.resultsByTerm || {}) };
            if (subData.termEntries && typeof subData.termEntries === "object") {
              Object.entries(subData.termEntries).forEach(([tk, entries]) => {
                if (nextByTerm[tk] && Array.isArray(entries)) {
                  nextByTerm[tk] = {
                    ...nextByTerm[tk],
                    classes: {
                      ...(nextByTerm[tk].classes || {}),
                      [targetKey]: entries,
                    },
                  };
                }
              });
            }
            // Hydrate deduplicated active term from subData.entries when omitted from termEntries
            const activeTermKey = subData.term || (prev as any).term;
            if (
              activeTermKey &&
              activeEntries &&
              nextByTerm[activeTermKey] &&
              !subData.termEntries?.[activeTermKey]
            ) {
              nextByTerm[activeTermKey] = {
                ...nextByTerm[activeTermKey],
                classes: {
                  ...(nextByTerm[activeTermKey].classes || {}),
                  [targetKey]: activeEntries,
                },
              };
            }
            const nextState = {
              ...prev,
              classes: nextClasses,
              resultsByTerm: nextByTerm,
            };
            try { sessionStorage.setItem(cacheKey, JSON.stringify(nextState)); } catch {}
            try {
              localStorage.setItem(
                `l${cacheKey}`,
                JSON.stringify({ cachedAt: Date.now(), docId: targetDocId, data: nextState })
              );
            } catch {}
            return nextState;
          });
        }
      } catch (err) {
        console.warn("Lazy class subdocument load error:", err);
      }
    };
    void loadSubdoc();
    return () => {
      cancelled = true;
    };
  }, [selectedClass, madrasaId, timetableId, resolvedResultDocId, resultData?.recordsInSubdocs]);

  // Helper to normalize division string
  const normalizeDiv = (d?: string): string => (d || "").trim().toUpperCase();

  // Helper to format division option label (e.g. "ഡിവിഷൻ A (2A)" or "ഡിവിഷൻ 2A")
  const formatDivisionOptionLabel = (cls: string, div: string): string => {
    const cleanDiv = div.trim().toUpperCase();
    const num = cls.replace(/\D/g, "");
    if (num && !cleanDiv.includes(num)) {
      return `ഡിവിഷൻ ${cleanDiv} (${num}${cleanDiv})`;
    }
    return `ഡിവിഷൻ ${cleanDiv}`;
  };

  // Helper to get effective division for a student
  const getStudentEffectiveDivision = useCallback((st: StudentResultEntry): string => {
    let div = (st.division || "").trim().toUpperCase();
    if (div) return div;

    // Check workspace students from canonical localStorage
    try {
      const rawWs = localStorage.getItem("madrasa_students");
      if (rawWs) {
        const wsList = JSON.parse(rawWs);
        if (Array.isArray(wsList)) {
          const match = wsList.find(
            (w: any) =>
              (w.admissionNumber && String(w.admissionNumber).trim() === String(st.admissionNumber).trim()) ||
              w.id === st.studentId ||
              (w.name && w.name.trim().toLowerCase() === (st.name || "").trim().toLowerCase())
          );
          if (match && match.division && match.division.trim()) {
            return match.division.trim().toUpperCase();
          }
        }
      }
    } catch {}

    return "";
  }, []);

  // Available unique divisions for selectedClass
  const availableDivisionsForSelectedClass = useMemo(() => {
    if (!selectedClass || !resultData.classes?.[selectedClass]) return [];
    const divSet = new Set<string>();
    const students = resultData.classes[selectedClass] || [];

    // 1. From student records & workspace match
    students.forEach(st => {
      const div = getStudentEffectiveDivision(st);
      if (div) divSet.add(div);
    });

    // 2. From madrasa_class_divisions_map if present
    try {
      const rawMap = localStorage.getItem("madrasa_class_divisions_map");
      if (rawMap) {
        const cMap = JSON.parse(rawMap);
        if (cMap && Array.isArray(cMap[selectedClass])) {
          cMap[selectedClass].forEach((dObj: any) => {
            const div = (dObj.division || "").trim().toUpperCase();
            if (div) divSet.add(div);
          });
        }
      }
    } catch {}

    // 3. From Central Usthad directory if present
    try {
      const rawUst = localStorage.getItem("madrasa_central_usthads") || localStorage.getItem(`madrasa_usthads_${madrasaId}`);
      if (rawUst) {
        const ustList = JSON.parse(rawUst);
        if (Array.isArray(ustList)) {
          ustList.forEach((ust: any) => {
            if (ust.classLevel === selectedClass && ust.division && ust.division.toLowerCase() !== "all") {
              const div = ust.division.trim().toUpperCase();
              if (div) divSet.add(div);
            }
          });
        }
      }
    } catch {}

    // If divisions exist (e.g. B or 2B is present) and some students have no division,
    // they belong to default "A" (or e.g. "2A")
    if (divSet.size > 0) {
      const sampleDiv = Array.from(divSet)[0];
      const num = selectedClass.replace(/\D/g, "");
      const defaultDiv = sampleDiv.includes(num) ? `${num}A` : "A";
      const hasEmpty = students.some(st => !getStudentEffectiveDivision(st));
      if (hasEmpty) {
        divSet.add(defaultDiv);
      }
    }

    return Array.from(divSet).sort();
  }, [resultData.classes, selectedClass, getStudentEffectiveDivision, madrasaId]);

  // A class has divisions if there are at least 2 distinct divisions (e.g. 2A, 2B)
  const hasMultipleDivisions = availableDivisionsForSelectedClass.length > 1;

  // Stably sorted and division-filtered students for the selected class
  const displayStudentsForClass = useMemo(() => {
    if (!selectedClass) return [];
    let list = resultData.classes[selectedClass] || [];
    list = sortStudentsByRegisterOrder(list);

    if (hasMultipleDivisions && selectedDivision && selectedDivision !== "ALL") {
      const targetDiv = selectedDivision.trim().toUpperCase();
      const num = selectedClass.replace(/\D/g, "");
      const isTargetA = targetDiv === "A" || targetDiv === `${num}A`;

      list = list.filter(st => {
        const studentDiv = getStudentEffectiveDivision(st);
        if (!studentDiv) {
          return isTargetA;
        }
        return studentDiv === targetDiv || (isTargetA && (studentDiv === "A" || studentDiv === `${num}A`));
      });
    }
    return list;
  }, [resultData.classes, selectedClass, hasMultipleDivisions, selectedDivision, getStudentEffectiveDivision]);

  // Current class all students for lookup
  const classStudents: StudentResultEntry[] = selectedClass ? (resultData.classes[selectedClass] || []) : [];

  // Filter students by search
  const filteredStudents = useMemo(() => {
    return displayStudentsForClass.filter(st => {
      if (!studentSearch.trim()) return true;
      const q = studentSearch.toLowerCase();
      return (
        st.name.toLowerCase().includes(q) || 
        st.admissionNumber.toLowerCase().includes(q)
      );
    });
  }, [displayStudentsForClass, studentSearch]);

  // Currently active student (enriched with workspaceStudents from localStorage if DOB/Aadhaar/CustomPIN was updated)
  const rawActiveStudent: StudentResultEntry | undefined = classStudents.find(
    s => s.studentId === selectedStudentId
  );

  const activeStudent: StudentResultEntry | undefined = useMemo(() => {
    if (!rawActiveStudent) return undefined;
    try {
      const rawWs = localStorage.getItem("madrasa_students");
      if (rawWs) {
        const wsList = JSON.parse(rawWs);
        if (Array.isArray(wsList)) {
          const match = wsList.find(
            (w: any) =>
              (w.admissionNumber && String(w.admissionNumber).trim() === String(rawActiveStudent.admissionNumber).trim()) ||
              w.id === rawActiveStudent.studentId ||
              (w.name && w.name.trim().toLowerCase() === (rawActiveStudent.name || "").trim().toLowerCase())
          );
          if (match) {
            return {
              ...rawActiveStudent,
              dob: rawActiveStudent.dob || match.dob || "",
              aadhaar: rawActiveStudent.aadhaar || match.aadhaar || "",
              customPin: rawActiveStudent.customPin || match.customPin || "",
              accessPin: rawActiveStudent.customPin || match.customPin || rawActiveStudent.accessPin || match.accessPin || ""
            };
          }
        }
      }
    } catch {}
    return rawActiveStudent;
  }, [rawActiveStudent]);

  // Check if countdown should be shown
  const isScheduledInFuture = useMemo(() => {
    if (!settings?.scheduleEnabled || !settings.scheduledPublishTime) return false;
    const targetMs = parseDeadlineTimestampMs(settings.scheduledPublishTime);
    if (!targetMs) return false;
    return targetMs > currentTime;
  }, [settings, currentTime]);

  // Remaining time for countdown
  const countdownData = useMemo(() => {
    if (!settings?.scheduledPublishTime) return null;
    const targetMs = parseDeadlineTimestampMs(settings.scheduledPublishTime);
    if (!targetMs) return null;
    const diff = Math.max(0, targetMs - currentTime);

    const days = Math.floor(diff / (1000 * 60 * 60 * 24));
    const hours = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
    const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
    const seconds = Math.floor((diff % (1000 * 60)) / 1000);

    return { diff, days, hours, minutes, seconds };
  }, [settings, currentTime]);

  // Security checks
  const accessMode: PublicAccessSecurity = settings?.publicAccessMode || settings?.securityMode || "direct";
  const isSecurityRequired = accessMode !== "direct" || !!settings?.requireCaptcha;
  const isStudentUnlocked = !isSecurityRequired || authenticatedStudentId === selectedStudentId;

  const isActiveStudentPassed = useMemo(() => {
    if (
      !activeStudent ||
      !isStudentUnlocked ||
      displayedStudentId !== activeStudent.studentId ||
      isResultLoading ||
      activeStudent.status === "withheld"
    ) {
      return false;
    }
    if (activeStudent.overallResult) {
      return activeStudent.overallResult === "passed";
    }
    const overallEval = calculateStudentOverallResult(
      activeStudent.subjectMarks || {},
      settings,
      activeStudent.maxMarks,
      activeStudent.absentSubjects,
      activeStudent.classLevel,
      resultData?.term
    );
    return overallEval.overallResult === "passed";
  }, [activeStudent, isStudentUnlocked, displayedStudentId, isResultLoading, settings, resultData?.term]);

  // Handle Security Submit
  const handleVerifyStudentAccess = (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);

    if (!activeStudent) return;

    // Strict Scheduling Enforcement: Block access if scheduled in the future and not admin preview
    if (isScheduledInFuture && !isAdminPreview) {
      setAuthError("പരീക്ഷാ ഫലം നിശ്ചിത പ്രഖ്യാപന സമയത്തിന് ശേഷമേ ലഭ്യമാകൂ!");
      return;
    }

    // Verify Captcha if required
    if (settings?.requireCaptcha) {
      if (enteredCaptcha.trim().toUpperCase() !== captchaCode.toUpperCase()) {
        setAuthError("ക്യാപ്‌ച കോഡ് തെറ്റാണ്! വീണ്ടും ശ്രമിക്കുക.");
        setCaptchaCode(getRandomCaptcha());
        return;
      }
    }

    // Verify Individual Student Personal PIN (honor approved custom PIN over global setting)
    if (accessMode === "student_pin") {
      const configuredPinSource = settings?.studentPinSource || "dob";
      const hasStudentCustomPin = Boolean(
        activeStudent.customPin ||
        (activeStudent.accessPin && String(activeStudent.accessPin).trim() !== "1234")
      );
      const pinSource = hasStudentCustomPin ? "custom_pin" : configuredPinSource;
      const isMatch = verifyStudentPin(activeStudent, enteredPassword, pinSource);

      if (!isMatch) {
        const pinInfo = getEffectiveStudentPinInfo(activeStudent, pinSource);
        if (pinInfo.missingPrimaryField) {
          setAuthError(
            `ലോഗിൻ ചെയ്യാനാകില്ല! ${pinInfo.fallbackHintMl}`
          );
        } else {
          const pinLabel = pinSource === "aadhaar_last6"
            ? "ആധാർ നമ്പറിന്റെ അവസാന 6 അക്കങ്ങൾ"
            : pinSource === "dob"
            ? "ജനനത്തീയതി (കലണ്ടറിൽ നിന്ന് ശരിയായ തീയതി)"
            : pinSource === "adm_no"
            ? "അഡ്മിഷൻ നമ്പർ"
            : pinSource === "custom_pin"
            ? "പുതിയതായി സെറ്റ് ചെയ്ത സുരക്ഷാ PIN"
            : "ആധാർ നമ്പറിന്റെ അവസാന 4 അക്കങ്ങൾ";
          setAuthError(`നൽകിയ വിവരം ശരിയല്ല! ദയവായി ${pinLabel} മാത്രം കൃത്യമായി നൽകുക.`);
        }
        return;
      }
    }

    // Verify Madrasa Common Password if required
    if (accessMode === "password") {
      const correctPw = settings?.accessPassword?.trim() || "1234";
      if (enteredPassword.trim() !== correctPw) {
        setAuthError("പാസ്‌വേഡ് തെറ്റാണ്! മദ്റസ നൽകിയ ശരിയായ പാസ്‌വേഡ് നൽകുക.");
        return;
      }
    }

    // Verify DOB if required (supports DD/MM/YYYY, YYYY-MM-DD, DD-MM-YYYY, or birth year)
    if (accessMode === "dob") {
      if (activeStudent.dob && !doesDobMatch(activeStudent.dob, enteredDob)) {
        setAuthError("ജനനത്തീയതി (Date of Birth) പൊരുത്തപ്പെടുന്നില്ല!");
        return;
      }
    }

    // Verify Password or DOB
    if (accessMode === "password_or_dob") {
      const correctPw = settings?.accessPassword?.trim() || "1234";
      const pwMatch = enteredPassword.trim() === correctPw;
      const dobMatch = activeStudent.dob ? doesDobMatch(activeStudent.dob, enteredDob) : true;

      if (!pwMatch && !dobMatch) {
        setAuthError("നൽകിയ പാസ്‌വേഡ് അല്ലെങ്കിൽ ജനനത്തീയതി തെറ്റാണ്!");
        return;
      }
    }

    // Access granted!
    setAuthenticatedStudentId(activeStudent.studentId);
    setAuthError(null);
    handleFetchResult(activeStudent.studentId);
  };

  // Snappy result loader giving quick, responsive feedback before revealing the result
  const handleFetchResult = (studentId: string) => {
    if (!studentId) return;

    // Strict Scheduling Enforcement: Block access if scheduled in future and not admin preview
    if (isScheduledInFuture && !isAdminPreview) {
      setAuthError("പരീക്ഷാ ഫലം നിശ്ചിത പ്രഖ്യാപന സമയത്തിന് ശേഷമേ ലഭ്യമാകൂ!");
      return;
    }

    setIsResultLoading(true);
    setAuthError(null);
    setTimeout(() => {
      setIsResultLoading(false);
      setDisplayedStudentId(studentId);

      // Check if student passed to trigger celebratory phone vibration & confetti
      const targetStudent = classStudents.find(s => s.studentId === studentId);
      if (targetStudent && targetStudent.status !== "withheld") {
        const evalRes = calculateStudentOverallResult(targetStudent.subjectMarks || {}, settings, targetStudent.maxMarks, targetStudent.absentSubjects, targetStudent.classLevel, resultData?.term);
        const isPassed = targetStudent.overallResult === "passed" || (!targetStudent.overallResult && evalRes.overallResult === "passed");
        if (isPassed) {
          triggerCelebration();
        }
      }
    }, 450);
  };

  const [privacyModalTab, setPrivacyModalTab] = useState<"privacy" | "terms" | "adsense" | null>(null);

  const handlePrintResult = () => {
    window.print();
  };

  const officePhone = (resultData.phone || "").trim();
  const whatsappOfficeUrl = officePhone
    ? `https://wa.me/91${officePhone.replace(/\D/g, "")}?text=${encodeURIComponent(
        `അസ്സലാമു അലൈക്കും, ${resultData.madrasaName}-ലെ ${activeStudent?.name || "കുട്ടിയുടെ"} പരീക്ഷാ ഫലവുമായി ബന്ധപ്പെട്ട് സംസാരിക്കാൻ ആഗ്രഹിക്കുന്നു.`
      )}`
    : "#";

  // Attendance string formatter
  const getFormattedAttendance = (student: StudentResultEntry) => {
    const classDays = student.totalWorkingDays || settings?.classWorkingDays?.[student.classLevel] || settings?.defaultWorkingDays || 180;
    if (student.daysPresent !== undefined && student.daysPresent !== null) {
      const pct = classDays > 0 ? ((student.daysPresent / classDays) * 100).toFixed(1) : null;
      return `${student.daysPresent} / ${classDays} ദിനം${pct ? ` (${pct}%)` : ""}`;
    }
    if (student.attendance) {
      return student.attendance;
    }
    return null;
  };

  // =========================================================================
  // VIEW A: LIVE COUNTDOWN SCREEN (IF SCHEDULED IN FUTURE AND NOT BYPASSED)
  // =========================================================================
  if (isScheduledInFuture && !bypassCountdown) {
    const publishDateFormatted = settings?.scheduledPublishTime
      ? formatDeadlineDisplayMl(settings.scheduledPublishTime)
      : "";

    return (
      <div className="min-h-screen bg-slate-50 text-slate-900 font-sans p-4 sm:p-8 flex flex-col justify-center items-center">
        <div className="max-w-2xl w-full p-6 sm:p-10 rounded-3xl text-center space-y-6 shadow-sm border border-slate-200/90 bg-white">
          <div className="space-y-1.5">
            <p className="text-xs font-extrabold text-emerald-700 inline-flex items-center justify-center gap-1.5">
              <Clock className="w-4 h-4" />
              <span>{settings?.countdownTitle || "പരീക്ഷാ ഫലപ്രഖ്യാപന കൗണ്ട്ഡൗൺ"}</span>
            </p>
            <h1 className="text-2xl sm:text-4xl font-black font-display tracking-tight text-slate-900">
              {resultData.madrasaName}
            </h1>
            <p className="text-xs sm:text-sm font-medium text-slate-500">
              {resultData.place && `${resultData.place} · `}
              {resultData.examTitle || "വാർഷിക പരീക്ഷാ ഫലം"} ({resultData.academicYear})
            </p>
          </div>

          {countdownData && (
            <div className="grid grid-cols-4 gap-2 sm:gap-4 py-2 max-w-lg mx-auto tabular-nums">
              <div className="p-3 sm:p-4 rounded-2xl border border-slate-200 bg-slate-50">
                <span className="block text-2xl sm:text-4xl font-black font-mono text-slate-900">
                  {String(countdownData.days).padStart(2, "0")}
                </span>
                <span className="text-[11px] font-bold text-slate-600">ദിവസം</span>
              </div>

              <div className="p-3 sm:p-4 rounded-2xl border border-slate-200 bg-slate-50">
                <span className="block text-2xl sm:text-4xl font-black font-mono text-slate-900">
                  {String(countdownData.hours).padStart(2, "0")}
                </span>
                <span className="text-[11px] font-bold text-slate-600">മണിക്കൂർ</span>
              </div>

              <div className="p-3 sm:p-4 rounded-2xl border border-slate-200 bg-slate-50">
                <span className="block text-2xl sm:text-4xl font-black font-mono text-slate-900">
                  {String(countdownData.minutes).padStart(2, "0")}
                </span>
                <span className="text-[11px] font-bold text-slate-600">മിനിറ്റ്</span>
              </div>

              <div className="p-3 sm:p-4 rounded-2xl border border-emerald-200 bg-emerald-50 text-emerald-700">
                <span className="block text-2xl sm:text-4xl font-black font-mono">
                  {String(countdownData.seconds).padStart(2, "0")}
                </span>
                <span className="text-[11px] font-bold">സെക്കൻഡ്</span>
              </div>
            </div>
          )}

          <div className="p-4 rounded-2xl text-left space-y-2 max-w-md mx-auto border border-slate-200 bg-slate-50">
            <div className="text-[11px] font-bold text-emerald-700 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5" />
              <span>പ്രഖ്യാപന സമയം:</span>
            </div>
            <p className="text-xs font-extrabold text-slate-900">
              {publishDateFormatted}
            </p>
            <p className="text-[11px] leading-relaxed text-slate-600">
              നിശ്ചിത സമയത്ത് പരീക്ഷാ ഫലം ഇവിടെ തത്സമയം ലഭ്യമാകുന്നതാണ്. സമയം ആയാൽ താഴെയുള്ള റീഫ്രഷ് ബട്ടൺ അമർത്താം.
            </p>
            <button
              type="button"
              onClick={handleRefreshScheduledResult}
              disabled={isRefreshingSchedule}
              className="w-full min-h-[42px] px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-75 text-white text-xs font-extrabold inline-flex items-center justify-center gap-2 transition cursor-pointer shadow-xs whitespace-nowrap"
            >
              <RefreshCw className={`w-4 h-4 shrink-0 ${isRefreshingSchedule ? "animate-spin" : ""}`} />
              <span>{isRefreshingSchedule ? "ഫലം അപ്ഡേറ്റ് ചെയ്യുന്നു..." : "ഇപ്പോൾ റീഫ്രഷ് ചെയ്യുക"}</span>
            </button>
          </div>

          {isAdminPreview && (
            <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => setBypassCountdown(true)}
                className="min-h-[44px] px-4 text-xs font-bold rounded-xl transition border cursor-pointer flex items-center gap-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 border-slate-200"
              >
                <Unlock className="w-4 h-4" />
                <span>അഡ്മിൻ പ്രിവ്യൂ കാണുക</span>
              </button>

              {onBackToApp && (
                <button
                  type="button"
                  onClick={onBackToApp}
                  className="min-h-[44px] px-4 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold rounded-xl transition cursor-pointer"
                >
                  മദ്റസ ആപ്പിലേക്ക് മടങ്ങുക
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    );
  }

  // =========================================================================
  // VIEW B: MAIN ONLINE RESULT PORTAL
  // =========================================================================
  return (
    <div
      onClick={(e) => {
        if (isActiveStudentPassed && !shouldSkipTapCelebration(e.target)) {
          triggerCelebrationDebounced();
        }
      }}
      className="min-h-screen bg-slate-50 text-slate-900 font-sans flex flex-col selection:bg-emerald-500 selection:text-white"
    >
      {/* COMPACT STICKY APP TOP BAR (HIDDEN ON PRINT) */}
      <header className="no-print sticky top-0 z-30 h-14 bg-white/95 backdrop-blur-md border-b border-slate-200/90 px-3 sm:px-6 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          {(displayedStudentId || onBackToApp) ? (
            <button
              type="button"
              onClick={() => {
                if (displayedStudentId) {
                  setDisplayedStudentId(null);
                  setSelectedStudentId("");
                  setAuthenticatedStudentId(null);
                  setAuthError(null);
                } else if (onBackToApp) {
                  onBackToApp();
                }
              }}
              className="min-h-[44px] min-w-[44px] -ml-1 rounded-xl flex items-center justify-center text-slate-600 hover:bg-slate-100 active:scale-[0.97] transition cursor-pointer shrink-0"
              title={displayedStudentId ? "മറ്റൊരു കുട്ടിയുടെ ഫലം തിരയുക" : "മദ്റസ ആപ്പിലേക്ക് മടങ്ങുക"}
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
          ) : (
            <div className="w-9 h-9 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
              <GraduationCap className="w-5 h-5" />
            </div>
          )}
          <div className="min-w-0">
            <h1 className="text-sm sm:text-base font-extrabold font-display text-slate-900 truncate leading-tight">
              {resultData.madrasaName || "പരീക്ഷാ ഫല പോർട്ടൽ"}
            </h1>
            <p className="text-[11px] text-slate-500 truncate">
              ഔദ്യോഗിക റിസൾട്ട് പോർട്ടൽ · {resultData.academicYear}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {activeStudent && isStudentUnlocked && displayedStudentId === activeStudent.studentId && activeStudent.status !== "withheld" && (
            <button
              type="button"
              onClick={handlePrintResult}
              className="min-h-[44px] px-3.5 bg-emerald-600 hover:bg-emerald-500 active:scale-[0.98] text-white rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer shadow-2xs shrink-0"
            >
              <Printer className="w-4 h-4" />
              <span>പ്രിന്റ്</span>
            </button>
          )}
        </div>
      </header>

      <div className={`${displayedStudentId ? "max-w-4xl" : "max-w-2xl"} w-full mx-auto px-3.5 sm:px-6 py-4 sm:py-6 space-y-5 flex-1 transition-all`}>
        {/* MADRASA BRANDING HERO HEADER (Clean Enterprise Light) */}
        {!displayedStudentId && (
          <div className="p-5 sm:p-6 rounded-3xl text-center space-y-2 bg-white border border-slate-200/90 text-slate-900 shadow-2xs">
            <p className="text-xs font-semibold text-emerald-700 inline-flex items-center justify-center gap-1.5">
              <GraduationCap className="w-4 h-4 text-emerald-600" />
              <span>{resultData.examTitle || "പരീക്ഷാ ഫലം 2026"}</span>
            </p>

            <h2 className="text-xl sm:text-2xl font-bold font-display tracking-tight text-slate-900">
              {resultData.madrasaName}
            </h2>

            <p className="text-xs text-slate-500 tabular-nums">
              {resultData.place && `${resultData.place} · `}
              {resultData.regNo && `രജി. നമ്പർ: ${resultData.regNo} · `}
              അധ്യയന വർഷം: {resultData.academicYear}
            </p>
          </div>
        )}

        {/* STEP 1, 2 & 3: PROGRESSIVE SELECTOR BASED ON SETTINGS */}
        {!displayedStudentId && (
          <div className="no-print p-4 sm:p-6 rounded-3xl space-y-4 bg-white border border-slate-200/90 shadow-2xs">
            {/* TOGGLE IF BOTH ARE ENABLED */}
            {canToggle && (
              <div className="flex bg-slate-100 p-1 rounded-2xl">
                <button
                  type="button"
                  onClick={() => setViewMode("live_search")}
                  className={`flex-1 min-h-[44px] text-xs font-bold rounded-xl transition cursor-pointer ${
                    viewMode === "live_search" ? "bg-emerald-600 text-white shadow-2xs" : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  തിരയുക (Search)
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode("dropdown")}
                  className={`flex-1 min-h-[44px] text-xs font-bold rounded-xl transition cursor-pointer ${
                    viewMode === "dropdown" ? "bg-emerald-600 text-white shadow-2xs" : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  ലിസ്റ്റ് (Dropdown)
                </button>
              </div>
            )}

            {isLoading ? (
              <div className="p-8 text-center space-y-3">
                <RefreshCw className="w-7 h-7 animate-spin text-emerald-600 mx-auto" />
                <p className="text-xs font-bold text-slate-600">പരീക്ഷാ ഫല വിവരങ്ങൾ ലോഡ് ചെയ്യുന്നു...</p>
              </div>
            ) : availableClassesWithResults.length === 0 ? (
              <div className="p-8 text-center space-y-3">
                <div className="w-12 h-12 bg-amber-50 text-amber-600 rounded-2xl flex items-center justify-center mx-auto border border-amber-200">
                  <Clock className="w-6 h-6" />
                </div>
                <h3 className="text-base font-extrabold font-display text-slate-900">
                  ഫലപ്രഖ്യാപനം ഉടൻ ലഭ്യമാകും
                </h3>
                <p className="text-xs text-slate-600 max-w-sm mx-auto leading-relaxed">
                  ഈ പരീക്ഷയുടെ ഫലങ്ങൾ തയ്യാറായി വരുന്നു. അധികം വൈകാതെ തന്നെ ഫലം ഇവിടെ പ്രസിദ്ധീകരിക്കുന്നതാണ്.
                </p>
              </div>
            ) : (
              <>
                <div className="space-y-4">
                  {/* 01. Select Class */}
                  <div className="space-y-1.5">
                    <label className="block text-xs font-bold text-slate-700">01. ക്ലാസ്സ് തിരഞ്ഞെടുക്കുക</label>
                    <select
                      value={selectedClass}
                      onChange={(e) => {
                        setSelectedClass(e.target.value);
                        setSelectedDivision("");
                        setSelectedStudentId("");
                        setStudentSearch("");
                        setEnteredPassword("");
                        setEnteredDob("");
                        setDisplayedStudentId(null);
                        setAuthenticatedStudentId(null);
                        setAuthError(null);
                      }}
                      className="w-full min-h-[44px] px-3.5 rounded-2xl font-bold text-sm bg-slate-50 border border-slate-200 focus:border-emerald-500 outline-none"
                    >
                      <option value="">-- ക്ലാസ്സ് തിരഞ്ഞെടുക്കുക --</option>
                      {availableClassesWithResults.map(cls => (
                        <option key={cls} value={cls}>{cls}</option>
                      ))}
                    </select>
                  </div>

                  {/* 02. Select Division (IF MULTIPLE DIVISIONS) */}
                  {selectedClass && hasMultipleDivisions && (
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between">
                        <label className="text-xs font-bold text-slate-700">02. ഡിവിഷൻ തിരഞ്ഞെടുക്കുക</label>
                        <span className="text-[11px] font-semibold text-emerald-700 tabular-nums">
                          {availableDivisionsForSelectedClass.length} ഡിവിഷനുകൾ
                        </span>
                      </div>
                      <select
                        value={selectedDivision}
                        onChange={(e) => {
                          setSelectedDivision(e.target.value);
                          setSelectedStudentId("");
                          setStudentSearch("");
                          setEnteredPassword("");
                          setEnteredDob("");
                          setDisplayedStudentId(null);
                          setAuthenticatedStudentId(null);
                          setAuthError(null);
                        }}
                        className="w-full min-h-[44px] px-3.5 rounded-2xl font-bold text-sm bg-slate-50 border border-slate-200 focus:border-emerald-500 outline-none"
                      >
                        <option value="">-- ഡിവിഷൻ തിരഞ്ഞെടുക്കുക --</option>
                        <option value="ALL">എല്ലാ ഡിവിഷനും (All Divisions)</option>
                        {availableDivisionsForSelectedClass.map(div => {
                          const count = (resultData.classes[selectedClass] || []).filter(st => {
                            const sDiv = getStudentEffectiveDivision(st);
                            const num = selectedClass.replace(/\D/g, "");
                            const isDivA = div === "A" || div === `${num}A`;
                            if (!sDiv) return isDivA;
                            return sDiv === div || (isDivA && (sDiv === "A" || sDiv === `${num}A`));
                          }).length;
                          return (
                            <option key={div} value={div}>
                              {formatDivisionOptionLabel(selectedClass, div)} {count > 0 ? `(${count} കുട്ടികൾ)` : ""}
                            </option>
                          );
                        })}
                      </select>
                    </div>
                  )}

                  {/* Select Student */}
                  {selectedClass && (!hasMultipleDivisions || selectedDivision) && (
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between">
                        <label className="text-xs font-bold text-slate-700">
                          {hasMultipleDivisions ? "03. കുട്ടിയുടെ പേര്" : "02. കുട്ടിയുടെ പേര്"}
                        </label>
                        <span className="text-[11px] font-semibold text-slate-500 tabular-nums">
                          {displayStudentsForClass.length} കുട്ടികൾ
                        </span>
                      </div>
                      {viewMode === "live_search" ? (
                        <div className="relative">
                          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                          <input
                            type="text"
                            value={studentSearch}
                            onChange={(e) => setStudentSearch(e.target.value)}
                            placeholder="പേര് അല്ലെങ്കിൽ അഡ്മിഷൻ നമ്പർ..."
                            className="w-full min-h-[44px] pl-10 pr-4 rounded-2xl font-bold text-sm bg-slate-50 border border-slate-200 focus:border-emerald-500 outline-none"
                          />
                        </div>
                      ) : (
                        <select
                          value={selectedStudentId}
                          onChange={(e) => {
                            setSelectedStudentId(e.target.value);
                            setEnteredPassword("");
                            setEnteredDob("");
                            setAuthError(null);
                          }}
                          className="w-full min-h-[44px] px-3.5 rounded-2xl font-bold text-sm bg-slate-50 border border-slate-200 focus:border-emerald-500 outline-none"
                        >
                          <option value="">-- കുട്ടിയുടെ പേര് --</option>
                          {displayStudentsForClass.map(st => {
                            const effDiv = getStudentEffectiveDivision(st);
                            return (
                              <option key={st.studentId} value={st.studentId}>
                                {st.admissionNumber} - {st.name} {selectedDivision === "ALL" && effDiv ? `(${effDiv})` : ""}
                              </option>
                            );
                          })}
                        </select>
                      )}
                    </div>
                  )}

                  {/* Informational Prompt if division selection is pending */}
                  {selectedClass && hasMultipleDivisions && !selectedDivision && (
                    <div className="p-3 rounded-2xl bg-amber-50 border border-amber-200 text-xs font-bold text-amber-800 text-center">
                      കുട്ടിയുടെ പേര് തിരഞ്ഞെടുക്കുന്നതിനായി മുകളിൽ ഡിവിഷൻ തിരഞ്ഞെടുക്കുക
                    </div>
                  )}

                  {/* Search Results for Live Search */}
                  {viewMode === "live_search" && selectedClass && (!hasMultipleDivisions || selectedDivision) && studentSearch && (
                    <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden divide-y divide-slate-100 max-h-64 overflow-y-auto">
                      {filteredStudents.length === 0 ? (
                        <div className="p-4 text-center text-xs font-bold text-slate-400">
                          കുട്ടികളെ കണ്ടെത്താനായില്ല
                        </div>
                      ) : (
                        filteredStudents.map(st => {
                          const effDiv = getStudentEffectiveDivision(st);
                          return (
                            <button
                              key={st.studentId}
                              type="button"
                              onClick={() => {
                                setSelectedStudentId(st.studentId);
                                setEnteredPassword("");
                                setEnteredDob("");
                                setAuthError(null);
                              }}
                              className={`w-full min-h-[48px] px-3.5 py-2.5 text-left text-sm font-bold flex items-center justify-between gap-2 transition cursor-pointer ${
                                selectedStudentId === st.studentId
                                  ? "bg-emerald-50 text-emerald-950"
                                  : "hover:bg-slate-50 text-slate-800"
                              }`}
                            >
                              <span className="truncate tabular-nums">{st.admissionNumber} · {st.name}</span>
                              {effDiv && (
                                <span className="text-[11px] font-semibold text-emerald-700 shrink-0">
                                  Div {effDiv}
                                </span>
                              )}
                            </button>
                          );
                        })
                      )}
                    </div>
                  )}
                </div>

                {/* ACTION BUTTON */}
                {selectedStudentId && !isSecurityRequired && !isResultLoading && (
                  <button
                    type="button"
                    onClick={() => handleFetchResult(selectedStudentId)}
                    className="w-full min-h-[48px] bg-emerald-600 hover:bg-emerald-500 active:scale-[0.98] text-white font-extrabold text-sm rounded-2xl transition cursor-pointer shadow-2xs"
                  >
                    റിസൾട്ട് കാണുക
                  </button>
                )}
              </>
            )}
          </div>
        )}

        {/* FAST SNAPPY LOADING */}
        {isResultLoading && (
          <div className="no-print p-8 rounded-3xl bg-white border border-slate-200/90 shadow-2xs text-center space-y-4 w-full text-slate-900">
            <div className="w-14 h-14 mx-auto flex items-center justify-center rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-600">
              <RefreshCw className="w-7 h-7 animate-spin" />
            </div>
            <div className="space-y-1">
              <h4 className="text-base font-extrabold font-display text-slate-900">
                പരീക്ഷാ ഫലം ലഭ്യമാക്കുന്നു...
              </h4>
              <p className="text-xs text-slate-500 font-semibold">
                വിദ്യാർത്ഥിയുടെ മാർക്ക് ഷീറ്റ് പരിശോധിക്കുന്നു
              </p>
            </div>
          </div>
        )}

        {/* STEP 3: SECURITY VERIFICATION (PASSWORD, DOB, CAPTCHA) */}
        {activeStudent && isSecurityRequired && !isStudentUnlocked && !displayedStudentId && (
          <div className="no-print p-5 sm:p-6 rounded-3xl w-full shadow-2xs space-y-4 border bg-white border-slate-200/90">
            <div className="flex items-center gap-3 border-b border-slate-100 pb-3.5">
              <div className="w-10 h-10 rounded-2xl bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center justify-center shrink-0">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h3 className="text-sm font-extrabold font-display text-slate-900">
                  സുരക്ഷാ പരിശോധന
                </h3>
                <p className="text-xs font-semibold text-slate-500 truncate tabular-nums">
                  {activeStudent.name} · Adm {activeStudent.admissionNumber}
                </p>
              </div>
            </div>

            <form onSubmit={handleVerifyStudentAccess} className="space-y-3.5">
              
              {/* CASE: INDIVIDUAL STUDENT PIN */}
              {accessMode === "student_pin" && (() => {
                const configuredPinSource = settings?.studentPinSource || "dob";
                const hasStudentCustomPin = Boolean(
                  activeStudent.customPin ||
                  (activeStudent.accessPin && String(activeStudent.accessPin).trim() !== "1234")
                );
                const pinSource = hasStudentCustomPin ? "custom_pin" : configuredPinSource;
                const pinInfo = getEffectiveStudentPinInfo(activeStudent, pinSource);
                const isCustomMode = pinSource === "custom_pin";
                const isDobMode = pinSource === "dob" && !isCustomMode;
                const labelText = isCustomMode
                  ? "കുട്ടിയുടെ പുതിയ സുരക്ഷാ PIN (Custom PIN):"
                  : pinSource === "aadhaar_last6"
                  ? "കുട്ടിയുടെ വ്യക്തിഗത PIN (ആധാർ അവസാന 6 അക്കം):"
                  : isDobMode
                  ? "കുട്ടിയുടെ ജനനത്തീയതി (Date of Birth):"
                  : pinSource === "adm_no"
                  ? "കുട്ടിയുടെ പാസ്‌വേഡ് (അഡ്മിഷൻ നമ്പർ):"
                  : "കുട്ടിയുടെ വ്യക്തിഗത PIN (ആധാർ അവസാന 4 അക്കം):";
                const placeholderText = isCustomMode
                  ? "സെറ്റ് ചെയ്ത കസ്റ്റം PIN നൽകുക..."
                  : pinSource === "aadhaar_last6"
                  ? "ആധാറിന്റെ അവസാന 6 അക്കം നൽകുക..."
                  : pinSource === "adm_no"
                  ? "അഡ്മിഷൻ നമ്പർ നൽകുക..."
                  : "ആധാറിന്റെ അവസാന 4 അക്കം നൽകുക...";

                return (
                  <div className="space-y-2">
                    <label className="block text-xs font-bold flex items-center gap-1.5 text-slate-800">
                      {isDobMode ? (
                        <Calendar className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                      ) : (
                        <KeyRound className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                      )}
                      <span>{labelText}</span>
                    </label>

                    {/* Alert when configured password field is blank for this student */}
                    {pinInfo.missingPrimaryField && (
                      <div className="p-3 rounded-xl border text-xs font-bold leading-relaxed bg-amber-50 border-amber-200 text-amber-900">
                        {pinInfo.fallbackHintMl}
                      </div>
                    )}

                    {isDobMode ? (
                      <input
                        type="date"
                        required
                        value={toDobDateInputValue(enteredPassword)}
                        onChange={(e) => {
                          const val = e.target.value;
                          setEnteredPassword(val ? formatDobReadable(val) : "");
                          setAuthError(null);
                        }}
                        className="w-full min-h-[46px] px-3.5 rounded-2xl text-sm outline-none border font-mono font-bold text-center cursor-pointer bg-slate-50 focus:bg-white border-slate-200 text-slate-900 focus:border-emerald-600 tabular-nums"
                      />
                    ) : (
                      <div className="relative">
                        <input
                          type={showPinText ? "text" : "password"}
                          inputMode={pinSource === "aadhaar_last4" || pinSource === "aadhaar_last6" ? "numeric" : "text"}
                          value={enteredPassword}
                          onChange={(e) => {
                            setEnteredPassword(e.target.value);
                            setAuthError(null);
                          }}
                          placeholder={placeholderText}
                          maxLength={20}
                          className="w-full min-h-[46px] pl-11 pr-11 rounded-2xl outline-none border font-mono tracking-widest text-center text-base font-bold bg-slate-50 focus:bg-white border-slate-200 text-slate-900 focus:border-emerald-600 tabular-nums"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPinText((p) => !p)}
                          aria-label={showPinText ? "PIN മറയ്ക്കുക" : "PIN കാണിക്കുക"}
                          className="min-h-[44px] min-w-[44px] absolute right-1 top-1/2 -translate-y-1/2 rounded-xl flex items-center justify-center text-slate-500 hover:bg-slate-200/70 cursor-pointer"
                        >
                          {showPinText ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                    )}

                    <p className="text-[11px] text-slate-500 leading-relaxed">
                      {pinInfo.fallbackHintMl}
                    </p>
                  </div>
                );
              })()}

              {/* CASE: PASSWORD */}
              {(accessMode === "password" || accessMode === "password_or_dob") && (
                <div>
                  <label className="block text-xs font-bold mb-1.5 flex items-center gap-1.5 text-slate-800">
                    <KeyRound className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    <span>മദ്റസ സെക്യൂരിറ്റി പാസ്‌വേഡ് / കോമൺ പിൻ:</span>
                  </label>
                  <div className="relative">
                    <input
                      type={showPinText ? "text" : "password"}
                      value={enteredPassword}
                      onChange={(e) => {
                        setEnteredPassword(e.target.value);
                        setAuthError(null);
                      }}
                      placeholder="പാസ്‌വേഡ് നൽകുക..."
                      className="w-full min-h-[46px] pl-3.5 pr-11 rounded-2xl text-sm outline-none border bg-slate-50 focus:bg-white border-slate-200 text-slate-900 focus:border-emerald-600"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPinText((p) => !p)}
                      aria-label={showPinText ? "പാസ്‌വേഡ് മറയ്ക്കുക" : "പാസ്‌വേഡ് കാണിക്കുക"}
                      className="min-h-[44px] min-w-[44px] absolute right-1 top-1/2 -translate-y-1/2 rounded-xl flex items-center justify-center text-slate-500 hover:bg-slate-200/70 cursor-pointer"
                    >
                      {showPinText ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
              )}

              {/* CASE: DOB */}
              {(accessMode === "dob" || accessMode === "password_or_dob") && (
                <div>
                  <label className="block text-xs font-bold mb-1.5 flex items-center gap-1.5 text-slate-800">
                    <Calendar className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    <span>കുട്ടിയുടെ ജനനത്തീയതി (Date of Birth):</span>
                  </label>
                  <input
                    type="date"
                    value={toDobDateInputValue(enteredDob)}
                    onChange={(e) => {
                      const val = e.target.value;
                      setEnteredDob(val ? formatDobReadable(val) : "");
                      setAuthError(null);
                    }}
                    className="w-full min-h-[46px] px-3.5 rounded-2xl text-sm outline-none border font-mono font-bold text-center cursor-pointer bg-slate-50 focus:bg-white border-slate-200 text-slate-900 focus:border-emerald-600 tabular-nums"
                  />
                </div>
              )}

              {/* CASE: CAPTCHA CODE */}
              {settings?.requireCaptcha && (
                <div>
                  <label className="block text-xs font-bold mb-1.5 text-slate-800">
                    ക്യാപ്‌ച കോഡ് ടൈപ്പ് ചെയ്യുക (Enter Captcha):
                  </label>
                  <div className="flex items-center gap-2">
                    <div className="min-h-[44px] px-4 flex items-center justify-center rounded-xl font-mono font-black text-lg tracking-widest select-none border bg-slate-100 border-slate-200 text-emerald-800 tabular-nums">
                      {captchaCode}
                    </div>
                    <button
                      type="button"
                      onClick={() => setCaptchaCode(getRandomCaptcha())}
                      className="min-h-[44px] min-w-[44px] rounded-xl transition cursor-pointer border bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-200 flex items-center justify-center shrink-0"
                      title="പുതിയ കോഡ് മാറ്റുക"
                    >
                      <RefreshCw className="w-4 h-4" />
                    </button>
                    <input
                      type="text"
                      value={enteredCaptcha}
                      onChange={(e) => setEnteredCaptcha(e.target.value)}
                      placeholder="കോഡ്..."
                      maxLength={4}
                      className="flex-1 min-h-[44px] px-3 rounded-xl font-mono font-bold text-center text-sm outline-none border uppercase bg-white border-slate-200 text-slate-900 focus:border-emerald-600"
                    />
                  </div>
                </div>
              )}

              {/* ERROR MESSAGE */}
              {authError && (
                <div className="p-2.5 bg-rose-50 border border-rose-300 rounded-xl text-rose-800 text-xs font-bold flex items-center gap-1.5">
                  <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
                  <span>{authError}</span>
                </div>
              )}

              <button
                type="submit"
                className="w-full min-h-[48px] bg-emerald-600 hover:bg-emerald-500 active:scale-[0.98] text-white font-extrabold rounded-2xl text-sm transition shadow-xs flex items-center justify-center gap-2 cursor-pointer"
              >
                <Unlock className="w-4 h-4" />
                <span>റിസൾട്ട് പരിശോധിക്കുക</span>
              </button>
            </form>
          </div>
        )}

        {/* STEP 4: RESULT DISPLAY AREA (ONLY IF SELECTED, UNLOCKED, AND FETCHED) */}
        {activeStudent && isStudentUnlocked && displayedStudentId === activeStudent.studentId && !isResultLoading ? (
          <div className="space-y-4">
            {/* ACTION BAR: SEARCH ANOTHER STUDENT */}
            <div className="no-print flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => {
                  setDisplayedStudentId(null);
                  setSelectedStudentId("");
                  setAuthenticatedStudentId(null);
                  setAuthError(null);
                }}
                className="min-h-[44px] px-4 bg-white hover:bg-slate-50 active:scale-[0.98] text-slate-800 rounded-2xl text-xs font-extrabold transition flex items-center gap-2 border border-slate-200 shadow-2xs cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4 text-emerald-600" />
                <span>മറ്റൊരു കുട്ടിയുടെ ഫലം തിരയുക</span>
              </button>
              {activeStudent.status !== "withheld" && (
                <button
                  type="button"
                  onClick={handlePrintResult}
                  className="sm:hidden min-h-[44px] px-4 bg-emerald-600 hover:bg-emerald-500 active:scale-[0.98] text-white rounded-2xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer"
                >
                  <Printer className="w-4 h-4" />
                  <span>പ്രിന്റ് ചെയ്യുക</span>
                </button>
              )}
            </div>


            {/* CASE A: RESULT WITHHELD BY MADRASA */}
            {activeStudent.status === "withheld" ? (
              <div className="bg-rose-50 border-2 border-rose-300 p-6 sm:p-8 rounded-3xl text-center space-y-4 shadow-xl animate-in zoom-in-95 text-rose-950">
                <div className="w-16 h-16 bg-rose-100 text-rose-700 rounded-full flex items-center justify-center mx-auto border border-rose-300">
                  <Lock className="w-8 h-8 text-rose-600" />
                </div>

                <div className="space-y-1">
                  <span className="text-xs uppercase tracking-wider font-extrabold text-rose-800">
                    ഔദ്യോഗിക അറിയിപ്പ് (OFFICIAL NOTICE)
                  </span>
                  <h3 className="text-xl sm:text-2xl font-black text-rose-900">
                    പരീക്ഷാ ഫലം തടഞ്ഞുവെച്ചിരിക്കുന്നു (Withheld)
                  </h3>
                  <p className="text-sm font-bold text-rose-800">
                    {activeStudent.name} (റോൾ / Adm: {activeStudent.admissionNumber}) • {activeStudent.classLevel}
                  </p>
                </div>

                {/* WITHHELD REASON */}
                <div className="p-4 bg-white border border-rose-200 rounded-2xl max-w-md mx-auto text-left space-y-1 shadow-sm">
                  <div className="text-[11px] font-bold text-rose-700 uppercase tracking-wider">
                    തടഞ്ഞുവെക്കാനുള്ള കാരണം (Reason):
                  </div>
                  <div className="text-xs text-slate-800 font-bold leading-relaxed">
                    {activeStudent.withheldReason || "ഫീസ് കുടിശ്ശിക - ദയവായി മദ്റസ ഓഫീസുമായി ബന്ധപ്പെടുക."}
                  </div>
                </div>

                <p className="text-xs text-slate-700 max-w-md mx-auto leading-relaxed">
                  പരീക്ഷാ ഫലം ലഭ്യമാക്കുന്നതിനായി രക്ഷിതാക്കൾ എത്രയും വേഗം താഴെ കാണുന്ന നമ്പറുകളിൽ മദ്റസ ഓഫീസുമായി ബന്ധപ്പെടേണ്ടതാണ്.
                </p>

                {/* CALL / WHATSAPP ACTION BUTTONS */}
                <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                  <a
                    href={`tel:${officePhone}`}
                    className="min-h-[44px] px-5 bg-slate-900 hover:bg-slate-800 text-white font-bold rounded-xl text-xs transition flex items-center gap-2 shadow-sm whitespace-nowrap"
                  >
                    <PhoneCall className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span>ഓഫീസിലേക്ക് വിളിക്കുക ({officePhone})</span>
                  </a>

                  <a
                    href={whatsappOfficeUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-h-[44px] px-5 bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold rounded-xl text-xs transition shadow-sm flex items-center gap-2 whitespace-nowrap"
                  >
                    <MessageCircle className="w-4 h-4 shrink-0" />
                    <span>വാട്സ്ആപ്പിൽ മെസ്സേജ് അയക്കുക</span>
                  </a>
                </div>
              </div>
            ) : (
              /* CASE B: RESULT PUBLISHED (MARKSHEET) */
              <div id="real-print-content" className="printable-paper-sheet bg-white text-slate-900 border border-slate-200 rounded-3xl p-6 sm:p-10 shadow-xl space-y-6 print:m-0 print:p-4 print:border-none print:shadow-none">
                
                {/* DIGITAL REPORT CARD HERO */}
                <div className="bg-emerald-50 border border-emerald-100 p-6 rounded-3xl text-center space-y-1 relative">
                  <div className="text-[11px] font-extrabold text-emerald-700 uppercase tracking-wider">
                    {resultData.examTitle || "പരീക്ഷാ ഫല രേഖ (MARKSHEET)"}
                  </div>
                  <h3 className="text-2xl sm:text-3xl font-black text-slate-900 font-display">
                    {resultData.madrasaName}
                  </h3>
                  <p className="text-xs text-slate-600 font-medium">
                    {resultData.place && `${resultData.place} • `}
                    {resultData.regNo && `Reg No: ${resultData.regNo} • `}
                    അധ്യയന വർഷം: {resultData.academicYear}
                  </p>
                </div>

                {/* STUDENT EVALUATION CALCULATION */}
                {(() => {
                  const displayMode = settings?.displayMode || "marks_and_grades";
                  const overallEval = calculateStudentOverallResult(activeStudent.subjectMarks || {}, settings, activeStudent.maxMarks, activeStudent.absentSubjects, activeStudent.classLevel, resultData?.term);
                  
                  // Handle direct pass/fail or direct grade overrides if present
                  let isPassed = overallEval.overallResult === "passed";
                  if (activeStudent.overallResult) {
                    isPassed = activeStudent.overallResult === "passed";
                  }

                  const failedList = overallEval.failedSubjects;

                  // Visibility settings
                  const showPercentage = settings?.showPercentage !== false;
                  const showTotalMarks = settings?.showTotalMarks !== false;
                  const showRank = !!settings?.showRank && activeStudent.rank !== undefined;
                  const attendanceFormatted = getFormattedAttendance(activeStudent);
                  const showAttendance = settings?.showAttendance !== false && !!attendanceFormatted;
                  const showSubjectTable = settings?.showSubjectMarks !== false;

                  return (
                    <>
                      {/* STUDENT PROFILE STRIP */}
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-slate-50 border border-slate-200 p-4 rounded-2xl text-xs">
                        <div>
                          <span className="text-slate-500 block text-[10px]">വിദ്യാർത്ഥിയുടെ പേര്:</span>
                          <span className="font-extrabold text-slate-900 text-sm">{activeStudent.name}</span>
                        </div>

                        <div>
                          <span className="text-slate-500 block text-[10px]">ക്ലാസ്സ് & ഡിവിഷൻ:</span>
                          <span className="font-extrabold text-slate-900 text-sm">{activeStudent.classLevel} {activeStudent.division && `(${activeStudent.division})`}</span>
                        </div>

                        <div>
                          <span className="text-slate-500 block text-[10px]">അഡ്മിഷൻ / റോൾ നമ്പർ:</span>
                          <span className="font-mono font-extrabold text-slate-900 text-sm">{activeStudent.admissionNumber}</span>
                        </div>

                        <div>
                          <span className="text-slate-500 block text-[11px]">പരീക്ഷാ ഫലം (Result):</span>
                          {isPassed ? (
                            <span className="inline-flex items-center gap-1.5 font-extrabold text-emerald-800 text-sm">
                              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                              <span>വിജയിച്ചു (PASSED)</span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1.5 font-extrabold text-rose-800 text-sm">
                              <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
                              <span>തോറ്റു (FAILED)</span>
                            </span>
                          )}
                        </div>

                        {/* ATTENDANCE DISPLAY */}
                        {showAttendance && (
                          <div>
                            <span className="text-slate-500 block text-[10px]">ഹാജർ നില (Attendance):</span>
                            <span className="font-bold text-sky-800 text-xs">{attendanceFormatted}</span>
                          </div>
                        )}

                        {/* RANK DISPLAY */}
                        {showRank && (
                          <div>
                            <span className="text-slate-500 block text-[10px]">ക്ലാസ്സ് റാങ്ക് (Rank):</span>
                            <span className="font-extrabold text-amber-700 text-sm">#{activeStudent.rank}</span>
                          </div>
                        )}
                      </div>

                      {/* NOTICE IF FAILED IN ANY SUBJECT */}
                      {!isPassed && failedList.length > 0 && showSubjectTable && displayMode !== "pass_fail_only" && (
                        <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-900 flex items-center gap-2">
                          <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
                          <span>
                            <strong>ശ്രദ്ധിക്കുക:</strong> {failedList.join(", ")} എന്നീ വിഷയങ്ങളിൽ നിശ്ചിത പാസ്സ് മാർക്ക് ലഭിക്കാത്തതിനാൽ പരീക്ഷ പാസ്സായിട്ടില്ല.
                          </span>
                        </div>
                      )}

                      {/* SUBJECT-WISE MARKS TABLE OR CLEAN OVERALL PASS/FAIL CARD */}
                      {showSubjectTable ? (
                        <div className="border border-slate-200 rounded-2xl overflow-hidden">
                          <table className="w-full text-left border-collapse text-xs sm:text-sm">
                            <thead>
                              <tr className="bg-slate-100 text-slate-700 font-bold border-b border-slate-200">
                                <th className="py-2.5 px-1.5 sm:px-3 w-8 sm:w-12 text-center">#</th>
                                <th className="py-2.5 px-2 sm:px-3">വിഷയം</th>

                                {displayMode === "marks_and_grades" && (
                                  <th className="py-2.5 px-2 sm:px-3 w-24 sm:w-32 text-center whitespace-nowrap">
                                    ലഭിച്ച മാർക്ക്
                                  </th>
                                )}

                                {displayMode === "pass_fail_only" ? (
                                  <th className="py-2.5 px-2 sm:px-3 w-24 sm:w-32 text-center whitespace-nowrap">
                                    ഫലം
                                  </th>
                                ) : (
                                  <th className="py-2.5 px-1.5 sm:px-3 w-14 sm:w-24 text-center whitespace-nowrap">
                                    ഗ്രേഡ്
                                  </th>
                                )}
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-200">
                              {Object.keys(activeStudent.subjectMarks || {}).map((sub, idx) => {
                                const mark = activeStudent.subjectMarks[sub];
                                const directGrade = activeStudent.subjectGrades?.[sub];
                                const directPass = activeStudent.subjectPassStatus?.[sub];
                                const isExplicitAbsent = Boolean(activeStudent.absentSubjects?.includes(sub));
                                const scoreEval = evaluateSubjectScore(mark, sub, settings, activeStudent.maxMarks, isExplicitAbsent, activeStudent.classLevel, resultData?.term);
                                const isAbsent = scoreEval.isAbsent;

                                const subjectPassed = directPass ? directPass === "pass" : (directGrade ? directGrade !== "F" : scoreEval.isPassed);

                                const resolved = resolveSubjectAssessment(sub, activeStudent.classLevel || "", resultData?.term, settings);
                                const compValues = resolved.components.map((comp, cIdx) => ({
                                  comp,
                                  val: getStudentComponentMarkValue(activeStudent, sub, comp, cIdx),
                                }));
                                const hasAnyCompVal = compValues.some((cv) => typeof cv.val === "number");
                                const showBreakdown =
                                  settings?.showSubMarksInReport !== false &&
                                  !isAbsent &&
                                  resolved.hasSplit &&
                                  hasAnyCompVal;

                                return (
                                  <tr key={sub} className={`hover:bg-slate-50/80 ${isAbsent ? (settings?.absentFail !== false ? "bg-rose-50/50" : "bg-amber-50/50") : !subjectPassed ? "bg-rose-50/40" : ""}`}>
                                    <td className="py-2.5 px-1.5 sm:px-3 text-center text-slate-500 font-mono tabular-nums">{idx + 1}</td>
                                    <td className="py-2.5 px-2 sm:px-3 font-bold text-slate-900 break-words">
                                      {sub}
                                    </td>

                                    {/* MARKS CELL (49/50 FORMAT) */}
                                    {displayMode === "marks_and_grades" && (
                                      <td className="py-2.5 px-2 sm:px-3 text-center font-mono font-extrabold text-slate-900 text-xs sm:text-sm tabular-nums whitespace-nowrap">
                                        {isAbsent ? (
                                          <span className={`px-2 py-0.5 rounded text-[11px] font-black tracking-wider ${
                                            settings?.absentFail !== false ? "bg-rose-100 text-rose-800" : "bg-amber-100 text-amber-900"
                                          }`}>
                                            ABS
                                          </span>
                                        ) : (
                                          <div>
                                            <div>
                                              {mark ?? "-"}
                                              <span className="text-slate-400 font-semibold text-[11px] sm:text-xs">/{scoreEval.maxMark}</span>
                                            </div>
                                            {showBreakdown && (
                                              <div className="text-[10px] font-medium text-slate-500 mt-0.5 tabular-nums leading-tight whitespace-normal">
                                                {compValues
                                                  .map((cv) => `${cv.comp.labelMl}: ${cv.val ?? 0}`)
                                                  .join(" + ")}
                                              </div>
                                            )}
                                          </div>
                                        )}
                                      </td>
                                    )}

                                    {/* GRADE OR PASS/FAIL ONLY CELL */}
                                    {displayMode === "pass_fail_only" ? (
                                      <td className="py-2.5 px-2 sm:px-3 text-center font-bold whitespace-nowrap">
                                        {isAbsent ? (
                                          <span className={settings?.absentFail !== false ? "text-rose-700" : "text-amber-700"}>
                                            ഹാജരായില്ല
                                          </span>
                                        ) : subjectPassed ? (
                                          <span className="text-emerald-700">വിജയിച്ചു</span>
                                        ) : (
                                          <span className="text-rose-700">തോറ്റു</span>
                                        )}
                                      </td>
                                    ) : (
                                      <td className={`py-2.5 px-1.5 sm:px-3 text-center font-extrabold text-xs sm:text-sm whitespace-nowrap ${
                                        !subjectPassed || isAbsent ? "text-rose-700" : "text-emerald-800"
                                      }`}>
                                        {directGrade || scoreEval.grade}
                                      </td>
                                    )}
                                  </tr>
                                );
                              })}
                            </tbody>
                            <tfoot>
                              <tr className="bg-slate-50 font-black border-t-2 border-slate-300 text-slate-900">
                                <td colSpan={2} className="py-2.5 px-2 sm:px-3 text-right">
                                  ആകെ ഫലം:
                                </td>

                                {displayMode === "marks_and_grades" && (
                                  <td className="py-2.5 px-2 sm:px-3 text-center font-mono tabular-nums whitespace-nowrap">
                                    {showTotalMarks ? (
                                      <span className="text-emerald-800 text-xs sm:text-sm">
                                        {overallEval.totalMarks}
                                        <span className="text-slate-400 font-semibold text-[11px] sm:text-xs">/{overallEval.maxTotalMarks}</span>
                                      </span>
                                    ) : "-"}
                                    <div className={`text-[10px] font-extrabold mt-0.5 ${isPassed ? "text-emerald-700" : "text-rose-700"}`}>
                                      {isPassed ? "വിജയിച്ചു" : "തോറ്റു"}
                                    </div>
                                  </td>
                                )}

                                {displayMode === "pass_fail_only" ? (
                                  <td className="py-2.5 px-2 sm:px-3 text-center whitespace-nowrap">
                                    {isPassed ? (
                                      <span className="font-extrabold text-emerald-800">വിജയിച്ചു</span>
                                    ) : (
                                      <span className="font-extrabold text-rose-800">തോറ്റു</span>
                                    )}
                                  </td>
                                ) : (
                                  <td className={`py-2.5 px-1.5 sm:px-3 text-center text-xs sm:text-sm whitespace-nowrap ${
                                    isPassed ? "text-emerald-800" : "text-rose-700"
                                  }`}>
                                    <div>{activeStudent.grade || overallEval.grade}</div>
                                    {displayMode === "grades_only" && (
                                      <div className={`text-[10px] font-extrabold mt-0.5 ${isPassed ? "text-emerald-700" : "text-rose-700"}`}>
                                        {isPassed ? "വിജയിച്ചു" : "തോറ്റു"}
                                      </div>
                                    )}
                                  </td>
                                )}
                              </tr>
                            </tfoot>
                          </table>
                        </div>
                      ) : (
                        /* CLEAN CARD VIEW WHEN SUBJECT TABLE IS HIDDEN (STRICT OVERALL PASS/FAIL ONLY) */
                        <div className={`p-8 rounded-3xl text-center space-y-4 border ${
                          isPassed 
                            ? "bg-emerald-50/70 border-emerald-300 text-emerald-950" 
                            : "bg-rose-50/70 border-rose-300 text-rose-950"
                        }`}>
                          <div className="space-y-1">
                            <span className="text-xs font-black uppercase tracking-widest text-slate-500 block">
                              വാർഷിക പരീക്ഷാ സമഗ്ര മൂല്യനിർണ്ണയം (OVERALL RESULT)
                            </span>
                            <div className={`text-3xl sm:text-4xl font-black ${isPassed ? "text-emerald-800" : "text-rose-800"}`}>
                              {isPassed ? "✓ വിജയിച്ചു (PASSED)" : "✕ തോറ്റു (FAILED)"}
                            </div>
                          </div>

                          <p className="text-xs sm:text-sm font-medium text-slate-700 max-w-md mx-auto leading-relaxed">
                            {isPassed 
                              ? "വിദ്യാർത്ഥി ഈ അധ്യയന വർഷത്തെ വാർഷിക പരീക്ഷ വിജയകരമായി പൂർത്തിയാക്കി അടുത്ത ക്ലാസിലേക്ക് യോഗ്യത നേടിയിരിക്കുന്നു."
                              : "വിദ്യാർത്ഥി നിശ്ചിത പരീക്ഷാ മാനദണ്ഡങ്ങൾ കൈവരിക്കാത്തതിനാൽ അടുത്ത ക്ലാസിലേക്ക് പ്രമോഷൻ ലഭിച്ചിട്ടില്ല."
                            }
                          </p>

                          {/* KEY STATS: ATTENDANCE & RANK (NO SUBJECT CLUTTER) */}
                          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                            {showAttendance && attendanceFormatted && (
                              <div className="px-4 py-2 bg-white rounded-2xl border border-slate-200 shadow-sm text-center">
                                <span className="text-[10px] text-slate-500 font-bold block uppercase">ഹാജർ നില (Attendance)</span>
                                <span className="text-sm font-black text-sky-800">{attendanceFormatted}</span>
                              </div>
                            )}

                            {showRank && activeStudent.rank && (
                              <div className="px-4 py-2 bg-white rounded-2xl border border-slate-200 shadow-sm text-center">
                                <span className="text-[10px] text-slate-500 font-bold block uppercase">ക്ലാസ്സ് റാങ്ക് (Class Rank)</span>
                                <span className="text-sm font-black text-amber-700">#{activeStudent.rank}</span>
                              </div>
                            )}
                          </div>
                        </div>
                      )}

                      {/* OVERALL PERFORMANCE SUMMARY BOXES (WHEN SUBJECT TABLE IS SHOWN AND NOT PASS_FAIL_ONLY) */}
                      {showSubjectTable && displayMode !== "pass_fail_only" && (
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                          {showPercentage && displayMode === "marks_and_grades" && (
                            <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-2xl text-center">
                              <span className="text-[10px] text-emerald-800 font-bold block uppercase">ശതമാനം (Percentage)</span>
                              <span className="text-xl font-black text-emerald-800 font-mono">
                                {overallEval.percentage}%
                              </span>
                            </div>
                          )}

                          <div className="p-3 bg-purple-50 border border-purple-200 rounded-2xl text-center">
                            <span className="text-[10px] text-purple-800 font-bold block uppercase">സമഗ്ര ഗ്രേഡ് (Overall Grade)</span>
                            <span className="text-base font-black text-purple-900">
                              {activeStudent.grade || overallEval.gradeMalayalam}
                            </span>
                          </div>

                          <div className="p-3 bg-slate-50 border border-slate-200 rounded-2xl text-center">
                            <span className="text-[10px] text-slate-600 font-bold block uppercase">തീയതി (Issued Date)</span>
                            <span className="text-xs font-bold text-slate-800">
                              {new Date().toLocaleDateString("en-IN", { dateStyle: "medium" })}
                            </span>
                          </div>
                        </div>
                      )}

                      {/* GRADE SYSTEM REFERENCE (ബോർഡ് ഗ്രേഡ് സൂചിക - OMITTED ENTIRELY IF PASS_FAIL_ONLY) */}
                      {displayMode !== "pass_fail_only" && (
                        <div className="pt-2">
                          <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-2xl text-[11px] text-slate-600 space-y-1.5">
                            <div className="font-bold text-slate-800 flex items-center justify-between gap-2">
                              <span>ഗ്രേഡ് മാനദണ്ഡം (Grading Scale):</span>
                              <span className="font-bold text-[11px] text-emerald-800">
                                D+ ഉം അതിനു മുകളിലും വിജയം
                              </span>
                            </div>
                            <div className="flex flex-wrap gap-x-3 gap-y-1 text-slate-700 tabular-nums">
                              {(settings?.gradeRules || OFFICIAL_BOARD_GRADE_RULES).map(gr => (
                                <span key={gr.id} className="inline-flex items-center gap-1 font-mono">
                                  <strong className={`font-black ${gr.isPass ? "text-slate-900" : "text-rose-700"}`}>{gr.grade}</strong>: {gr.minMark}-{gr.maxMark} ({gr.minPercentage}%)
                                </span>
                              ))}
                            </div>
                          </div>
                        </div>
                      )}
                    </>
                  );
                })()}

                {/* SIGNATURE & SEAL PLACEHOLDERS */}
                <div className="pt-8 flex items-center justify-between text-xs text-slate-600 border-t border-slate-200">
                  <div className="text-center space-y-8">
                    <div className="h-6"></div>
                    <div className="border-t border-slate-400 px-6 font-bold text-slate-800">ക്ലാസ് അദ്ധ്യാപകൻ</div>
                  </div>

                  <div className="text-center space-y-8">
                    <div className="h-6"></div>
                    <div className="border-t border-slate-400 px-6 font-bold text-slate-800">സദർ മുഅല്ലിം / പ്രിൻസിപ്പാൾ</div>
                  </div>
                </div>

              </div>
            )}
          </div>
        ) : null}



        {/* COMPLIANCE FOOTER & PRIVACY POLICY (GOOGLE ADSENSE REQUIREMENT) */}
        <div className="no-print pt-6 pb-2 text-center text-xs text-slate-500 space-y-2 border-t border-slate-200 mt-6">
          <div className="flex flex-wrap items-center justify-center gap-2 text-[11px] font-medium text-slate-600">
            <button
              type="button"
              onClick={() => setPrivacyModalTab("privacy")}
              className="min-h-[44px] px-2 hover:text-emerald-700 transition cursor-pointer hover:underline inline-flex items-center"
            >
              സ്വകാര്യതാ നയം (Privacy Policy)
            </button>
            <span aria-hidden="true">•</span>
            <button
              type="button"
              onClick={() => setPrivacyModalTab("adsense")}
              className="min-h-[44px] px-2 hover:text-emerald-700 transition cursor-pointer hover:underline inline-flex items-center"
            >
              Google AdSense & Cookies
            </button>
            <span aria-hidden="true">•</span>
            <button
              type="button"
              onClick={() => setPrivacyModalTab("terms")}
              className="min-h-[44px] px-2 hover:text-emerald-700 transition cursor-pointer hover:underline inline-flex items-center"
            >
              ഉപയോഗ നിബന്ധനകൾ (Terms)
            </button>
          </div>
          <p className="text-[11px] text-slate-500">
            © 2026 {resultData.madrasaName || "Madrasa Portal"}. Educational & Non-Profit Services.
          </p>
        </div>

        {/* PRIVACY & COMPLIANCE MODAL */}
        <PrivacyPolicyModal
          isOpen={Boolean(privacyModalTab)}
          defaultTab={privacyModalTab || "privacy"}
          onClose={() => setPrivacyModalTab(null)}
        />

      </div>
    </div>
  );
}
