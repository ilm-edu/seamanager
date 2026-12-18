import React from "react";
import { MeeladFestProvider } from "../../context/MeeladFestContext";
import { MeeladFestSuite } from "./MeeladFestSuite";

interface StandaloneMeeladPortalProps {
  mode: "public" | "judge";
  onBackToLanding: () => void;
}

export default function StandaloneMeeladPortal({
  mode,
  onBackToLanding,
}: StandaloneMeeladPortalProps) {
  const params =
    typeof window !== "undefined"
      ? new URLSearchParams(window.location.search)
      : new URLSearchParams();
  const chestParam = params.get("chest");
  const parsedChest =
    chestParam && /^\d+$/.test(chestParam) ? parseInt(chestParam, 10) : undefined;
  const stageParam = params.get("stage") || undefined;
  const progParam = params.get("prog") || undefined;
  const instParam = params.get("inst") || undefined;

  let mName = "";
  let mPlace = "";
  let mPhone = "";
  let mYear = "";
  let storedUid = "";
  try {
    mName = localStorage.getItem("madrasa_name") || "";
    mPlace = localStorage.getItem("madrasa_place") || "";
    mPhone = localStorage.getItem("madrasa_whatsapp") || "";
    mYear = localStorage.getItem("madrasa_academic_year") || "";
    const rawUser = localStorage.getItem("melad_saas_user_session");
    if (rawUser) {
      const parsed = JSON.parse(rawUser);
      if (parsed?.uid && typeof parsed.uid === "string" && !parsed.uid.startsWith("demo_")) {
        storedUid = parsed.uid;
      }
    }
  } catch {}

  return (
    <MeeladFestProvider
      hubStudents={[]}
      hubProfile={{
        madrasaName: mName,
        madrasaPlace: mPlace,
        madrasaWhatsapp: mPhone,
        academicYear: mYear,
      }}
      institutionUid={storedUid || undefined}
      isSadarAuthenticated={false}
      isDark={false}
      publicInstUid={instParam || storedUid || undefined}
    >
      <MeeladFestSuite
        initialMode={mode}
        initialChestNo={parsedChest}
        initialStageId={stageParam}
        initialProgramId={progParam}
        onBackToHub={onBackToLanding}
      />
    </MeeladFestProvider>
  );
}
