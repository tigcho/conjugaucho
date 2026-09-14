export const PROGRESS_VERSION = 2;
export const PROGRESS_STORAGE_KEY = "conjugaucho:progress";
export const MASTERED_STAGE = 3;

const DAY_MS = 24 * 60 * 60 * 1000;
const SUCCESS_INTERVALS = [5 / 1440, 1, 3, 7, 21, 60];

export function localDay(date = new Date()) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

export function emptyProgress() {
  return { version: PROGRESS_VERSION, resetId: 'initial', items: {}, days: {} };
}

const count = value => Number.isFinite(Number(value)) ? Math.min(Number.MAX_SAFE_INTEGER, Math.max(0, Math.floor(Number(value)))) : 0;
const dateString = value => typeof value === 'string' && Number.isFinite(Date.parse(value)) ? new Date(value).toISOString() : null;

export function sanitizeProgress(value) {
  if (!value || typeof value !== "object" || ![1, PROGRESS_VERSION].includes(value.version)) {
    return emptyProgress();
  }

  const items = {};
  if (value.items && typeof value.items === "object") {
    for (const [key, item] of Object.entries(value.items)) {
      if (!item || typeof item !== "object" || Array.isArray(item) || !/^(vocab|grammar|conjugation):[\p{L}\d_:-]+$/u.test(key)) continue;
      items[key] = {
        attempts: count(item.attempts),
        correct: count(item.correct),
        stage: Math.min(5, count(item.stage)),
        wrongCount: count(item.wrongCount),
        streak: count(item.streak),
        lastSeenAt: dateString(item.lastSeenAt),
        nextDueAt: dateString(item.nextDueAt),
      };
    }
  }
  const days = {};
  for (const [day, count] of Object.entries(value.days ?? {})) {
    if (/^\d{4}-\d{2}-\d{2}$/.test(day) && Number.isFinite(count) && count >= 0) days[day] = Math.floor(count);
  }
  return { version: PROGRESS_VERSION, resetId: typeof value.resetId === 'string' ? value.resetId : 'initial', items, days };
}

export function readProgressStatus(storage) {
  try {
    const raw = storage.getItem(PROGRESS_STORAGE_KEY);
    if (!raw) return { progress: emptyProgress(), error: null };
    const value = JSON.parse(raw);
    if (!value || ![1, PROGRESS_VERSION].includes(value.version) || !value.items || typeof value.items !== 'object' || Array.isArray(value.items)) throw new Error('Invalid progress');
    return { progress: sanitizeProgress(value), error: null };
  } catch { return { progress: emptyProgress(), error: 'No pudimos leer tu progreso guardado. No lo vamos a reemplazar. Podés practicar sin guardar o reiniciarlo desde Configuración.' }; }
}

export function readProgress(storage) {
  try {
    const raw = storage?.getItem(PROGRESS_STORAGE_KEY);
    return raw ? sanitizeProgress(JSON.parse(raw)) : emptyProgress();
  } catch {
    return emptyProgress();
  }
}

export function writeProgress(storage, progress) {
  try {
    storage?.setItem(PROGRESS_STORAGE_KEY, JSON.stringify(sanitizeProgress(progress)));
    return Boolean(storage);
  } catch {
    return false;
  }
}

export function recordProgressResult(progress, key, result, now = new Date()) {
  const rating = typeof result === "boolean" ? (result ? "known" : "unknown") : result;
  if (!["known", "almost", "unknown"].includes(rating)) return progress;
  const isCorrect = rating === "known";
  const safe = sanitizeProgress(progress);
  const previous = safe.items[key] ?? {
    attempts: 0,
    correct: 0,
    stage: 0,
    streak: 0,
  };
  const stage = isCorrect
    ? Math.min(5, previous.stage + 1)
    : rating === "almost" ? previous.stage : Math.max(0, previous.stage - 1);
  const intervalDays = isCorrect ? SUCCESS_INTERVALS[stage] : rating === "almost" ? 0.5 : 5 / 1440;
  const timestamp = now instanceof Date ? now : new Date(now);

  return {
    ...safe,
    days: { ...safe.days, [localDay(timestamp)]: (safe.days[localDay(timestamp)] ?? 0) + 1 },
    items: {
      ...safe.items,
      [key]: {
        attempts: previous.attempts + 1,
        correct: previous.correct + (isCorrect ? 1 : 0),
        wrongCount: (previous.wrongCount ?? 0) + (rating === "unknown" ? 1 : 0),
        stage,
        streak: isCorrect ? previous.streak + 1 : 0,
        lastSeenAt: timestamp.toISOString(),
        nextDueAt: new Date(timestamp.getTime() + intervalDays * DAY_MS).toISOString(),
      },
    },
  };
}

export function vocabProgressKey(item) {
  return `vocab:${item.id}`;
}

export function grammarProgressKey(topic, item) {
  return `grammar:${topic}:${item.id}`;
}

export function conjugationProgressKey(item) {
  return `conjugation:${item.verb.lemma}:${item.tense}:${item.pronounKey}`;
}
