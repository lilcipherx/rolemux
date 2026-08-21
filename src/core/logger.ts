import pc from "picocolors";

export type LogLevel = "debug" | "info" | "warn" | "error";

let currentLevel: LogLevel = "info";

const LEVELS: Record<LogLevel, number> = {
  debug: 0,
  info: 1,
  warn: 2,
  error: 3,
};

export function setLogLevel(level: LogLevel): void {
  currentLevel = level;
}

function shouldLog(level: LogLevel): boolean {
  return LEVELS[level] >= LEVELS[currentLevel];
}

export const log = {
  debug(...args: unknown[]): void {
    if (shouldLog("debug")) console.log(pc.dim("[debug]"), ...args);
  },
  info(...args: unknown[]): void {
    if (shouldLog("info")) console.log(pc.cyan("[info]"), ...args);
  },
  success(...args: unknown[]): void {
    if (shouldLog("info")) console.log(pc.green("[ok]"), ...args);
  },
  warn(...args: unknown[]): void {
    if (shouldLog("warn")) console.warn(pc.yellow("[warn]"), ...args);
  },
  error(...args: unknown[]): void {
    if (shouldLog("error")) console.error(pc.red("[error]"), ...args);
  },
  stage(name: string): void {
    if (shouldLog("info"))
      console.log(pc.bold(pc.cyan(`\n━━━ ${name} ━━━`)));
  },
  role(role: string, agent: string): void {
    if (shouldLog("info"))
      console.log(pc.bold(`  Role: ${role}`) + pc.dim(` (agent: ${agent})`));
  },
};
