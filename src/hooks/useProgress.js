import { useEffect, useRef, useState } from "react";
import {
  emptyProgress,
  readProgressStatus,
  PROGRESS_STORAGE_KEY,
  recordProgressResult,
  writeProgress,
} from "../lib/progress";

function read() {
  try { return readProgressStatus(window.localStorage); }
  catch { return { progress: emptyProgress(), error: 'El navegador bloqueó el almacenamiento. Podés practicar, pero los cambios no se guardarán.' }; }
}

export function useProgress() {
  const [state, setState] = useState(read);
  const current = useRef(state);
  function update(next) { current.current = next; setState(next); }
  useEffect(() => {
    function sync(event) {
      if (event.key === PROGRESS_STORAGE_KEY || event.key === null) {
        const next = read();
        if (next.progress.resetId !== current.current.progress.resetId) window.dispatchEvent(new Event('conjugaucho:progress-reset'));
        current.current = next;
        setState(next);
      }
    }
    window.addEventListener('storage', sync);
    return () => window.removeEventListener('storage', sync);
  }, []);
  function save(progress) {
    let saved = false;
    try { saved = writeProgress(window.localStorage, progress); } catch { /* Private browsing can block storage. */ }
    update({ progress, error: saved ? null : 'No pudimos guardar tu progreso. Mantené esta pestaña abierta y permití el almacenamiento del sitio antes de continuar.' });
  }
  function recordResult(key, rating) {
    if (!key) return;
    const commit = () => {
      const disk = read();
      const base = current.current.error || disk.error ? current.current.progress : disk.progress;
      const progress = recordProgressResult(base, key, rating);
      if (disk.error) update({ progress, error: disk.error });
      else save(progress);
    };
    if (navigator.locks) navigator.locks.request(PROGRESS_STORAGE_KEY, commit).catch(() => update({ ...current.current, error: 'No pudimos guardar esta respuesta. Recargá y volvé a intentarlo.' }));
    else commit();
  }
  function resetProgress() {
    const commit = () => save({ ...emptyProgress(), resetId: crypto.randomUUID() });
    if (navigator.locks) navigator.locks.request(PROGRESS_STORAGE_KEY, commit).catch(() => update({ ...current.current, error: 'No pudimos reiniciar el progreso. Volvé a intentarlo.' }));
    else commit();
  }
  return { progress: state.progress, storageError: state.error, recordResult, resetProgress };
}
