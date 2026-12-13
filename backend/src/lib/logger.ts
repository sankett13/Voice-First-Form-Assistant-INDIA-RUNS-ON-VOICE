/** Tiny logger. Never log what an applicant said or any form value: it is personal data. */
const stamp = () => new Date().toISOString();

export const logger = {
  info: (message: string, meta?: Record<string, unknown>) => console.log(`${stamp()} INFO  ${message}`, meta ?? ""),
  warn: (message: string, meta?: Record<string, unknown>) => console.warn(`${stamp()} WARN  ${message}`, meta ?? ""),
  error: (message: string, meta?: Record<string, unknown>) => console.error(`${stamp()} ERROR ${message}`, meta ?? ""),
};
