import { useCallback, useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  definePluginApp,
  experimental_copyToClipboard,
  experimental_InfoSection as InfoSection,
  experimental_THREAD_INFO_SECTION_GROUPS,
  UrlLink,
  useRealtime,
  useRealtimeConnectionState,
  useRpc,
  type ExperimentalThreadInfoProps,
} from "@get-bb/plugin-sdk/app";
import type {
  PeriodKeyDto,
  PeriodReportDto,
  rpcContract,
  SpendReportDto,
  ThreadReceiptDto,
} from "./contract.js";
import { isCurrentCalendar } from "./calendar.js";
import "./app.css";

type ViewDensity = "folded" | "middle" | "full";

const PERIOD_TABS: readonly { key: PeriodKeyDto; label: string }[] = [
  { key: "all", label: "All time" },
  { key: "30d", label: "30d" },
  { key: "7d", label: "7d" },
  { key: "today", label: "Today" },
];

const PERIOD_LABELS: Record<PeriodKeyDto, string> = {
  all: "All time",
  "30d": "30d",
  "7d": "7d",
  today: "Today",
};

const REPORT_STORAGE_KEY = "ai-spend:report:v7";
const DENSITY_STORAGE_KEY = "ai-spend:density:v1";

let memoryCachedReport: SpendReportDto | null = null;

function isValidCachedReport(value: unknown): value is SpendReportDto {
  if (!value || typeof value !== "object") return false;
  const obj = value as Partial<SpendReportDto>;
  const p30 = obj.periods?.["30d"];
  return Boolean(
    typeof obj.generatedAt === "string" &&
      Array.isArray(obj.activityGrid) &&
      obj.activityGrid.length === 364 &&
      p30 &&
      typeof p30.totalTokensLabel === "string" &&
      Array.isArray(p30.meteredApiRows) &&
      Array.isArray(p30.subscriptionRows),
  );
}

function readCachedReport(): SpendReportDto | null {
  if (memoryCachedReport && isCurrentCalendar(memoryCachedReport)) return memoryCachedReport;
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(REPORT_STORAGE_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (isValidCachedReport(parsed) && isCurrentCalendar(parsed)) {
      memoryCachedReport = parsed;
      return parsed;
    }
  } catch {
    // Ignore storage unavailability or stale schema.
  }
  return null;
}

function writeCachedReport(report: SpendReportDto): void {
  memoryCachedReport = report;
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(REPORT_STORAGE_KEY, JSON.stringify(report));
  } catch {
    // Ignore quota or storage unavailability.
  }
}

function readInitialDensity(defaultDensity: ViewDensity, persist: boolean): ViewDensity {
  if (!persist || typeof window === "undefined") return defaultDensity;
  try {
    const stored = window.localStorage.getItem(DENSITY_STORAGE_KEY);
    if (stored === "folded" || stored === "middle" || stored === "full") {
      return stored;
    }
  } catch {
    // Ignore storage errors.
  }
  return defaultDensity;
}

function FluenceMark({ size = 15 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 1200 1200"
      fill="none"
      style={{ flex: "none" }}
      aria-hidden="true"
    >
      <path
        className="fl-mark-bg"
        d="M600 1200c331.371 0 600-268.629 600-600S931.371 0 600 0 0 268.629 0 600s268.629 600 600 600Z"
      />
      <path
        className="fl-mark-fg"
        d="M632.723 313.833c143.648 16.247 255.273 138.169 255.273 286.162 0 147.993-111.625 269.913-255.273 286.16V1032h-65.454V886.154c-143.646-16.249-255.268-138.168-255.268-286.159 0-147.991 111.622-269.911 255.268-286.161V167.997h65.454v145.836Zm-65.454 66.006c-107.39 15.829-189.814 108.367-189.814 220.156s82.424 204.327 189.814 220.155V379.839Zm65.454 440.311c107.392-15.826 189.819-108.364 189.819-220.155s-82.427-204.331-189.819-220.157V820.15Z"
      />
    </svg>
  );
}

const TOOL_LABELS: Record<string, string> = {
  fluence: "Fluence",
  claude: "Claude Code",
  codex: "Codex",
  openai: "OpenAI",
  antigravity: "Antigravity",
  gemini: "Gemini CLI",
  grok: "Grok",
  xai: "xAI",
  opencode: "OpenCode",
  cline: "Cline",
  "roo-code": "Roo Code",
  copilot: "Copilot",
  justprosh: "JustProsh",
  openrouter: "OpenRouter",
  deepseek: "DeepSeek API",
};

function ToolLogoSvg({ id }: { id: string }) {
  const key = id.toLowerCase();
  if (key === "fluence") {
    return <FluenceMark size={15} />;
  }
  if (key === "claude") {
    return (
      <svg width="15" height="15" viewBox="0 0 149 149" fill="#D97757" aria-hidden="true">
        <path d="M29.05 98.54L58.19 82.19L58.68 80.77L58.19 79.98H56.77L51.9 79.68L35.25 79.23L20.81 78.63L6.82 77.88L3.3 77.13L0 72.78L0.340004 70.61L3.3 68.62L7.54 68.99L16.91 69.63L30.97 70.6L41.17 71.2L56.28 72.77H58.68L59.02 71.8L58.2 71.2L57.56 70.6L43.01 60.74L27.26 50.32L19.01 44.32L14.55 41.28L12.3 38.43L11.33 32.21L15.38 27.75L20.82 28.12L22.21 28.49L27.72 32.73L39.49 41.84L54.86 53.16L57.11 55.03L58.01 54.39L58.12 53.94L57.11 52.25L48.75 37.14L39.83 21.77L35.86 15.4L34.81 11.58C34.44 10.01 34.17 8.69 34.17 7.08L38.78 0.820007L41.33 0L47.48 0.820007L50.07 3.07001L53.89 11.81L60.08 25.57L69.68 44.28L72.49 49.83L73.99 54.97L74.55 56.54H75.52V55.64L76.31 45.1L77.77 32.16L79.19 15.51L79.68 10.82L82 5.2L86.61 2.16L90.21 3.88L93.17 8.12L92.76 10.86L91 22.3L87.55 40.22L85.3 52.22H86.61L88.11 50.72L94.18 42.66L104.38 29.91L108.88 24.85L114.13 19.26L117.5 16.6H123.87L128.56 23.57L126.46 30.77L119.9 39.09L114.46 46.14L106.66 56.64L101.79 65.04L102.24 65.71L103.4 65.6L121.02 61.85L130.54 60.13L141.9 58.18L147.04 60.58L147.6 63.02L145.58 68.01L133.43 71.01L119.18 73.86L97.96 78.88L97.7 79.07L98 79.44L107.56 80.34L111.65 80.56H121.66L140.3 81.95L145.17 85.17L148.09 89.11L147.6 92.11L140.1 95.93L129.98 93.53L106.36 87.91L98.26 85.89H97.14V86.56L103.89 93.16L116.26 104.33L131.75 118.73L132.54 122.29L130.55 125.1L128.45 124.8L114.84 114.56L109.59 109.95L97.7 99.94H96.91V100.99L99.65 105L114.12 126.75L114.87 133.42L113.82 135.59L110.07 136.9L105.95 136.15L97.48 124.26L88.74 110.87L81.69 98.87L80.83 99.36L76.67 144.17L74.72 146.46L70.22 148.18L66.47 145.33L64.48 140.72L66.47 131.61L68.87 119.72L70.82 110.27L72.58 98.53L73.63 94.63L73.56 94.37L72.7 94.48L63.85 106.63L50.39 124.82L39.74 136.22L37.19 137.23L32.77 134.94L33.18 130.85L35.65 127.21L50.39 108.46L59.28 96.84L65.02 90.13L64.98 89.16H64.64L25.49 114.58L18.52 115.48L15.52 112.67L15.89 108.06L17.31 106.56L29.08 98.46L29.04 98.5L29.05 98.54Z" />
      </svg>
    );
  }
  if (key === "codex" || key === "openai") {
    return (
      <svg
        width="15"
        height="15"
        viewBox="0 0 24 24"
        fill="var(--fl-gpt)"
        fillRule="evenodd"
        aria-hidden="true"
      >
        <path d="M22.2819 9.8211a5.9847 5.9847 0 0 0-.5157-4.9108 6.0462 6.0462 0 0 0-6.5098-2.9A6.0651 6.0651 0 0 0 4.9807 4.1818a5.9847 5.9847 0 0 0-3.9977 2.9 6.0462 6.0462 0 0 0 .7427 7.0966 5.98 5.98 0 0 0 .511 4.9107 6.051 6.051 0 0 0 6.5146 2.9001A5.9847 5.9847 0 0 0 13.2599 24a6.0557 6.0557 0 0 0 5.7718-4.2058 5.9894 5.9894 0 0 0 3.9977-2.9001 6.0557 6.0557 0 0 0-.7475-7.0729zm-9.022 12.6081a4.4755 4.4755 0 0 1-2.8764-1.0408l.1419-.0804 4.7783-2.7582a.7948.7948 0 0 0 .3927-.6813v-6.7369l2.02 1.1686a.071.071 0 0 1 .038.052v5.5826a4.504 4.504 0 0 1-4.4945 4.4944zm-9.6607-4.1254a4.4708 4.4708 0 0 1-.5346-3.0137l.142.0852 4.783 2.7582a.7712.7712 0 0 0 .7806 0l5.8428-3.3685v2.3324a.0804.0804 0 0 1-.0332.0615L9.74 19.9502a4.4992 4.4992 0 0 1-6.1408-1.6464zM2.3408 7.8956a4.485 4.485 0 0 1 2.3655-1.9728V11.6a.7664.7664 0 0 0 .3879.6765l5.8144 3.3543-2.0201 1.1685a.0757.0757 0 0 1-.071 0l-4.8303-2.7865A4.504 4.504 0 0 1 2.3408 7.8956zm16.5963 3.8558L13.1038 8.364 15.1192 7.2a.0757.0757 0 0 1 .071 0l4.8303 2.7913a4.4944 4.4944 0 0 1-.6765 8.1042v-5.6772a.79.79 0 0 0-.407-.667zm2.0107-3.0231l-.142-.0852-4.7735-2.7818a.7759.7759 0 0 0-.7854 0L9.409 9.2297V6.8974a.0662.0662 0 0 1 .0284-.0615l4.8303-2.7866a4.4992 4.4992 0 0 1 6.6802 4.66zM8.3065 12.863l-2.02-1.1638a.0804.0804 0 0 1-.038-.0567V6.0742a4.4992 4.4992 0 0 1 7.3757-3.4537l-.142.0805L8.704 5.459a.7948.7948 0 0 0-.3927.6813zm1.0976-2.3654l2.602-1.4998 2.6069 1.4998v2.9994l-2.5974 1.4997-2.6067-1.4997Z" />
      </svg>
    );
  }
  if (key === "grok" || key === "xai") {
    return (
      <svg width="15" height="15" viewBox="0 0 24 24" fill="var(--fl-grok)" aria-hidden="true">
        <path d="M6.469 8.776L16.512 23h-4.464L2.005 8.776H6.47zm-.004 7.9l2.233 3.164L6.467 23H2l4.465-6.324zM22 2.582V23h-3.659V7.764L22 2.582zM22 1l-9.952 14.095-2.233-3.163L17.533 1H22z" />
      </svg>
    );
  }
  if (key === "gemini") {
    return (
      <svg width="15" height="15" viewBox="0 0 24 24" fill="var(--fl-gemini)" aria-hidden="true">
        <path d="M20.616 10.835a14.147 14.147 0 01-4.45-3.001 14.111 14.111 0 01-3.678-6.452.503.503 0 00-.975 0 14.134 14.134 0 01-3.679 6.452 14.155 14.155 0 01-4.45 3.001c-.65.28-1.318.505-2.002.678a.502.502 0 000 .975c.684.172 1.35.397 2.002.677a14.147 14.147 0 014.45 3.001 14.112 14.112 0 013.679 6.453.502.502 0 00.975 0c.172-.685.397-1.351.677-2.003a14.145 14.145 0 013.001-4.45 14.113 14.113 0 016.453-3.678.503.503 0 000-.975 13.245 13.245 0 01-2.003-.678z" />
      </svg>
    );
  }
  if (key === "antigravity") {
    return (
      <svg width="15" height="15" viewBox="0 0 16 16" fill="none" aria-hidden="true">
        <path
          d="M14.1452 14.6818C14.9937 15.3182 16.2664 14.894 15.0997 13.7273C11.5998 10.3333 12.3421 1 7.99366 1C3.64518 1 4.3876 10.3333 0.887603 13.7273C-0.385123 15 0.993664 15.3182 1.84215 14.6818C5.13002 12.4545 4.9179 8.5303 7.99366 8.5303C11.0694 8.5303 10.8573 12.4545 14.1452 14.6818Z"
          fill="var(--fl-gemini)"
        />
      </svg>
    );
  }
  if (key === "opencode") {
    return (
      <svg width="15" height="15" viewBox="-72 -42 384 384" fill="currentColor" aria-hidden="true">
        <path d="M180 240H60V120H180V240Z" fillOpacity="0.45" />
        <path d="M180 60H60V240H180V60ZM240 300H0V0H240V300Z" />
      </svg>
    );
  }
  if (key === "cline") {
    return (
      <svg width="15" height="15" viewBox="0 0 256 256" fill="#fafafa" stroke="#1b1b22" strokeWidth="17" strokeLinejoin="round" aria-hidden="true">
        <path d="M102 46a26 26 0 1 1 52 0h38a27 27 0 0 1 27 27v27l29 35-29 35v28a27 27 0 0 1-27 27H64a27 27 0 0 1-27-27v-28L8 135l29-35V73a27 27 0 0 1 27-27Z" />
        <path d="M94 111v48m68-48v48" strokeLinecap="round" strokeWidth="22" />
      </svg>
    );
  }
  if (key === "roo-code") {
    return (
      <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" aria-hidden="true" viewBox="0 0 64 64" fill="none">
        <rect width="15" height="15" aria-hidden="true" rx="14" fill="#18181b" />
        <path d="M18 46V18h14.5c6.6 0 11.5 4.2 11.5 10.2 0 4.5-2.6 8.1-6.9 9.5L45.5 46h-8.2l-7.4-7.4H25V46h-7Zm7-13.5h7c3.1 0 5-1.7 5-4.3s-1.9-4.2-5-4.2h-7v8.5Z" fill="#f4f4f5" />
        <circle cx="44" cy="20" r="4" fill="#7c3aed" />
      </svg>
    );
  }
  if (key === "copilot") {
    return (
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden="true">
        <rect x="3" y="7" width="18" height="11" rx="4.5" />
        <circle cx="9.2" cy="12.5" r="1.4" fill="currentColor" stroke="none" />
        <circle cx="14.8" cy="12.5" r="1.4" fill="currentColor" stroke="none" />
        <path d="M8 7V5.5A2.5 2.5 0 0 1 10.5 3h3A2.5 2.5 0 0 1 16 5.5V7" />
      </svg>
    );
  }
  if (key === "justprosh") {
    return (
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <rect
          x="2"
          y="2"
          width="20"
          height="20"
          rx="5"
          fill="var(--c-bg2)"
          stroke="var(--c-line-strong)"
          strokeWidth="1.6"
        />
        <path
          d="M14.5 7v7a3.2 3.2 0 0 1-5.8 1.8"
          stroke="var(--c-fg)"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
      </svg>
    );
  }
  if (key === "openrouter") {
    return (
      <svg
        width="15"
        height="15"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.1"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M3 12h4.2l4.1-5.5H20" />
        <path d="M16.8 3.5 20 6.5l-3.2 3" />
        <path d="M7.2 12l4.1 5.5H20" />
        <path d="M16.8 14.5 20 17.5l-3.2 3" />
      </svg>
    );
  }
  if (key === "deepseek") {
    return (
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path
          d="M23.748 4.482c-.254-.124-.364.113-.512.234-.051.039-.094.09-.137.136-.372.397-.806.657-1.373.626-.829-.046-1.537.214-2.163.848-.133-.782-.575-1.248-1.247-1.548-.352-.156-.708-.311-.955-.65-.172-.241-.219-.51-.305-.774-.055-.16-.11-.323-.293-.35-.2-.031-.278.136-.356.276-.313.572-.434 1.202-.422 1.84.027 1.436.633 2.58 1.838 3.393.137.093.172.187.129.323-.082.28-.18.552-.266.833-.055.179-.137.217-.329.14a5.526 5.526 0 01-1.736-1.18c-.857-.828-1.631-1.742-2.597-2.458a11.365 11.365 0 00-.689-.471c-.985-.957.13-1.743.388-1.836.27-.098.093-.432-.779-.428-.872.004-1.67.295-2.687.684a3.055 3.055 0 01-.465.137 9.597 9.597 0 00-2.883-.102c-1.885.21-3.39 1.102-4.497 2.623C.082 8.606-.231 10.684.152 12.85c.403 2.284 1.569 4.175 3.36 5.653 1.858 1.533 3.997 2.284 6.438 2.14 1.482-.085 3.133-.284 4.994-1.86.47.234.962.327 1.78.397.63.059 1.236-.03 1.705-.128.735-.156.684-.837.419-.961-2.155-1.004-1.682-.595-2.113-.926 1.096-1.296 2.746-2.642 3.392-7.003.05-.347.007-.565 0-.845-.004-.17.035-.237.23-.256a4.173 4.173 0 001.545-.475c1.396-.763 1.96-2.015 2.093-3.517.02-.23-.004-.467-.247-.588z"
          fill="#4D6BFE"
        />
      </svg>
    );
  }
  const initial = (id.trim()[0] || "A").toUpperCase();
  return (
    <span className="fl-logo-fallback fl-mono" aria-hidden="true">
      {initial}
    </span>
  );
}

function LogoBadge({ id, label }: { id: string; label?: string }) {
  const title = label ?? TOOL_LABELS[id.toLowerCase()] ?? id;
  return (
    <span className="fl-logo-badge" title={title} aria-label={title}>
      <ToolLogoSvg id={id} />
    </span>
  );
}

function LogoRow({ ids }: { ids: string[] }) {
  if (ids.length === 0) return null;
  return (
    <span className="fl-logo-row">
      {ids.map((id) => (
        <LogoBadge key={id} id={id} />
      ))}
    </span>
  );
}

function InfoIcon() {
  return (
    <svg
      width="13"
      height="13"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="10" />
      <path d="M12 16v-4" />
      <path d="M12 8h.01" />
    </svg>
  );
}

function CopyIcon() {
  return (
    <svg
      className="fl-copy-ico"
      width="11"
      height="11"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect width="14" height="14" x="8" y="8" rx="2" ry="2" />
      <path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2" />
    </svg>
  );
}

function CheckIcon() {
  return (
    <svg
      className="fl-copy-ico"
      width="11"
      height="11"
      viewBox="0 0 24 24"
      fill="none"
      stroke="var(--c-positive)"
      strokeWidth="2.4"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M20 6 9 17l-5-5" />
    </svg>
  );
}

function CaretIcon() {
  return (
    <svg
      className="fl-bb-caret"
      width="11"
      height="11"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="m6 9 6 6 6-6" />
    </svg>
  );
}

function DensityIcon({ mode }: { mode: ViewDensity }) {
  if (mode === "folded") {
    return (
      <svg
        width="12.5"
        height="12.5"
        viewBox="0 0 16 16"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        aria-hidden="true"
      >
        <rect x="2" y="6" width="12" height="4" rx="1.2" />
      </svg>
    );
  }
  if (mode === "middle") {
    return (
      <svg
        width="12.5"
        height="12.5"
        viewBox="0 0 16 16"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        aria-hidden="true"
      >
        <rect x="2" y="2.5" width="12" height="4" rx="1" />
        <rect x="2" y="9" width="12" height="4.5" rx="1" />
      </svg>
    );
  }
  return (
    <svg
      width="12.5"
      height="12.5"
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      aria-hidden="true"
    >
      <rect x="2" y="2" width="12" height="3.2" rx="0.9" />
      <rect x="2" y="7" width="5.2" height="7" rx="0.9" />
      <rect x="8.8" y="7" width="5.2" height="7" rx="0.9" />
    </svg>
  );
}

function ViewDensityToggle({
  density,
  onChange,
}: {
  density: ViewDensity;
  onChange: (next: ViewDensity) => void;
}) {
  const options: readonly { key: ViewDensity; title: string }[] = [
    { key: "folded", title: "Folded view" },
    { key: "middle", title: "Medium view" },
    { key: "full", title: "Full view" },
  ];
  return (
    <div className="fl-view-toggle" role="group" aria-label="View density">
      {options.map((item) => (
        <button
          key={item.key}
          type="button"
          className="fl-vt-btn"
          title={item.title}
          aria-label={item.title}
          aria-pressed={density === item.key}
          onClick={(event) => {
            event.stopPropagation();
            onChange(item.key);
          }}
        >
          <DensityIcon mode={item.key} />
        </button>
      ))}
    </div>
  );
}

function useSpendReportData() {
  const rpc = useRpc<typeof rpcContract>();
  const connectionState = useRealtimeConnectionState();
  const [report, setReport] = useState<SpendReportDto | null>(() => readCachedReport());
  const [error, setError] = useState<string | null>(null);
  const hasConnectedRef = useRef(false);

  const load = useCallback(() => {
    let active = true;
    rpc
      .call("getSpendReport", null)
      .then((next) => {
        if (!active) return;
        writeCachedReport(next);
        setReport(next);
        setError(null);
      })
      .catch((cause) => {
        if (!active) return;
        setError(cause instanceof Error ? cause.message : "Failed to load usage report");
      });
    return () => {
      active = false;
    };
  }, [rpc]);

  useEffect(() => load(), [load]);

  useEffect(() => {
    const refreshCalendar = () => {
      if (document.visibilityState === "visible" && (!report || !isCurrentCalendar(report))) load();
    };
    const timer = window.setInterval(refreshCalendar, 60_000);
    document.addEventListener("visibilitychange", refreshCalendar);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", refreshCalendar);
    };
  }, [load, report]);

  useRealtime("spend-updated", () => {
    load();
  });

  useEffect(() => {
    if (connectionState === "connected") {
      if (hasConnectedRef.current) {
        load();
      } else {
        hasConnectedRef.current = true;
      }
    }
  }, [connectionState, load]);

  return { report, error };
}

function useThreadReceiptData(threadId: string) {
  const rpc = useRpc<typeof rpcContract>();
  const connectionState = useRealtimeConnectionState();
  const [receipt, setReceipt] = useState<ThreadReceiptDto | null>(null);
  const hasConnectedRef = useRef(false);

  const load = useCallback(() => {
    if (!threadId) return () => {};
    let active = true;
    rpc
      .call("getThreadReceipt", { threadId })
      .then((next) => {
        if (!active) return;
        setReceipt(next);
      })
      .catch(() => {
        // Keep last valid snapshot on transient fetch error.
      });
    return () => {
      active = false;
    };
  }, [rpc, threadId]);

  useEffect(() => load(), [load]);

  useRealtime("thread-spend-updated", (payload) => {
    const updatedThreadId =
      typeof payload === "object" &&
      payload !== null &&
      "threadId" in payload &&
      typeof (payload as { threadId?: unknown }).threadId === "string"
        ? (payload as { threadId: string }).threadId
        : null;
    if (!updatedThreadId || updatedThreadId === threadId) {
      load();
    }
  });

  useRealtime("spend-updated", () => {
    load();
  });

  useEffect(() => {
    if (connectionState === "connected") {
      if (hasConnectedRef.current) {
        load();
      } else {
        hasConnectedRef.current = true;
      }
    }
  }, [connectionState, load]);

  return receipt;
}

function TokenBreakdown({ period }: { period: PeriodReportDto }) {
  return (
    <span className="fl-token-split">
      <span>{period.inputTokensLabel} in</span>
      <span>{period.outputTokensLabel} out</span>
      <span>{period.cachePctLabel}</span>
    </span>
  );
}

function AgentUsageSpendWidget({
  defaultDensity = "folded",
  persistDensity = false,
}: {
  defaultDensity?: ViewDensity;
  persistDensity?: boolean;
}) {
  const { report, error } = useSpendReportData();
  const [density, setDensityState] = useState<ViewDensity>(() =>
    readInitialDensity(defaultDensity, persistDensity),
  );
  const [periodKey, setPeriodKey] = useState<PeriodKeyDto>("30d");
  const [selectedDayIdx, setSelectedDayIdx] = useState<number | null>(null);
  const [infoOpen, setInfoOpen] = useState(false);
  const [infoPinned, setInfoPinned] = useState(false);
  const [copied, setCopied] = useState(false);
  const infoWrapRef = useRef<HTMLSpanElement | null>(null);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const infoId = useId();

  const setDensity = useCallback(
    (next: ViewDensity) => {
      setDensityState(next);
      if (persistDensity && typeof window !== "undefined") {
        try {
          window.localStorage.setItem(DENSITY_STORAGE_KEY, next);
        } catch {
          // Ignore storage unavailability.
        }
      }
    },
    [persistDensity],
  );

  useEffect(() => {
    const onDocClick = (event: MouseEvent) => {
      if (infoWrapRef.current && !infoWrapRef.current.contains(event.target as Node)) {
        setInfoPinned(false);
        setInfoOpen(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setInfoPinned(false);
        setInfoOpen(false);
      }
    };
    document.addEventListener("click", onDocClick);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("click", onDocClick);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, []);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    };
  }, []);

  const handlePeriodChange = (nextKey: PeriodKeyDto) => {
    setPeriodKey(nextKey);
    setSelectedDayIdx(null);
  };

  const handleCopyInit = async () => {
    if (!report) return;
    await experimental_copyToClipboard({ text: report.initCommand });
    setCopied(true);
    if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    copyTimerRef.current = setTimeout(() => setCopied(false), 1300);
  };

  if (!report || density === "folded") {
    const summary = report?.periods[periodKey];
    const canSave = summary && summary.canSaveUsd > 0;
    const savings = canSave ? summary.canSaveLabel : summary?.savedUsd ? summary.savedLabel : null;
    return (
      <div className="fl-spend-root">
        <div className="fl-w-card is-folded">
          <div className="fl-folded-row">
            {summary ? (
              <button
                type="button"
                className="fl-folded-main"
                onClick={() => setDensity("middle")}
                aria-label="Expand AI Spend"
              >
                <span className="fl-folded-totals">
                  <span>
                    <strong>{summary.totalTokensLabel}</strong> tokens
                  </span>
                  <span>
                    <strong>{summary.apiSpendLabel}</strong> API<span className="fl-spend-label"> spend</span>
                  </span>
                </span>
                <span className="fl-folded-detail">
                  <TokenBreakdown period={summary} />
                  {savings ? (
                    <span className="fl-folded-saving" data-saved={!canSave}>
                      <FluenceMark size={15} />
                      <span>{canSave ? "Can save" : "Saved"} {savings}</span>
                    </span>
                  ) : null}
                </span>
              </button>
            ) : (
              <span className="fl-loading-inline" role="status">{error ?? "Syncing usage…"}</span>
            )}
            <div className="fl-folded-right">
              <span className="fl-folded-period">{PERIOD_LABELS[periodKey]}</span>
              <ViewDensityToggle density={density} onChange={setDensity} />
            </div>
          </div>
        </div>
      </div>
    );
  }

  const period = report.periods[periodKey];
  const grid = report.activityGrid;
  const activeDayIdx = selectedDayIdx ?? period.defaultDayIdx;
  const activeDay = grid[activeDayIdx];
  const showCanSave = period.canSaveUsd > 0;
  const showQuietSaved = !showCanSave && Boolean(period.savedOnFluenceLabel);

  const familyLegend = [...new Set(grid.flatMap(({ dominantFamily }) =>
    dominantFamily ? [dominantFamily] : [],
  ))].sort();

  return (
    <div className="fl-spend-root">
      <div className={`fl-w-card is-${density}`}>
        <div className="fl-w-head">
          <div className="fl-p-tabs" role="tablist" aria-label="Time period">
            {PERIOD_TABS.map((tab) => (
              <button
                key={tab.key}
                type="button"
                role="tab"
                className="fl-p-tab"
                aria-selected={periodKey === tab.key}
                onClick={() => handlePeriodChange(tab.key)}
              >
                {tab.label}
              </button>
            ))}
          </div>
          <div className="fl-w-head-right">
            <span
              ref={infoWrapRef}
              className="fl-info-wrap"
              onMouseEnter={() => setInfoOpen(true)}
              onMouseLeave={() => {
                if (!infoPinned) setInfoOpen(false);
              }}
            >
              <button
                type="button"
                className="fl-info-btn"
                aria-label="About usage tracking"
                aria-expanded={infoOpen}
                aria-describedby={infoOpen ? infoId : undefined}
                onClick={(event) => {
                  event.stopPropagation();
                  const next = !infoPinned;
                  setInfoPinned(next);
                  setInfoOpen(next);
                }}
                onFocus={() => setInfoOpen(true)}
                onBlur={() => {
                  if (!infoPinned) setInfoOpen(false);
                }}
              >
                <InfoIcon />
              </button>
              {infoOpen ? (
                <span className="fl-info-pop" id={infoId} role="tooltip">
                  Track token usage and API costs across your coding agents.
                  Compare your API spend with Fluence rates.
                </span>
              ) : null}
            </span>
            <ViewDensityToggle density={density} onChange={setDensity} />
          </div>
        </div>

        <div className="fl-overview">
          <div className="fl-stat fl-stat-total">
            <span><strong>{period.totalTokensLabel}</strong> tokens</span>
            <TokenBreakdown period={period} />
          </div>
          <div className="fl-stat">
            <span>
              <strong>{period.subscriptionCount}</strong>{" "}
              {period.subscriptionCount === 1 ? "subscription" : "subscriptions"}
            </span>
            <LogoRow ids={period.subscriptionIcons} />
          </div>
          <div className="fl-stat">
            <span><strong>{period.apiSpendLabel}</strong> API spend</span>
            <LogoRow ids={period.apiIcons} />
          </div>
          {showCanSave || showQuietSaved ? (
            <div className="fl-stat fl-stat-saving" data-saved={showQuietSaved}>
              <span>
                <FluenceMark size={15} />
                {showCanSave ? "Can save" : "Saved"}{" "}
                <strong>{showCanSave ? period.canSaveLabel : period.savedLabel}</strong>
              </span>
              {showCanSave ? (
                <UrlLink href={report.signupUrl} target="_blank" rel="noopener noreferrer">
                  via Fluence{period.canSavePctLabel ? ` (${period.canSavePctLabel})` : ""} ↗
                </UrlLink>
              ) : (
                <span>on Fluence</span>
              )}
            </div>
          ) : null}
        </div>

        <div className="fl-activity">
          <div className="fl-act-top">
            <span>Daily activity</span>
            <span className="fl-act-hover">
              <span className="fl-act-value">{activeDay?.hoverText ?? ""}</span>
              {activeDay && activeDay.activeTools.length > 0 ? (
                <LogoRow ids={activeDay.activeTools} />
              ) : null}
            </span>
          </div>
          <div className="fl-px-grid">
            {grid.map((cell) => (
              <button
                key={cell.date}
                type="button"
                className="fl-sq"
                data-l={cell.level > 0 ? String(cell.level) : undefined}
                data-f={cell.dominantFamily ?? undefined}
                data-sel={cell.index === activeDayIdx ? "true" : undefined}
                aria-label={
                  cell.dominantFamily
                    ? `${cell.hoverText} · ${cell.dominantFamily}`
                    : cell.hoverText
                }
                onMouseEnter={() => setSelectedDayIdx(cell.index)}
                onFocus={() => setSelectedDayIdx(cell.index)}
                onClick={() => setSelectedDayIdx(cell.index)}
              />
            ))}
          </div>
          {familyLegend.length > 0 ? (
            <div className="fl-fam-legend" aria-label="Model families">
              {familyLegend.map((family) => (
                <span key={family} className="fl-fam-item">
                  <span className="fl-fam-dot" data-f={family} />
                  <span>{family}</span>
                </span>
              ))}
            </div>
          ) : null}
        </div>

        {density === "full" ? (
          <>
            <div className="fl-tables-wrap">
              <div className="fl-table-col">
                <div className="fl-sec-head">
                  <span className="fl-sec-title">
                    Subscriptions{" "}
                    <span className="fl-sec-tok">· {period.subscriptionTokensLabel}</span>
                  </span>
                  <span className="fl-col-lbl">
                    {period.subscriptionRows.length > 0 ? "Tokens" : ""}
                  </span>
                  <span className="fl-col-lbl">
                    {period.subscriptionRows.length > 0 ? "Plan" : ""}
                  </span>
                </div>
                <div className="fl-rows-list">
                  {period.subscriptionRows.length > 0 ? (
                    period.subscriptionRows.map((row) => (
                      <div key={row.id} className="fl-t-line">
                        <span className="fl-t-name">
                          <LogoBadge id={row.id} label={row.name} />
                          <span className="fl-t-name-txt">{row.name}</span>
                        </span>
                        <span className="fl-t-tok" title={row.inOutLabel}>
                          {row.tokensLabel}
                        </span>
                        <span className="fl-t-plan">{row.planLabel}</span>
                      </div>
                    ))
                  ) : (
                    <div className="fl-t-empty">No subscription usage</div>
                  )}
                </div>
              </div>

              <div className="fl-table-col">
                <div className="fl-sec-head">
                  <span className="fl-sec-title">
                    Metered APIs{" "}
                    <span className="fl-sec-tok">· {period.apiTokensLabel}</span>
                  </span>
                  <span className="fl-col-lbl">
                    {period.meteredApiRows.length > 0 ? "Tokens" : ""}
                  </span>
                  <span className="fl-col-lbl">
                    {period.meteredApiRows.length > 0 ? "Paid" : ""}
                  </span>
                </div>
                <div className="fl-rows-list">
                  {period.meteredApiRows.length > 0 ? (
                    period.meteredApiRows.map((row) => (
                      <div key={row.id} className="fl-t-line">
                        <span className="fl-t-name">
                          <LogoBadge id={row.id} label={row.name} />
                          <span className="fl-t-name-txt">{row.name}</span>
                        </span>
                        <span className="fl-t-tok" title={row.inOutLabel}>
                          {row.tokensLabel}
                        </span>
                        <span className="fl-t-money">
                          {row.paidLabel}
                          {row.deltaLabel ? (
                            <>
                              {" "}
                              <span
                                className={
                                  row.isSaved ? "fl-saved-delta" : "fl-can-save-delta"
                                }
                              >
                                ({row.deltaLabel})
                              </span>
                            </>
                          ) : null}
                        </span>
                      </div>
                    ))
                  ) : (
                    <div className="fl-t-empty">No metered API usage</div>
                  )}
                </div>
              </div>
            </div>

            {showCanSave && report.mode === "zero-key" ? (
              <div className="fl-save-foot">
                <span className="fl-save-foot-left">
                  <FluenceMark size={15} />
                  <span>
                    Can save <strong>{period.canSaveLabel}</strong> on metered APIs via Fluence
                  </span>
                </span>
                <span className="fl-save-foot-actions">
                  <button
                    type="button"
                    className="fl-inline-cmd fl-mono"
                    onClick={() => void handleCopyInit()}
                  >
                    <span>{copied ? "Copied" : report.initCommand}</span>
                    {copied ? <CheckIcon /> : <CopyIcon />}
                  </button>
                  <UrlLink
                    className="fl-inline-link"
                    href={report.signupUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Open Fluence →
                  </UrlLink>
                </span>
              </div>
            ) : null}
          </>
        ) : null}
      </div>
    </div>
  );
}

/** Strictly thread-only 256px neutral receipt card (never shows global totals, plan, or balance). */
function ThreadReceiptCard({ receipt }: { receipt: ThreadReceiptDto }) {
  const showSaved = receipt.savedUsd > 0;
  const showCanSave = !showSaved && receipt.canSaveUsd > 0;
  return (
    <div className="fl-spend-root">
      <div className="fl-bb-pop">
        <div className="fl-bb-pop-head">
          <span className="fl-bb-pop-title">Thread</span>
          <span className="fl-bb-pop-summary fl-mono">
            <strong>{receipt.paidLabel}</strong>
            <span className="fl-dot">·</span>
            <span>{receipt.tokensLabel}</span>
          </span>
        </div>

        <div className="fl-bb-tok-strip">
          <div className="fl-bb-tok-cell">
            <span className="fl-bb-tok-k">In</span>
            <span className="fl-bb-tok-v fl-mono">{receipt.inputTokensLabel}</span>
          </div>
          <div className="fl-bb-tok-cell">
            <span className="fl-bb-tok-k">Out</span>
            <span className="fl-bb-tok-v fl-mono">{receipt.outputTokensLabel}</span>
          </div>
          <div className="fl-bb-tok-cell" title={`${receipt.cachedTokensLabel} cached`}>
            <span className="fl-bb-tok-k">Cached</span>
            <span className="fl-bb-tok-v fl-mono">{receipt.cachedLabel}</span>
          </div>
        </div>

        <div className="fl-bb-pop-meta">
          <div className="fl-bb-kv">
            <span className="fl-bb-k">Model</span>
            <span className="fl-bb-v fl-mono">{receipt.model}</span>
          </div>
          {showSaved ? (
            <div className="fl-bb-kv">
              <span className="fl-bb-k">Saved</span>
              <span className="fl-bb-v fl-bb-v-save fl-mono">
                <FluenceMark size={15} />
                <span>
                  {receipt.savedDeltaLabel}
                  {receipt.discountPct > 0 ? ` (${receipt.pctLabel})` : ""}
                </span>
              </span>
            </div>
          ) : null}
          {showCanSave ? (
            <div className="fl-bb-kv">
              <span className="fl-bb-k">Can save</span>
              <span className="fl-bb-v fl-bb-v-cansave fl-mono">
                <FluenceMark size={15} />
                <span>
                  {receipt.canSaveLabel}
                  {receipt.canSavePctLabel ? ` (${receipt.canSavePctLabel})` : ""}
                </span>
              </span>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}

interface ThreadHeaderActionProps {
  threadId: string;
  projectId: string | null;
  isCompactViewport: boolean;
}

function ThreadHeaderSpendAction({
  threadId,
  isCompactViewport,
}: ThreadHeaderActionProps) {
  const receipt = useThreadReceiptData(threadId);
  const [openState, setOpenState] = useState<{
    threadId: string;
    top: number;
    right: number;
  } | null>(null);
  const pillRef = useRef<HTMLButtonElement | null>(null);
  const popRef = useRef<HTMLDivElement | null>(null);

  const open = openState?.threadId === threadId;

  const measureCoords = useCallback((): { top: number; right: number } | null => {
    const el = pillRef.current;
    if (!el || typeof window === "undefined") return null;
    const rect = el.getBoundingClientRect();
    const rawRight = window.innerWidth - rect.right;
    const maxRight = Math.max(8, window.innerWidth - 264);
    return {
      top: Math.round(rect.bottom + 6),
      right: Math.round(Math.max(8, Math.min(maxRight, rawRight))),
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: MouseEvent) => {
      const target = event.target as Node | null;
      if (!target) return;
      if (pillRef.current?.contains(target) || popRef.current?.contains(target)) {
        return;
      }
      setOpenState(null);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpenState(null);
      }
    };
    const onReposition = () => {
      const next = measureCoords();
      if (next) {
        setOpenState((prev) => (prev?.threadId === threadId ? { threadId, ...next } : prev));
      }
    };

    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    window.addEventListener("resize", onReposition);
    window.addEventListener("scroll", onReposition, true);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("resize", onReposition);
      window.removeEventListener("scroll", onReposition, true);
    };
  }, [open, threadId, measureCoords]);

  if (!receipt?.hasData) return null;

  return (
    <span className="fl-spend-root fl-bb-header-slot">
      <button
        ref={pillRef}
        type="button"
        className="fl-bb-pill fl-mono"
        aria-expanded={open}
        aria-haspopup="dialog"
        title={`${receipt.paidLabel} · ${receipt.inputTokensLabel} in / ${receipt.outputTokensLabel} out · ${receipt.cachedLabel} cached`}
        onClick={(event) => {
          event.stopPropagation();
          if (open) {
            setOpenState(null);
            return;
          }
          const measured = measureCoords() ?? { top: 44, right: 16 };
          setOpenState({ threadId, ...measured });
        }}
      >
        <span className="fl-bb-pill-paid">{receipt.paidLabel}</span>
        {!isCompactViewport ? (
          <>
            <span className="fl-bb-pill-dot">·</span>
            <span className="fl-bb-pill-tok">{receipt.tokensLabel}</span>
          </>
        ) : null}
        <CaretIcon />
      </button>
      {open && openState && typeof document !== "undefined"
        ? createPortal(
            <div
              ref={popRef}
              role="dialog"
              aria-label="Thread spend"
              className="fl-spend-root fl-bb-floating-pop"
              style={{
                position: "fixed",
                top: `${openState.top}px`,
                right: `${openState.right}px`,
                zIndex: 9999,
              }}
            >
              <ThreadReceiptCard receipt={receipt} />
            </div>,
            document.body,
          )
        : null}
    </span>
  );
}

function ThreadSpendInfoSection({ threadId }: ExperimentalThreadInfoProps) {
  const receipt = useThreadReceiptData(threadId);
  if (!receipt?.hasData) return null;

  return (
    <InfoSection label="Thread spend">
      <ThreadReceiptCard receipt={receipt} />
    </InfoSection>
  );
}

function SpendNavPanel() {
  return (
    <div className="fl-page-scroll">
      <div className="fl-page-inner">
        <AgentUsageSpendWidget defaultDensity="full" />
      </div>
    </div>
  );
}

function SpendHomepageSection() {
  return <AgentUsageSpendWidget defaultDensity="folded" persistDensity />;
}

function SpendSettingsSection() {
  return <AgentUsageSpendWidget defaultDensity="full" />;
}

export default definePluginApp((app) => {
  app.slots.navPanel({
    id: "spend",
    title: "AI Spend",
    icon: "Activity",
    path: "spend",
    component: SpendNavPanel,
  });

  app.slots.homepageSection({
    id: "agent-api-spend",
    title: "AI Spend",
    component: SpendHomepageSection,
  });

  app.slots.settingsSection({
    id: "spend-overview",
    title: "AI Spend",
    component: SpendSettingsSection,
  });

  const slotsWithHeader = app.slots as typeof app.slots & {
    experimental_threadHeaderAction?: (registration: {
      id: string;
      title: string;
      component: React.ComponentType<ThreadHeaderActionProps>;
    }) => void;
  };
  slotsWithHeader.experimental_threadHeaderAction?.({
    id: "thread-spend",
    title: "Thread spend",
    component: ThreadHeaderSpendAction,
  });

  app.slots.experimental_threadInfoSection({
    id: "thread-spend-info",
    group: experimental_THREAD_INFO_SECTION_GROUPS.related,
    order: 40,
    component: ThreadSpendInfoSection,
  });
});
