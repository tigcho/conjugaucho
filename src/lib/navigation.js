const SUBJECTS = ['vocab', 'conjugation', 'grammar'];
const isItem = item => item && typeof item.key === 'string' && SUBJECTS.includes(item.type)
  && (item.type === 'grammar' ? typeof item.sentence === 'string' && typeof item.answer === 'string'
    : Array.isArray(item.answers) && item.answers.length > 0 && item.answers.every(a => typeof a === 'string')
      && (item.type === 'vocab' ? typeof item.word === 'string' : typeof item.verb?.lemma === 'string'));

export function readNavigation(state, resetId) {
  const saved = state?.conjugaucho;
  if (!saved || saved.version !== 1 || saved.resetId !== resetId) return {};
  const subject = [...SUBJECTS, 'reading'].includes(saved.subject) ? saved.subject : null;
  const view = saved.view === 'progress' ? 'progress' : 'learn';
  const session = saved.session;
  if (session && (!Array.isArray(session.items) || session.items.length > 5000 || !session.items.every(isItem)
    || !Number.isInteger(session.index) || session.index < 0 || session.index >= session.items.length
    || !session.settings || !['flashcard', 'typing'].includes(session.settings.interaction))) return { subject, view };
  const finished = saved.finished && Number.isInteger(saved.finished.count) && Number.isInteger(saved.finished.known) ? saved.finished : null;
  return { subject, view, session: session ?? null, finished };
}

export function writeNavigation(history, snapshot, resetId) {
  const state = { conjugaucho: { ...snapshot, version: 1, resetId } };
  try { history.replaceState(state, ''); }
  catch {
    // Some browsers cap history payloads. Keep the app usable even for a large Zen pool.
    try { history.replaceState({ conjugaucho: { ...state.conjugaucho, session: null } }, ''); } catch { /* Navigation still works in memory. */ }
  }
}
