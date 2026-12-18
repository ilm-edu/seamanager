import React, { useState } from "react";
import { Check, Copy } from "lucide-react";
import { postgresSchema, pythonScript, nodeScript } from "../saasDeliverables";

export default function SaasDeliverablesPanel() {
  const [copiedText, setCopiedText] = useState<string | null>(null);

  const handleCopy = (text: string, id: string) => {
    try {
      navigator.clipboard.writeText(text);
      setCopiedText(id);
      setTimeout(() => setCopiedText(null), 2000);
    } catch {}
  };

  return (
    <div className="space-y-6">
      <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
        <h3 className="font-display font-extrabold text-slate-800 text-xl">SaaS Developer Deliverables</h3>
        <p className="text-xs text-slate-500 mt-1">
          Ready-to-use schemas and fully functional script modules implementing the dynamic spacing seating algorithm in Python and Node.js.
        </p>
      </div>

      {/* Postgres SQL Schema block */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4">
        <div className="flex justify-between items-center border-b border-slate-100 pb-2">
          <div className="flex items-center gap-2">
            <span className="p-1.5 bg-blue-50 text-blue-700 rounded font-mono text-xs font-black">SQL</span>
            <h4 className="font-display font-bold text-slate-800 text-sm">PostgreSQL / SQL Database Schema</h4>
          </div>
          <button
            onClick={() => handleCopy(postgresSchema, "sql")}
            className="px-3 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded text-2xs font-semibold flex items-center gap-1 transition"
          >
            {copiedText === "sql" ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
            {copiedText === "sql" ? "Copied!" : "Copy SQL"}
          </button>
        </div>
        <pre className="p-4 bg-slate-900 text-slate-100 text-3xs font-mono rounded-lg overflow-x-auto max-h-96 leading-relaxed">
          {postgresSchema}
        </pre>
      </div>

      {/* Standalone scripts (Python / Node) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Python Script */}
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4 flex flex-col justify-between">
          <div>
            <div className="flex justify-between items-center border-b border-slate-100 pb-2 mb-3">
              <div className="flex items-center gap-2">
                <span className="p-1.5 bg-yellow-50 text-yellow-800 rounded font-mono text-xs font-black">PY</span>
                <h4 className="font-display font-bold text-slate-800 text-sm">Python Seating Script</h4>
              </div>
              <button
                onClick={() => handleCopy(pythonScript, "py")}
                className="px-3 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded text-2xs font-semibold flex items-center gap-1 transition"
              >
                {copiedText === "py" ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                {copiedText === "py" ? "Copied!" : "Copy Python"}
              </button>
            </div>
            <p className="text-3xs text-slate-500 leading-relaxed mb-4">
              Complete Class-Interleaved Seating Algorithm logic in Python. Uses greedy dynamic spacing on benches to minimize multi-class proximity.
            </p>
          </div>
          <pre className="p-4 bg-slate-900 text-slate-100 text-[10px] font-mono rounded-lg overflow-x-auto max-h-[300px] leading-relaxed">
            {pythonScript}
          </pre>
        </div>

        {/* Node.js Script */}
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4 flex flex-col justify-between">
          <div>
            <div className="flex justify-between items-center border-b border-slate-100 pb-2 mb-3">
              <div className="flex items-center gap-2">
                <span className="p-1.5 bg-green-50 text-green-800 rounded font-mono text-xs font-black">JS</span>
                <h4 className="font-display font-bold text-slate-800 text-sm">Node.js Seating Module</h4>
              </div>
              <button
                onClick={() => handleCopy(nodeScript, "js")}
                className="px-3 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded text-2xs font-semibold flex items-center gap-1 transition"
              >
                {copiedText === "js" ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                {copiedText === "js" ? "Copied!" : "Copy JS"}
              </button>
            </div>
            <p className="text-3xs text-slate-500 leading-relaxed mb-4">
              Node.js compliant modular library mirroring the full allocation algorithm with shift-handling, dynamic spacing, and class separation.
            </p>
          </div>
          <pre className="p-4 bg-slate-900 text-slate-100 text-[10px] font-mono rounded-lg overflow-x-auto max-h-[300px] leading-relaxed">
            {nodeScript}
          </pre>
        </div>
      </div>
    </div>
  );
}
