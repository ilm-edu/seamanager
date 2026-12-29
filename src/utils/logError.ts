/**
 * Shared lightweight warning logger for non-fatal catch blocks.
 * Preserves control flow while surfacing previously silent errors in dev/prod diagnostics.
 */
export function logError(context: string, err: unknown): void {
  const message =
    err instanceof Error
      ? err.message
      : typeof err === "string"
      ? err
      : (() => {
          try {
            return JSON.stringify(err);
          } catch {
            return String(err);
          }
        })();
  console.warn(`[${context}]`, message || err);
}
