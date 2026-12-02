import React, { useEffect, useRef, useState } from "react";
import { BrowserMultiFormatReader } from "@zxing/library";
import {
  QrCode,
  Camera,
  X,
  CheckCircle2,
  AlertTriangle,
  Search,
  RefreshCw,
  ShieldCheck,
} from "lucide-react";
import { useFest } from "../../context/MeeladFestContext";
import { FestProgram, FestStudent } from "../../types/meeladFest";
import { parseMeeladQrPayload } from "../../utils/meeladHubBridge";

export type MeeladScannerMode = "checkin" | "judge_verify";

interface MeeladQrScannerModalProps {
  isOpen: boolean;
  onClose: () => void;
  mode: MeeladScannerMode;
  stageId?: string;
  activeProgram?: FestProgram;
  onDetectedStudent?: (student: FestStudent) => void;
}

export const MeeladQrScannerModal: React.FC<MeeladQrScannerModalProps> = ({
  isOpen,
  onClose,
  mode,
  stageId,
  activeProgram,
  onDetectedStudent,
}) => {
  const {
    students,
    teams,
    categories,
    stages,
    checkInChestAcrossPrograms,
    markParticipantCheckedIn,
    showFestToast,
    isDark,
  } = useFest();

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const readerRef = useRef<BrowserMultiFormatReader | null>(null);
  const lastScannedRef = useRef<{ text: string; at: number }>({
    text: "",
    at: 0,
  });

  const [cameraError, setCameraError] = useState<string>("");
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState<string>("");
  const [manualChest, setManualChest] = useState<string>("");
  const [scanResult, setScanResult] = useState<{
    student: FestStudent;
    matchedPrograms: FestProgram[];
    codeLetter?: string;
    alreadyCheckedIn?: boolean;
  } | null>(null);

  const stopCamera = () => {
    try {
      readerRef.current?.reset();
    } catch {}
    if (videoRef.current && videoRef.current.srcObject) {
      const stream = videoRef.current.srcObject as MediaStream;
      stream.getTracks().forEach((track) => track.stop());
      videoRef.current.srcObject = null;
    }
  };

  const handlePayload = (rawText: string) => {
    const now = Date.now();
    if (
      lastScannedRef.current.text === rawText &&
      now - lastScannedRef.current.at < 2000
    ) {
      return;
    }
    lastScannedRef.current = { text: rawText, at: now };

    const parsed = parseMeeladQrPayload(rawText);
    if (!parsed.chestNo) {
      showFestToast("അസാധുവായ QR കോഡ് / ചെസ്റ്റ് നമ്പർ.", "amber");
      return;
    }

    const found = students.find((s) => s.chestNo === parsed.chestNo);
    if (!found) {
      showFestToast(
        `ചെസ്റ്റ് നമ്പർ #${parsed.chestNo} വിദ്യാർത്ഥിയെ കണ്ടെത്തിയില്ല.`,
        "rose"
      );
      return;
    }

    if (mode === "checkin") {
      if (activeProgram) {
        const pt = activeProgram.participants.find(
          (p) => p.studentId === found.id || p.chestNo === found.chestNo
        );
        if (!pt) {
          showFestToast(
            `${found.name} (#${found.chestNo}) ഈ പ്രോഗ്രാമിൽ രജിസ്റ്റർ ചെയ്തിട്ടില്ല.`,
            "amber"
          );
          setScanResult({ student: found, matchedPrograms: [] });
          return;
        }
        const alreadyCheckedIn = Boolean(pt.checkedInAt);
        markParticipantCheckedIn(
          activeProgram.id,
          found.id,
          "QR Green Room Scanner"
        );
        setScanResult({
          student: found,
          matchedPrograms: [activeProgram],
          codeLetter: pt.codeLetter,
          alreadyCheckedIn,
        });
        showFestToast(
          `${found.name} (#${found.chestNo}) ഗ്രീൻ റൂമിൽ റിപ്പോർട്ട് ചെയ്തു!`
        );
      } else {
        const res = checkInChestAcrossPrograms(
          found.chestNo,
          stageId,
          "QR Green Room Scanner"
        );
        setScanResult({
          student: found,
          matchedPrograms: res.matchedPrograms,
        });
        if (res.matchedPrograms.length > 0) {
          showFestToast(
            `${found.name} (#${found.chestNo}) — ${res.matchedPrograms.length} പ്രോഗ്രാമുകളിൽ ചെക്ക്-ഇൻ ചെയ്തു!`
          );
        } else {
          showFestToast(
            `${found.name}-ന് സജീവമായ പ്രോഗ്രാമുകളൊന്നും കണ്ടെത്തിയില്ല.`,
            "amber"
          );
        }
      }
      onDetectedStudent?.(found);
    } else {
      // judge_verify mode
      const pt = activeProgram?.participants.find(
        (p) => p.studentId === found.id || p.chestNo === found.chestNo
      );
      setScanResult({
        student: found,
        matchedPrograms: activeProgram ? [activeProgram] : [],
        codeLetter: pt?.codeLetter,
      });
      onDetectedStudent?.(found);
      showFestToast(
        pt?.codeLetter
          ? `വിദ്യാർത്ഥി സ്ഥിരീകരിച്ചു: ${found.name} · കോഡ് ലെറ്റർ ${pt.codeLetter}`
          : `വിദ്യാർത്ഥിയെ കണ്ടെത്തി: ${found.name} (#${found.chestNo})`
      );
    }
  };

  useEffect(() => {
    if (!isOpen) {
      stopCamera();
      setScanResult(null);
      setCameraError("");
      return;
    }

    let cancelled = false;
    const reader = new BrowserMultiFormatReader();
    readerRef.current = reader;

    const startScanner = async () => {
      try {
        setCameraError("");
        const videoDevices = await reader.listVideoInputDevices();
        if (cancelled) return;
        setDevices(videoDevices);

        const backCamera =
          videoDevices.find((d) =>
            /back|rear|environment/i.test(d.label || "")
          ) || videoDevices[videoDevices.length - 1];
        const targetId = selectedDeviceId || backCamera?.deviceId || "";
        if (!selectedDeviceId && targetId) {
          setSelectedDeviceId(targetId);
        }

        if (videoRef.current) {
          await reader.decodeFromVideoDevice(
            targetId || null,
            videoRef.current,
            (result) => {
              if (result && !cancelled) {
                handlePayload(result.getText());
              }
            }
          );
        }
      } catch (err: any) {
        if (!cancelled) {
          setCameraError(
            "ക്യാമറ തുറക്കാനായില്ല. ബ്രൗസറിൽ ക്യാമറ പെർമിഷൻ നൽകുകയോ താഴെ ചെസ്റ്റ് നമ്പർ ടൈപ്പ് ചെയ്യുകയോ ചെയ്യാം."
          );
        }
      }
    };

    startScanner();

    return () => {
      cancelled = true;
      stopCamera();
    };
  }, [isOpen, selectedDeviceId]);

  if (!isOpen) return null;

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = manualChest.trim();
    if (!cleaned) return;
    handlePayload(cleaned);
    setManualChest("");
  };

  const scannedTeam = scanResult
    ? teams.find((t) => t.id === scanResult.student.teamId)
    : null;
  const scannedCat = scanResult
    ? categories.find((c) => c.id === scanResult.student.categoryId)
    : null;
  const targetStageName = stageId
    ? stages.find((s) => s.id === stageId)?.name
    : undefined;

  return (
    <div
      className="fixed inset-0 z-[130] bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`w-full max-w-lg rounded-3xl border shadow-2xl overflow-hidden flex flex-col max-h-[90vh] ${
          isDark
            ? "bg-slate-900 border-slate-800 text-white"
            : "bg-white border-slate-200 text-slate-900"
        }`}
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 flex items-center justify-center shrink-0">
              <QrCode className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="font-extrabold text-sm sm:text-base truncate">
                {mode === "checkin"
                  ? "QR ഗ്രീൻ റൂം & സ്റ്റേജ് ചെക്ക്-ഇൻ"
                  : "QR ജഡ്ജ് കോഡ് വെരിഫിക്കേഷൻ"}
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                {activeProgram
                  ? `${activeProgram.code} · ${activeProgram.name}`
                  : targetStageName
                  ? `വേദി: ${targetStageName}`
                  : "കുട്ടിയുടെ ചെസ്റ്റ് കാർഡിലെ QR കോഡ് സ്കാൻ ചെയ്യുക"}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto space-y-4">
          {/* Camera Viewfinder */}
          <div className="relative rounded-2xl overflow-hidden bg-slate-950 border border-slate-800 aspect-[4/3] flex items-center justify-center">
            <video
              ref={videoRef}
              className="w-full h-full object-cover"
              muted
              playsInline
            />
            {/* Scan Reticle */}
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
              <div className="w-44 h-44 rounded-2xl border-2 border-emerald-400/90 shadow-[0_0_0_9999px_rgba(2,6,23,0.35)]" />
            </div>
            <div className="absolute top-2.5 left-2.5 px-2.5 py-1 rounded-lg bg-slate-900/85 text-emerald-300 text-[10px] font-bold flex items-center gap-1.5">
              <Camera className="w-3.5 h-3.5" />
              <span>ലൈവ് QR സ്കാനർ</span>
            </div>
            {devices.length > 1 && (
              <select
                value={selectedDeviceId}
                onChange={(e) => setSelectedDeviceId(e.target.value)}
                className="absolute top-2.5 right-2.5 px-2 py-1 rounded-lg bg-slate-900/90 text-white text-[10px] font-bold border border-slate-700 max-w-[140px]"
              >
                {devices.map((d, idx) => (
                  <option key={d.deviceId || idx} value={d.deviceId}>
                    {d.label || `Camera ${idx + 1}`}
                  </option>
                ))}
              </select>
            )}
            {cameraError && (
              <div className="absolute inset-0 bg-slate-950/90 p-5 flex flex-col items-center justify-center text-center space-y-2">
                <AlertTriangle className="w-8 h-8 text-amber-400" />
                <p className="text-xs text-slate-300 leading-relaxed max-w-xs">
                  {cameraError}
                </p>
              </div>
            )}
          </div>

          {/* Manual Chest Number Fallback */}
          <form onSubmit={handleManualSubmit} className="flex gap-2">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                inputMode="numeric"
                value={manualChest}
                onChange={(e) => setManualChest(e.target.value)}
                placeholder="ചെസ്റ്റ് നമ്പർ ടൈപ്പ് ചെയ്യുക (ഉദാ: 1001)..."
                className={`w-full pl-9 pr-3 py-2.5 rounded-xl border text-xs font-bold focus:outline-hidden focus:ring-2 focus:ring-emerald-500 ${
                  isDark
                    ? "bg-slate-800 border-slate-700 text-white"
                    : "bg-slate-50 border-slate-300 text-slate-900"
                }`}
              />
            </div>
            <button
              type="submit"
              className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer shrink-0"
            >
              {mode === "checkin" ? "ചെക്ക്-ഇൻ" : "കണ്ടെത്തുക"}
            </button>
          </form>

          {/* Latest Scan Result Card */}
          {scanResult && (
            <div
              className={`p-4 rounded-2xl border space-y-2.5 animate-in fade-in duration-150 ${
                scanResult.matchedPrograms.length > 0 || mode === "judge_verify"
                  ? "bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800"
                  : "bg-amber-50/70 dark:bg-amber-950/30 border-amber-200 dark:border-amber-800"
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white font-mono font-extrabold text-sm flex items-center justify-center shrink-0 tabular-nums">
                    #{scanResult.student.chestNo}
                  </div>
                  <div className="min-w-0">
                    <h4 className="font-extrabold text-sm truncate">
                      {scanResult.student.name}
                    </h4>
                    <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-600 dark:text-slate-300">
                      {scannedTeam && (
                        <span
                          className="font-bold"
                          style={{ color: scannedTeam.color }}
                        >
                          {scannedTeam.name}
                        </span>
                      )}
                      <span>·</span>
                      <span>{scannedCat?.name || `Class ${scanResult.student.classNumber}`}</span>
                    </div>
                  </div>
                </div>

                {scanResult.codeLetter && (
                  <div className="px-3 py-1.5 rounded-xl bg-slate-900 text-amber-300 font-mono font-black text-sm shrink-0 flex items-center gap-1">
                    <ShieldCheck className="w-4 h-4" />
                    <span>Code {scanResult.codeLetter}</span>
                  </div>
                )}
              </div>

              {mode === "checkin" && (
                <div className="pt-2 border-t border-emerald-200/60 dark:border-emerald-800/60 space-y-1">
                  {scanResult.matchedPrograms.length > 0 ? (
                    <>
                      <div className="text-[11px] font-bold text-emerald-700 dark:text-emerald-300 flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>
                          {scanResult.alreadyCheckedIn
                            ? "നേരത്തെ റിപ്പോർട്ട് ചെയ്തിട്ടുണ്ട്:"
                            : "ഗ്രീൻ റൂം റിപ്പോർട്ടിംഗ് പൂർത്തിയായി:"}
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-1.5 pt-0.5">
                        {scanResult.matchedPrograms.map((p) => (
                          <span
                            key={p.id}
                            className="px-2 py-0.5 rounded-lg bg-white dark:bg-slate-800 border border-emerald-200 dark:border-emerald-700 text-[11px] font-bold"
                          >
                            {p.code} {p.name}
                          </span>
                        ))}
                      </div>
                    </>
                  ) : (
                    <p className="text-[11px] font-bold text-amber-700 dark:text-amber-300">
                      ഈ വേദിയിൽ/പ്രോഗ്രാമിൽ നിലവിൽ റിപ്പോർട്ട് ചെയ്യേണ്ട ഇനങ്ങൾ ഇല്ല.
                    </p>
                  )}
                </div>
              )}

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => setScanResult(null)}
                  className="text-[11px] font-bold text-emerald-700 dark:text-emerald-400 flex items-center gap-1 hover:underline cursor-pointer"
                >
                  <RefreshCw className="w-3 h-3" />
                  <span>അടുത്തത് സ്കാൻ ചെയ്യാം</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
