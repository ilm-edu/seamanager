import { db, handleFirestoreError, OperationType } from "../firebase";
import { collection, doc, getDoc, getDocs, limit, query } from "firebase/firestore";

export interface AuditReport {
  institutionId: string;
  institutionName: string;
  duplicates: {
    students: {
      admissionNo: string;
      name: string;
      count: number;
    }[];
  };
  inconsistencies: {
    halls: string[];
    orphans: string[];
  };
}

export interface FullAuditSummary {
  reports: AuditReport[];
  totalInstitutions: number;
  totalStudentsScanned: number;
  warnings: string[];
  truncated: boolean;
}

const AUDIT_INSTITUTION_LIMIT = 100;
const AUDIT_BATCH_CONCURRENCY = 10;

export async function runFullAuditWithSummary(): Promise<FullAuditSummary> {
  const reports: AuditReport[] = [];
  const warnings: string[] = [];
  let totalInstitutions = 0;
  let totalStudentsScanned = 0;

  let instSnap;
  try {
    instSnap = await getDocs(query(collection(db, "institutions"), limit(AUDIT_INSTITUTION_LIMIT)));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, "institutions");
  }

  totalInstitutions = instSnap.size;
  const truncated = instSnap.size >= AUDIT_INSTITUTION_LIMIT;

  const docs = instSnap.docs;
  for (let i = 0; i < docs.length; i += AUDIT_BATCH_CONCURRENCY) {
    const batch = docs.slice(i, i + AUDIT_BATCH_CONCURRENCY);
    const results = await Promise.allSettled(
      batch.map(async (instDoc) => {
        const institutionId = instDoc.id;
        const institution = instDoc.data();
        const examMasterSnap = await getDoc(doc(db, "institutions", institutionId, "data", "examMaster"));
        return { institutionId, institution, examMasterSnap };
      })
    );

    results.forEach((res, idx) => {
      const instDoc = batch[idx];
      const institutionId = instDoc.id;
      const instName = String(instDoc.data()?.name || institutionId);

      if (res.status === "rejected") {
        warnings.push(`${instName}: ഡാറ്റ വായിക്കാൻ സാധിച്ചില്ല (${res.reason?.message || "Permission / Network error"})`);
        return;
      }

      const { institution, examMasterSnap } = res.value;
      if (!examMasterSnap.exists()) return;

      const data = examMasterSnap.data();
      if (!data) return;

      const report: AuditReport = {
        institutionId,
        institutionName: institution.name || data.madrasaName || institutionId,
        duplicates: { students: [] },
        inconsistencies: { halls: [], orphans: [] }
      };

      // 1. Check for student duplicates (by Admission Number + Name) & missing essential fields
      if (Array.isArray(data.students)) {
        totalStudentsScanned += data.students.length;
        const studentMap = new Map<string, { adm: string; name: string; count: number }>();

        for (const student of data.students) {
          if (!student || typeof student !== "object") continue;
          const adm = String(student.admissionNumber || student.admissionNo || "").trim();
          const name = String(student.name || "").trim();
          const classLevel = String(student.classLevel || "").trim();

          if (!name || !classLevel) {
            report.inconsistencies.orphans.push(
              `അപൂർണ്ണ വിവരമുള്ള വിദ്യാർത്ഥി (${adm || "No Adm No"} / ${name || "Unnamed"})`
            );
          }

          const key = `${adm.toLowerCase()}:::${name.toLowerCase()}`;
          const prev = studentMap.get(key);
          if (prev) {
            prev.count += 1;
          } else {
            studentMap.set(key, { adm: adm || "N/A", name: name || "Unnamed", count: 1 });
          }
        }

        for (const entry of studentMap.values()) {
          if (entry.count > 1) {
            report.duplicates.students.push({
              admissionNo: entry.adm,
              name: entry.name,
              count: entry.count
            });
          }
        }
      }

      // 2. Check for hall inconsistencies (duplicate hall names or invalid seat capacities)
      if (Array.isArray(data.halls)) {
        const seenHallNames = new Set<string>();
        for (const hall of data.halls) {
          if (!hall || typeof hall !== "object") continue;
          const hallName = String(hall.name || hall.hallName || "").trim();
          const normalized = hallName.toLowerCase();
          if (!hallName) {
            report.inconsistencies.halls.push("പേരില്ലാത്ത ഹാൾ കണ്ടെത്തി (Unnamed Hall)");
          } else if (seenHallNames.has(normalized)) {
            report.inconsistencies.halls.push(`ആവർത്തിച്ച ഹാൾ പേര്: ${hallName}`);
          } else {
            seenHallNames.add(normalized);
          }
          const rows = Number(hall.rows || 0);
          const cols = Number(hall.columns || hall.cols || 0);
          const benches = Number(hall.benches || 0);
          const capacity = Number(hall.capacity || 0);
          if (capacity <= 0 && benches <= 0 && (rows <= 0 || cols <= 0)) {
            report.inconsistencies.halls.push(`സീറ്റ് എണ്ണം ശരിയല്ലാത്ത ഹാൾ: ${hallName || "Hall"}`);
          }
        }
      }

      if (
        report.duplicates.students.length > 0 ||
        report.inconsistencies.halls.length > 0 ||
        report.inconsistencies.orphans.length > 0
      ) {
        reports.push(report);
      }
    });
  }

  return { reports, totalInstitutions, totalStudentsScanned, warnings, truncated };
}

export async function runFullAudit(): Promise<AuditReport[]> {
  const { reports } = await runFullAuditWithSummary();
  return reports;
}
