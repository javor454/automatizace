// Single source of truth for hidden bugs (Bxx), sabotages (Pxx) and feature switches.
// Bugs and features come from progress/bugs.json (written by Akademie); the control API can
// temporarily override everything (Akademie verifier). Sabotages exist only in the override.
import { readFileSync, watchFile, existsSync } from 'node:fs';
import { config } from './config.ts';

type FlagState = { active: string[]; sabotage: string[]; features: Record<string, boolean> };

const EMPTY: FlagState = { active: [], sabotage: [], features: {} };
let fileState: FlagState = EMPTY;
let override: FlagState | null = null;

function readFileState(): FlagState {
  if (!existsSync(config.bugStateFile)) return EMPTY;
  try {
    const json = JSON.parse(readFileSync(config.bugStateFile, 'utf8'));
    return {
      active: Array.isArray(json.active) ? json.active : [],
      sabotage: [],
      features: json.features && typeof json.features === 'object' ? json.features : {},
    };
  } catch {
    // Half-written file during an atomic rename — keep the previous state.
    return fileState;
  }
}

export function initFlags() {
  fileState = readFileState();
  // Polling survives atomic rename (write tmp + rename) unlike fs.watch.
  watchFile(config.bugStateFile, { interval: 300 }, () => {
    fileState = readFileState();
  });
}

const current = () => override ?? fileState;

export const isBug = (id: string) => current().active.includes(id);
export const isSabotage = (id: string) => current().sabotage.includes(id);
export const feature = (name: string) => current().features[name] === true;

export function setOverride(next: Partial<FlagState>) {
  override = {
    active: next.active ?? [],
    sabotage: next.sabotage ?? [],
    features: next.features ?? fileState.features,
  };
}

export function clearOverride() {
  override = null;
}

export function flagSnapshot() {
  return { source: override ? 'override' : 'file', ...current() };
}
