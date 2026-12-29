import React, { useEffect, useState } from "react";
import {
  AlertCircle,
  ExternalLink,
  Megaphone,
  Plus,
  RefreshCw,
  Save,
  Trash2,
} from "lucide-react";
import { doc, getDoc, setDoc } from "firebase/firestore";
import { db } from "../../firebase";
import { getSuperAdminAuthHeaders } from "../../utils/adminAuthHeaders";
import { SavingButtonContent } from "../SavingProgressLabel";

interface AdsConfigData {
  adsEnabled: boolean;
  adMode: "hybrid" | "sponsors_only" | "adsense_only";
  adsensePublisherId: string;
  adsenseSlots: {
    bannerTop: string;
    bannerBottom: string;
    printInterstitial: string;
  };
  printInterstitialSeconds: number;
}

interface SponsorAdItem {
  id: string;
  title: string;
  description?: string;
  imageUrl?: string;
  targetUrl?: string;
  active: boolean;
  impressions?: number;
  clicks?: number;
}

interface AdsManagementPanelProps {
  onShowToast: (text: string, type?: "success" | "error") => void;
  onDirtyChange?: (dirty: boolean) => void;
  onRequestConfirm?: (title: string, message: string, onConfirm: () => void) => void;
}

const DEFAULT_ADS_CONFIG: AdsConfigData = {
  adsEnabled: true,
  adMode: "hybrid",
  adsensePublisherId: "",
  adsenseSlots: { bannerTop: "", bannerBottom: "", printInterstitial: "" },
  printInterstitialSeconds: 3,
};

export default function AdsManagementPanel({
  onShowToast,
  onDirtyChange,
  onRequestConfirm,
}: AdsManagementPanelProps) {
  const [config, setConfig] = useState<AdsConfigData>(DEFAULT_ADS_CONFIG);
  const [sponsors, setSponsors] = useState<SponsorAdItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [isDirty, setIsDirty] = useState(false);

  const [newSponsorTitle, setNewSponsorTitle] = useState("");
  const [newSponsorUrl, setNewSponsorUrl] = useState("");
  const [newSponsorDesc, setNewSponsorDesc] = useState("");

  useEffect(() => {
    onDirtyChange?.(isDirty);
  }, [isDirty, onDirtyChange]);

  const loadAdsData = async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const snap = await getDoc(doc(db, "system_settings", "ads_config"));
      if (snap.exists()) {
        const data = snap.data() as { config?: Partial<AdsConfigData>; sponsors?: SponsorAdItem[] };
        setConfig({
          ...DEFAULT_ADS_CONFIG,
          ...(data.config || {}),
          adsenseSlots: {
            ...DEFAULT_ADS_CONFIG.adsenseSlots,
            ...(data.config?.adsenseSlots || {}),
          },
        });
        setSponsors(Array.isArray(data.sponsors) ? data.sponsors : []);
      } else {
        setConfig(DEFAULT_ADS_CONFIG);
        setSponsors([]);
      }
      setIsDirty(false);
    } catch (err: any) {
      setLoadError(err?.message || "പരസ്യ ക്രമീകരണങ്ങൾ ലോഡ് ചെയ്യാനായില്ല.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadAdsData();
  }, []);

  const handleSaveAll = async () => {
    setIsSaving(true);
    try {
      const cleanPayload = JSON.parse(
        JSON.stringify({
          config,
          sponsors: sponsors.map(({ impressions, clicks, ...rest }) => rest),
          updatedAt: new Date().toISOString(),
        })
      );
      await setDoc(doc(db, "system_settings", "ads_config"), cleanPayload, { merge: true });
      setIsDirty(false);
      onShowToast("പരസ്യ ക്രമീകരണങ്ങൾ Firestore-ൽ സേവ് ചെയ്തു.", "success");
    } catch (err: any) {
      onShowToast(`സേവ് ചെയ്യാനായില്ല: ${err?.message || "Error"}`, "error");
    } finally {
      setIsSaving(false);
    }
  };

  const handleAddSponsor = () => {
    const cleanTitle = newSponsorTitle.trim();
    if (!cleanTitle) {
      onShowToast("സ്പോൺസറുടെ പേര് നൽകുക.", "error");
      return;
    }
    const cleanUrl = newSponsorUrl.trim();
    if (cleanUrl && !/^https?:\/\//i.test(cleanUrl)) {
      onShowToast("ലിങ്ക് http:// അല്ലെങ്കിൽ https:// ഉപയോഗിച്ച് തുടങ്ങണം.", "error");
      return;
    }
    const next: SponsorAdItem = {
      id: `sp_${Date.now()}`,
      title: cleanTitle,
      description: newSponsorDesc.trim(),
      targetUrl: cleanUrl,
      active: true,
      impressions: 0,
      clicks: 0,
    };
    setSponsors((prev) => [next, ...prev]);
    setNewSponsorTitle("");
    setNewSponsorUrl("");
    setNewSponsorDesc("");
    setIsDirty(true);
  };

  const handleDeleteSponsor = (sp: SponsorAdItem) => {
    const removeFn = () => {
      setSponsors((prev) => prev.filter((item) => item.id !== sp.id));
      setIsDirty(true);
    };
    if (onRequestConfirm) {
      onRequestConfirm(
        "സ്പോൺസറെ നീക്കം ചെയ്യണോ?",
        `"${sp.title}" എന്ന സ്പോൺസർ പരസ്യം നീക്കം ചെയ്യണോ? മാറ്റം സേവ് ചെയ്യുന്നതുവരെ സ്ഥിരമാകില്ല.`,
        removeFn
      );
    } else {
      removeFn();
    }
  };

  return (
    <div className="space-y-5">
      <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-4">
          <div className="space-y-1">
            <h3 className="font-bold text-lg text-slate-900 flex items-center gap-2">
              <Megaphone className="w-5 h-5 text-emerald-700 shrink-0" />
              <span>പരസ്യങ്ങളും സ്പോൺസർ മാനേജ്മെന്റും</span>
            </h3>
            <p className="text-xs text-slate-500">
              സ്പോൺസർ ബാനറുകൾ, ഗൂഗിൾ ആഡ്‌സെൻസ് സ്ലോട്ടുകൾ, ഇംപ്രഷൻ/ക്ലിക്ക് കണക്കുകൾ എന്നിവ നിയന്ത്രിക്കാം.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={loadAdsData}
              disabled={loading}
              className="min-h-[44px] px-4 bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 font-bold rounded-xl text-xs transition flex items-center gap-1.5 cursor-pointer disabled:opacity-50 whitespace-nowrap"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
              <span>പുതുക്കുക</span>
            </button>
            <button
              type="button"
              onClick={handleSaveAll}
              disabled={isSaving || loading || Boolean(loadError)}
              className={`min-h-[44px] px-5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl text-xs transition flex items-center gap-1.5 cursor-pointer disabled:opacity-50 whitespace-nowrap ${
                isDirty ? "ring-2 ring-amber-400" : ""
              }`}
            >
              <SavingButtonContent
                isSaving={isSaving}
                savingLabel="സേവ് ചെയ്യുന്നു..."
                idleLabel={isDirty ? "മാറ്റങ്ങൾ സേവ് ചെയ്യുക *" : "സേവ് ചെയ്യുക"}
                icon={<Save className="w-4 h-4 shrink-0" />}
              />
            </button>
          </div>
        </div>

        {isDirty && (
          <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-xs font-semibold text-amber-900">
            സേവ് ചെയ്യാത്ത മാറ്റങ്ങൾ ഉണ്ട് — സെർവറിൽ സൂക്ഷിക്കാൻ &ldquo;മാറ്റങ്ങൾ സേവ് ചെയ്യുക&rdquo; അമർത്തുക.
          </div>
        )}

        {loadError && (
          <div className="p-4 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-800 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 font-semibold">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>പരസ്യ ഡാറ്റ ലോഡ് ചെയ്യാനായില്ല: {loadError}</span>
            </div>
            <button
              type="button"
              onClick={loadAdsData}
              className="min-h-[40px] px-3.5 bg-white border border-rose-300 text-rose-800 rounded-lg font-bold cursor-pointer hover:bg-rose-100"
            >
              വീണ്ടും ശ്രമിക്കുക
            </button>
          </div>
        )}

        {loading && !loadError ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="h-36 bg-slate-100 rounded-2xl animate-pulse" />
            <div className="h-36 bg-slate-100 rounded-2xl animate-pulse" />
          </div>
        ) : (
          <>
            {/* Global Ads Configuration */}
            <div className="bg-slate-50 border border-slate-200 p-4 sm:p-5 rounded-2xl space-y-4 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h4 className="font-bold text-sm text-slate-900">പൊതു പരസ്യ ക്രമീകരണം</h4>
                <label htmlFor="ads-enabled-toggle" className="inline-flex items-center gap-2 font-bold text-slate-800 cursor-pointer min-h-[44px] px-2">
                  <input
                    id="ads-enabled-toggle"
                    type="checkbox"
                    checked={config.adsEnabled}
                    onChange={(e) => {
                      setConfig((c) => ({ ...c, adsEnabled: e.target.checked }));
                      setIsDirty(true);
                    }}
                    className="w-4 h-4 accent-emerald-600 cursor-pointer"
                  />
                  <span>പരസ്യങ്ങൾ സജീവമാക്കുക</span>
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label htmlFor="ads-mode-select" className="block font-bold text-slate-700 mb-1">
                    മോഡ് (Ad Mode)
                  </label>
                  <select
                    id="ads-mode-select"
                    value={config.adMode}
                    onChange={(e) => {
                      setConfig((c) => ({ ...c, adMode: e.target.value as AdsConfigData["adMode"] }));
                      setIsDirty(true);
                    }}
                    className="w-full min-h-[44px] bg-white border border-slate-200 px-3 rounded-xl font-bold text-slate-900 outline-none focus:ring-2 focus:ring-emerald-500"
                  >
                    <option value="hybrid">ഹൈബ്രിഡ് (Sponsors + AdSense)</option>
                    <option value="sponsors_only">സ്പോൺസർ പരസ്യങ്ങൾ മാത്രം</option>
                    <option value="adsense_only">AdSense മാത്രം</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="ads-pub-id" className="block font-bold text-slate-700 mb-1">
                    AdSense Publisher ID
                  </label>
                  <input
                    id="ads-pub-id"
                    type="text"
                    value={config.adsensePublisherId || ""}
                    onChange={(e) => {
                      setConfig((c) => ({ ...c, adsensePublisherId: e.target.value }));
                      setIsDirty(true);
                    }}
                    placeholder="ca-pub-..."
                    className="w-full min-h-[44px] bg-white border border-slate-200 px-3 rounded-xl font-mono text-slate-900 outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>

                <div>
                  <label htmlFor="ads-interstitial-sec" className="block font-bold text-slate-700 mb-1">
                    പ്രിന്റ് കാത്തിരിപ്പ് സമയം (സെക്കന്റ്)
                  </label>
                  <input
                    id="ads-interstitial-sec"
                    type="number"
                    min={0}
                    max={15}
                    value={config.printInterstitialSeconds}
                    onChange={(e) => {
                      setConfig((c) => ({ ...c, printInterstitialSeconds: Math.max(0, Math.min(15, Number(e.target.value) || 0)) }));
                      setIsDirty(true);
                    }}
                    className="w-full min-h-[44px] bg-white border border-slate-200 px-3 rounded-xl font-mono tabular-nums font-bold text-slate-900 outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-slate-200">
                <div>
                  <label htmlFor="ads-slot-top" className="block font-bold text-slate-700 mb-1">
                    AdSense Slot: Banner Top
                  </label>
                  <input
                    id="ads-slot-top"
                    type="text"
                    value={config.adsenseSlots?.bannerTop || ""}
                    onChange={(e) => {
                      setConfig((c) => ({
                        ...c,
                        adsenseSlots: { ...c.adsenseSlots, bannerTop: e.target.value },
                      }));
                      setIsDirty(true);
                    }}
                    placeholder="Slot ID"
                    className="w-full min-h-[44px] bg-white border border-slate-200 px-3 rounded-xl font-mono text-slate-900 outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
                <div>
                  <label htmlFor="ads-slot-bottom" className="block font-bold text-slate-700 mb-1">
                    AdSense Slot: Banner Bottom
                  </label>
                  <input
                    id="ads-slot-bottom"
                    type="text"
                    value={config.adsenseSlots?.bannerBottom || ""}
                    onChange={(e) => {
                      setConfig((c) => ({
                        ...c,
                        adsenseSlots: { ...c.adsenseSlots, bannerBottom: e.target.value },
                      }));
                      setIsDirty(true);
                    }}
                    placeholder="Slot ID"
                    className="w-full min-h-[44px] bg-white border border-slate-200 px-3 rounded-xl font-mono text-slate-900 outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
                <div>
                  <label htmlFor="ads-slot-print" className="block font-bold text-slate-700 mb-1">
                    AdSense Slot: Print Interstitial
                  </label>
                  <input
                    id="ads-slot-print"
                    type="text"
                    value={config.adsenseSlots?.printInterstitial || ""}
                    onChange={(e) => {
                      setConfig((c) => ({
                        ...c,
                        adsenseSlots: { ...c.adsenseSlots, printInterstitial: e.target.value },
                      }));
                      setIsDirty(true);
                    }}
                    placeholder="Slot ID"
                    className="w-full min-h-[44px] bg-white border border-slate-200 px-3 rounded-xl font-mono text-slate-900 outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
              </div>
            </div>

            {/* Add Sponsor Form */}
            <div className="bg-slate-50 border border-slate-200 p-4 sm:p-5 rounded-2xl space-y-3 text-xs">
              <h4 className="font-bold text-sm text-slate-900">പുതിയ സ്പോൺസർ ചേർക്കുക</h4>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label htmlFor="new-sponsor-title" className="block font-bold text-slate-700 mb-1">
                    പേര് / തലക്കെട്ട് *
                  </label>
                  <input
                    id="new-sponsor-title"
                    type="text"
                    value={newSponsorTitle}
                    onChange={(e) => setNewSponsorTitle(e.target.value)}
                    placeholder="ഉദാ: അൽ-അമീൻ ബുക്ക് സ്റ്റാൾ"
                    className="w-full min-h-[44px] bg-white border border-slate-200 px-3 rounded-xl text-slate-900 outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
                <div>
                  <label htmlFor="new-sponsor-url" className="block font-bold text-slate-700 mb-1">
                    വെബ്സൈറ്റ് / WhatsApp ലിങ്ക്
                  </label>
                  <input
                    id="new-sponsor-url"
                    type="url"
                    value={newSponsorUrl}
                    onChange={(e) => setNewSponsorUrl(e.target.value)}
                    placeholder="https://..."
                    className="w-full min-h-[44px] bg-white border border-slate-200 px-3 rounded-xl font-mono text-slate-900 outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
                <div>
                  <label htmlFor="new-sponsor-desc" className="block font-bold text-slate-700 mb-1">
                    ചെറിയ കുറിപ്പ്
                  </label>
                  <input
                    id="new-sponsor-desc"
                    type="text"
                    value={newSponsorDesc}
                    onChange={(e) => setNewSponsorDesc(e.target.value)}
                    placeholder="സവിശേഷതകൾ അല്ലെങ്കിൽ ഓഫർ"
                    className="w-full min-h-[44px] bg-white border border-slate-200 px-3 rounded-xl text-slate-900 outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
              </div>
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={handleAddSponsor}
                  className="min-h-[44px] px-4 bg-slate-900 hover:bg-slate-800 text-white font-bold rounded-xl text-xs transition flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>ലിസ്റ്റിലേക്ക് ചേർക്കുക</span>
                </button>
              </div>
            </div>

            {/* Sponsors List */}
            <div className="space-y-3">
              <div className="flex items-center justify-between text-xs">
                <h4 className="font-bold text-sm text-slate-900">സ്പോൺസർ പട്ടിക</h4>
                <span className="font-mono tabular-nums text-slate-500">{sponsors.length} സ്പോൺസർമാർ</span>
              </div>

              {sponsors.length === 0 ? (
                <div className="p-8 text-center bg-slate-50 border border-slate-200 rounded-2xl text-xs text-slate-500">
                  നിലവിൽ സ്പോൺസർ പരസ്യങ്ങൾ ഒന്നും ചേർത്തിട്ടില്ല.
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {sponsors.map((sp) => (
                    <div key={sp.id} className="bg-white border border-slate-200 p-4 rounded-2xl flex flex-col justify-between gap-3 text-xs">
                      <div className="space-y-1 min-w-0">
                        <div className="flex items-start justify-between gap-2">
                          <h5 className="font-bold text-sm text-slate-900 truncate">{sp.title}</h5>
                          <label className="inline-flex items-center gap-1.5 font-semibold text-slate-700 cursor-pointer shrink-0">
                            <input
                              type="checkbox"
                              checked={sp.active !== false}
                              onChange={(e) => {
                                const checked = e.target.checked;
                                setSponsors((prev) =>
                                  prev.map((item) => (item.id === sp.id ? { ...item, active: checked } : item))
                                );
                                setIsDirty(true);
                              }}
                              className="w-4 h-4 accent-emerald-600 cursor-pointer"
                            />
                            <span>{sp.active !== false ? "സജീവം" : "നിർത്തിവച്ചു"}</span>
                          </label>
                        </div>
                        {sp.description && <p className="text-slate-600">{sp.description}</p>}
                        {sp.targetUrl && (
                          <a
                            href={sp.targetUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-emerald-700 hover:underline font-mono truncate max-w-full"
                          >
                            <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                            <span className="truncate">{sp.targetUrl}</span>
                          </a>
                        )}
                      </div>

                      <div className="pt-2.5 border-t border-slate-200 flex items-center justify-between gap-2">
                        <div className="text-slate-500 font-mono tabular-nums">
                          <span>കാണൽ: <strong className="text-slate-800">{sp.impressions || 0}</strong></span>
                          <span className="mx-2" aria-hidden="true">·</span>
                          <span>ക്ലിക്ക്: <strong className="text-slate-800">{sp.clicks || 0}</strong></span>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleDeleteSponsor(sp)}
                          aria-label={`${sp.title} നീക്കം ചെയ്യുക`}
                          className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
