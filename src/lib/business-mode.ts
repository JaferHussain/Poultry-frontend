// Business modes (B2B brokerage, B2C urban/city, offal) and their configuration.
// The available, active and default modes come from build-time environment values (same names as the original
// NEXT_PUBLIC_* variables, exposed to Vite as VITE_*), with the original defaults.

export type BusinessMode = string;

export type BusinessModeOption = {
  value: BusinessMode;
  label: string;
  shortLabel: string;
};

const DEFAULT_OPTIONS: BusinessModeOption[] = [
  { value: "B2B", label: "Brokerage", shortLabel: "B2B" },
  { value: "B2C", label: "Urban/City", shortLabel: "B2C" },
  { value: "OFFAL", label: "Offal", shortLabel: "OFFAL" }
];

/** Presets accepted by the legacy BUSINESS_MODES setting. */
const MODE_PRESETS: Record<string, BusinessMode[]> = {
  B2B_ONLY: ["B2B"],
  B2C_ONLY: ["B2C"],
  OFFAL_ONLY: ["OFFAL"],
  BOTH: ["B2B", "B2C"],
  ALL: ["B2B", "B2C", "OFFAL"]
};

const BUILD_ENV: Record<string, string | undefined> = {
  NEXT_PUBLIC_ALL_BUSINESS_MODES: import.meta.env.VITE_ALL_BUSINESS_MODES ?? "B2B:Brokerage,B2C:Urban/City,OFFAL:Offal",
  NEXT_PUBLIC_ACTIVE_BUSINESS_MODES: import.meta.env.VITE_ACTIVE_BUSINESS_MODES ?? "B2B,B2C,OFFAL",
  NEXT_PUBLIC_DEFAULT_BUSINESS_MODE: import.meta.env.VITE_DEFAULT_BUSINESS_MODE ?? "B2B",
  NEXT_PUBLIC_BUSINESS_MODES: import.meta.env.VITE_BUSINESS_MODES
};

const BADGE_STYLES = [
  {
    badgeClassName:
      "bg-emerald-100 text-emerald-700 border-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-400 dark:border-emerald-800",
    subtleClassName: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
    textClassName: "text-emerald-600 dark:text-emerald-400"
  },
  {
    badgeClassName: "bg-blue-100 text-blue-700 border-blue-200 dark:bg-blue-900/30 dark:text-blue-400 dark:border-blue-800",
    subtleClassName: "bg-blue-500/10 text-blue-600 dark:text-blue-400",
    textClassName: "text-blue-600 dark:text-blue-400"
  },
  {
    badgeClassName:
      "bg-amber-100 text-amber-700 border-amber-200 dark:bg-amber-900/30 dark:text-amber-400 dark:border-amber-800",
    subtleClassName: "bg-amber-500/10 text-amber-600 dark:text-amber-400",
    textClassName: "text-amber-600 dark:text-amber-400"
  },
  {
    badgeClassName: "bg-rose-100 text-rose-700 border-rose-200 dark:bg-rose-900/30 dark:text-rose-400 dark:border-rose-800",
    subtleClassName: "bg-rose-500/10 text-rose-600 dark:text-rose-400",
    textClassName: "text-rose-600 dark:text-rose-400"
  },
  {
    badgeClassName:
      "bg-violet-100 text-violet-700 border-violet-200 dark:bg-violet-900/30 dark:text-violet-400 dark:border-violet-800",
    subtleClassName: "bg-violet-500/10 text-violet-600 dark:text-violet-400",
    textClassName: "text-violet-600 dark:text-violet-400"
  },
  {
    badgeClassName: "bg-cyan-100 text-cyan-700 border-cyan-200 dark:bg-cyan-900/30 dark:text-cyan-400 dark:border-cyan-800",
    subtleClassName: "bg-cyan-500/10 text-cyan-600 dark:text-cyan-400",
    textClassName: "text-cyan-600 dark:text-cyan-400"
  }
];

/** "urban city" / "urban-city" -> "URBAN_CITY" */
function toModeKey(value: string) {
  return value.trim().replace(/[\s-]+/g, "_").toUpperCase();
}

/** "URBAN_CITY" -> "Urban City" */
function toModeLabel(value: string) {
  return value
    .toLowerCase()
    .split("_")
    .filter(Boolean)
    .map(word => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

function createOption(value: BusinessMode, label?: string, shortLabel?: string): BusinessModeOption {
  return {
    value,
    label: label?.trim() || toModeLabel(value),
    shortLabel: shortLabel?.trim() || value
  };
}

/** First non-empty value of the given environment names. */
function readEnv(...names: string[]) {
  for (const name of names) {
    const value = name in BUILD_ENV ? BUILD_ENV[name] : undefined;
    if (typeof value === "string" && value.trim()) return value.trim();
  }
  return undefined;
}

function splitList(value: string) {
  return value
    .split(/[,\n;]/)
    .map(item => item.trim())
    .filter(Boolean);
}

/** "B2C:Urban/City" or "B2C=Urban/City" or "B2C" -> option */
function parseOption(entry: string): BusinessModeOption | null {
  const text = entry.trim();
  if (!text) return null;
  const separator = text.search(/[:=]/);
  if (separator === -1) {
    const value = toModeKey(text);
    return value ? createOption(value) : null;
  }
  const value = toModeKey(text.slice(0, separator));
  const label = text.slice(separator + 1);
  return value ? createOption(value, label || undefined) : null;
}

function uniqueOptions(options: BusinessModeOption[]) {
  const byValue = new Map<BusinessMode, BusinessModeOption>();
  for (const option of options) if (!byValue.has(option.value)) byValue.set(option.value, option);
  return Array.from(byValue.values());
}

function parseModeList(value: string | undefined): BusinessMode[] {
  if (!value) return [];
  return Array.from(new Set(splitList(value).map(toModeKey).filter(Boolean)));
}

/** Legacy BUSINESS_MODES setting: a preset name or a list of modes. */
function readLegacyModes(): BusinessMode[] {
  const value = readEnv("NEXT_PUBLIC_BUSINESS_MODES", "BUSINESS_MODES");
  if (!value) return [];
  return MODE_PRESETS[toModeKey(value)] || parseModeList(value);
}

function firstMode(options: BusinessModeOption[]) {
  return options[0]?.value || DEFAULT_OPTIONS[0].value;
}

const config = (() => {
  const allOptions = (raw => {
    if (!raw) return DEFAULT_OPTIONS;
    const parsed = uniqueOptions(
      splitList(raw)
        .map(parseOption)
        .filter((option): option is BusinessModeOption => option !== null)
    );
    return parsed.length > 0 ? parsed : DEFAULT_OPTIONS;
  })(readEnv("NEXT_PUBLIC_ALL_BUSINESS_MODES", "ALL_BUSINESS_MODES"));
  const allModeSet = new Set(allOptions.map(option => option.value));

  const configuredActive = parseModeList(readEnv("NEXT_PUBLIC_ACTIVE_BUSINESS_MODES", "ACTIVE_BUSINESS_MODES")).filter(
    mode => allModeSet.has(mode)
  );
  const legacyActive = readLegacyModes().filter(mode => allModeSet.has(mode));
  let activeModes = configuredActive;
  if (activeModes.length === 0) activeModes = legacyActive;
  if (activeModes.length === 0) activeModes = allOptions.map(option => option.value);
  if (activeModes.length === 0) activeModes = [firstMode(allOptions)];

  const activeModeSet = new Set(activeModes);
  const activeOptions = allOptions.filter(option => activeModeSet.has(option.value));
  const configuredDefault = toModeKey(readEnv("NEXT_PUBLIC_DEFAULT_BUSINESS_MODE", "DEFAULT_BUSINESS_MODE") || "");
  const defaultMode = activeModeSet.has(configuredDefault)
    ? configuredDefault
    : activeOptions[0]?.value || firstMode(allOptions);

  return { allOptions, allModeSet, activeOptions, activeModeSet, defaultMode };
})();

function styleIndex(mode: BusinessMode) {
  const index = config.allOptions.findIndex(option => option.value === mode);
  if (index >= 0) return index % BADGE_STYLES.length;
  let sum = 0;
  for (const char of mode) sum += char.charCodeAt(0);
  return sum % BADGE_STYLES.length;
}

function getOption(mode: BusinessMode) {
  return config.allOptions.find(option => option.value === mode) || createOption(mode);
}

function getStyle(mode: BusinessMode) {
  return BADGE_STYLES[styleIndex(mode)];
}

/** The mode key when `value` names an active mode, otherwise null. */
function toActiveMode(value: unknown): BusinessMode | null {
  if (typeof value !== "string") return null;
  const mode = toModeKey(value);
  if (!mode) return null;
  return config.activeModeSet.has(mode) ? mode : null;
}

export function getActiveBusinessModeOptions() {
  return config.activeOptions;
}

export function getActiveBusinessModes() {
  return config.activeOptions.map(option => option.value);
}

export function isActiveBusinessMode(value: unknown) {
  return toActiveMode(value) !== null;
}

export function hasMultipleBusinessModes() {
  return config.activeOptions.length > 1;
}

export function getDefaultBusinessMode() {
  return config.defaultMode;
}

export function getBusinessModeLabel(mode: BusinessMode) {
  return getOption(mode).label;
}

export function getBusinessModeDisplayLabel(mode: BusinessMode) {
  const option = getOption(mode);
  return option.label === option.shortLabel ? option.label : option.label + " (" + option.shortLabel + ")";
}

export function getBusinessModeBadgeClassName(mode: BusinessMode) {
  return getStyle(mode).badgeClassName;
}

export function getBusinessModeSubtleClassName(mode: BusinessMode) {
  return getStyle(mode).subtleClassName;
}

export function getBusinessModeTextClassName(mode: BusinessMode) {
  return getStyle(mode).textClassName;
}

/** The active mode named by `value`, else `fallback` if active, else the default mode. */
export function normalizeBusinessMode(value: unknown, fallback: BusinessMode = getDefaultBusinessMode()): BusinessMode {
  return toActiveMode(value) || toActiveMode(fallback) || getDefaultBusinessMode();
}
