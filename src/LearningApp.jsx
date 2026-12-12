import { useEffect, useRef, useState } from 'react';
import { CapybaraMascot } from './App.jsx';
import { PRONOUNS, TENSES, normalizeAnswer, normalizeAnswerStrict } from './lib/conjugate';
import { useProgress } from './hooks/useProgress';
import { localDay, MASTERED_STAGE } from './lib/progress';
import { SUBJECTS, TRACKS, readSettings, availableTracks, trackItems, learningPool, buildQueue, zenPool } from './lib/learning';
import './LearningApp.css';
import ReadingRoom from './ReadingRoom';
import { readNavigation, writeNavigation } from './lib/navigation';
import Pronunciation from './Pronunciation';
import { exercisePronunciation } from './lib/pronunciation';
import LearningHome from './LearningHome';

const counted = (count, singular, plural) => `${count} ${count === 1 ? singular : plural}`;
const RATINGS = [['unknown', 'No sabía', '1'], ['almost', 'Casi', '2'], ['known', 'Lo sabía', '3']];
const SUBJECT_GUIDES = {
  vocab: { description: 'Vocabulario regional y expresiones de uso cotidiano.', example: 'che · bondi · laburo' },
  conjugation: { description: 'Conjugación con vos y otros pronombres.', example: 'Vos hablás · vos tenés · vos podés' },
  grammar: { description: 'Por/para, ser/estar y tiempos del pasado.', example: 'Por o para · ser o estar · los pasados' },
};
const TOPIC_DESCRIPTIONS = {
  esencial: 'Che, dale, posta, copado y bárbaro.', comida: 'Frutilla, pochoclo, birra y morfar.',
  calle: 'Bondi, subte, vereda y nafta.', trabajo: 'Laburo, guita, luca y mango.',
  jerga: 'Expresiones informales y cuándo usarlas.', cotidiana: 'Vocabulario de uso cotidiano.',
  presente: 'Lo que hacés y lo que pasa ahora.', irregular: 'Tener, venir, poder y otros verbos irregulares.',
  preterito: 'Lo que pasó y terminó.', imperfecto: 'Hábitos, descripciones y recuerdos.',
  imperativo: 'Invitaciones, indicaciones y pedidos con vos.', subjuntivo: 'Deseos, dudas y posibilidades.',
  porpara: 'Causa, propósito y destinatario.', serestar: 'Identidad, estados y ubicación.',
  pasttense: 'Elegí cómo contar lo que pasó.', 'lecturas-vocab': 'Palabras que aparecen en los poemas y microcuentos.',
  'lecturas-verbs': 'Los verbos de toda la colección, en tus tiempos elegidos.',
};
function ResponseMode({ settings, setSettings }) {
  return <fieldset className="response-mode"><legend>Modo de respuesta</legend>{[['flashcard', 'Tarjetas'], ['typing', 'Escribir']].map(([value, label]) => <label key={value}><input type="radio" name="quick-interaction" checked={settings.interaction === value} onChange={() => setSettings(state => ({ ...state, interaction: value }))} />{label}</label>)}</fieldset>;
}


function Settings({ settings, setSettings, onReset }) {
  const [confirm, setConfirm] = useState(false);
  function toggle(field, value) {
    setSettings(s => s[field].length === 1 && s[field].includes(value) ? s : ({ ...s, [field]: s[field].includes(value) ? s[field].filter(v => v !== value) : [...s[field], value] }));
  }
  const resetTrigger = useRef(null);
  const cancelReset = useRef(null);
  const wasConfirming = useRef(false);
  useEffect(() => {
    if (confirm) cancelReset.current?.focus();
    else if (wasConfirming.current) resetTrigger.current?.focus();
    wasConfirming.current = confirm;
  }, [confirm]);
  return <section className="learning-settings" id="learning-settings" aria-labelledby="settings-title">
    <header className="settings-heading"><h1 id="settings-title">Configuración</h1><p>Ajustá la apariencia y tus preferencias de práctica.</p></header>
    <section className="settings-section" aria-labelledby="appearance-title">
      <h2 id="appearance-title">Apariencia</h2><p id="appearance-help">El tema se aplica inmediatamente.</p>
      <fieldset aria-describedby="appearance-help"><legend>Tema</legend><div className="settings-options">
        {[['light', 'Claro'], ['dark', 'Oscuro']].map(([value, label]) => <label key={value}><input type="radio" name="theme" checked={settings.theme === value} onChange={() => setSettings(s => ({ ...s, theme: value }))} />{label}</label>)}
      </div></fieldset>
    </section>
    <section className="settings-section" aria-labelledby="practice-title">
      <h2 id="practice-title">Práctica</h2><p id="practice-help">El modo de respuesta y la exigencia de acentos se aplican a la próxima ronda.</p>
      <fieldset aria-describedby="practice-help"><legend>Modo de respuesta</legend><div className="settings-options">
        {[['flashcard', 'Tarjetas'], ['typing', 'Escribir']].map(([value, label]) => <label key={value}><input type="radio" name="interaction" checked={settings.interaction === value} onChange={() => setSettings(s => ({ ...s, interaction: value }))} />{label}</label>)}
      </div><label><input type="checkbox" checked={settings.accents} onChange={e => setSettings(s => ({ ...s, accents: e.target.checked }))} />Exigir acentos</label></fieldset>
      <fieldset><legend>Meta diaria</legend><div className="settings-options">
        {[[10, '10 — tranquilo'], [20, '20 — normal'], [40, '40 — intenso'], [0, 'Sin meta']].map(([value, label]) => <label key={value}><input type="radio" name="goal" checked={settings.goal === value} onChange={() => setSettings(s => ({ ...s, goal: value }))} />{label}</label>)}
      </div></fieldset>
    </section>
    <section className="settings-section" aria-labelledby="conjugation-title">
      <h2 id="conjugation-title">Conjugación</h2><p id="conjugation-help">Los filtros se aplican a las próximas rondas. Elegí al menos un tiempo y un pronombre. Los recorridos se adaptan a tu selección; futuro y condicional están en Práctica libre.</p>
      <div className="settings-conjugation">
        <fieldset aria-describedby="conjugation-help"><legend>Tiempos verbales</legend>
          {TENSES.map(t => <label key={t.key}><input type="checkbox" disabled={settings.tenses.length === 1 && settings.tenses.includes(t.key)} checked={settings.tenses.includes(t.key)} onChange={() => toggle('tenses', t.key)} />{t.label}</label>)}
        </fieldset>
        <fieldset aria-describedby="conjugation-help"><legend>Pronombres</legend>
          {PRONOUNS.map(p => <label key={p.key}><input type="checkbox" disabled={settings.pronouns.length === 1 && settings.pronouns.includes(p.key)} checked={settings.pronouns.includes(p.key)} onChange={() => toggle('pronouns', p.key)} />{p.label}</label>)}
        </fieldset>
      </div>
    </section>
    <section className="settings-section" aria-labelledby="data-title">
      <h2 id="data-title">Datos y progreso</h2><p>Tu progreso y tus ajustes se guardan en este navegador. No se sincronizan con otros dispositivos.</p>
      <div className="settings-reset">
        {confirm ? <div role="group" aria-labelledby="reset-confirm-title" aria-describedby="reset-confirm-help"><p id="reset-confirm-title">¿Borrar todo el progreso y el historial diario?</p><p id="reset-confirm-help">Esta acción no se puede deshacer. Tus preferencias se conservan.</p><div className="settings-reset-actions"><button ref={cancelReset} className="secondary-disclosure" onClick={() => setConfirm(false)}>Cancelar</button><button className="secondary-disclosure settings-reset-confirm" onClick={() => { onReset(); setConfirm(false); }}>Sí, reiniciar</button></div></div>
          : <button ref={resetTrigger} className="quiet-action quiet-action--danger" onClick={() => setConfirm(true)}>Reiniciar progreso</button>}
      </div>
    </section>
  </section>;
}

function Exercise({ item, settings, onRate, onNext, onSkip, zen, last, previousRating = null, previousAnswer = null }) {
  const [revealed, setRevealed] = useState(Boolean(previousRating));
  const [rating, setRating] = useState(previousRating);
  const [value, setValue] = useState('');
  const [help, setHelp] = useState(false);
  const [submitted, setSubmitted] = useState(previousAnswer);
  const rated = useRef(Boolean(previousRating));
  const actionArea = useRef(null);
  const answerInput = useRef(null);
  const grammar = item.type === 'grammar';
  const vocabulary = item.type === 'vocab';
  const typing = !grammar && settings.interaction === 'typing';
  const answers = vocabulary ? [item.word] : item.answers ?? [item.fill ?? item.verb ?? item.answer];
  const pronoun = PRONOUNS.find(p => p.key === item.pronounKey)?.label;
  const tense = TENSES.find(t => t.key === item.tense)?.label;
  const track = TRACKS.find(t => t.id === item.track);
  const norm = settings.accents ? normalizeAnswerStrict : normalizeAnswer;
  const typedCorrect = typing && submitted !== null && answers.some(answer => norm(answer) === norm(submitted));
  const incorrectTypedAnswer = typing && submitted !== null && !typedCorrect;
  function rate(result, answer = null) {
    if (rated.current || (incorrectTypedAnswer && result === 'known')) return;
    rated.current = true;
    onRate(result, answer ?? submitted);
    setRating(result);
    setRevealed(true);
  }
  useEffect(() => {
    if (revealed) actionArea.current?.querySelector('button')?.focus();
    else if (typing) answerInput.current?.focus();
    else actionArea.current?.querySelector('button:not(:disabled)')?.focus();
  }, [revealed, rating, typing]);
  useEffect(() => {
    function shortcut(event) {
      if (event.repeat || event.altKey || event.ctrlKey || event.metaKey || event.target.closest('input,textarea,select,[contenteditable="true"]')) return;
      // Preserve native keyboard behavior for navigation and configuration controls.
      if (event.target.closest('button') && (!event.target.closest('.study-card') || event.target.closest('.quiet-action'))) return;
      if (event.code === 'Space' && (rating || (!grammar && !typing && !revealed))) {
        event.preventDefault();
        if (rating) onNext(); else setRevealed(true);
      } else if (revealed && !rating && !grammar) {
        const result = { 1: 'unknown', 2: 'almost', 3: 'known' }[event.key];
        if (result) { event.preventDefault(); rate(result); }
      }
    }
    window.addEventListener('keydown', shortcut);
    return () => window.removeEventListener('keydown', shortcut);
  });
  const note = revealed && item.usageNote ? item.usageNote : grammar && rating ? item.explain : null;
  const choices = item.track === 'porpara' ? [['por', 'POR'], ['para', 'PARA']]
    : item.track === 'serestar' ? [['ser', 'SER'], ['estar', 'ESTAR']]
      : [['preterite', 'INDEFINIDO'], ['imperfect', 'IMPERFECTO']];
  return <section className="study-composition">
    <div className="study-main">
      <article className="study-card" aria-label={`Ejercicio de ${SUBJECTS[item.type]}`}>
        <header className="exercise-question"><div className="exercise-meta">{item.type === 'conjugation' ? `${tense} · ${pronoun}` : track?.label ?? SUBJECTS[item.type]}</div>
        {grammar ? <p className="study-sentence">{item.sentence.split('___').map((part, i, parts) => <span key={i}>{part}{i < parts.length - 1 && <span className="blank-target">{revealed ? answers[0] : '___'}</span>}</span>)}</p>
          : <div className={`study-word${vocabulary ? ' study-word--meaning' : ''}`}><h2>{vocabulary ? item.clue : item.verb.lemma}</h2>{item.type === 'conjugation' && <small>{item.verb.en}</small>}{vocabulary && item.register && <small className="word-register">{item.register === 'potentially-offensive' ? 'Puede resultar ofensivo' : item.register === 'informal' ? 'Informal' : item.register}</small>}</div>}
        {!grammar && !typing && !revealed && <p className="vocab-question">{vocabulary ? (item.source?.type === 'reading' ? '¿Qué palabra del texto corresponde?' : '¿Cómo lo decís en Argentina?') : '¿Cómo se conjuga?'}</p>}</header>
        {submitted !== null && <p className="submitted-answer">Tu respuesta: <strong>{submitted}</strong></p>}
        {revealed && !grammar && <div className="study-answer" aria-live="polite"><span>Respuesta esperada</span><p>{vocabulary ? item.display ?? item.word : answers.join(' · ')}</p>{item.example && <blockquote>“{item.example}”</blockquote>}</div>}
        {revealed && <Pronunciation audioId={`exercise:${item.key}`} text={exercisePronunciation(item)} label={item.type === 'conjugation' ? 'Escuchar conjugación' : 'Escuchar oración'} />}
        {typing && revealed && submitted !== null && <p role={rating ? undefined : "status"} className="learning-muted answer-feedback" data-correct={typedCorrect}>{typedCorrect ? 'Tu respuesta es correcta.' : 'Tu respuesta no coincide con la respuesta esperada.'}</p>}
        <div className="exercise-actions" ref={actionArea}>
        {rating ? <div className="study-result" data-rating={rating}><span role="status">{({ known: 'Lo sabías', almost: 'Casi', unknown: 'Para repasar' })[rating]}</span><button className="reveal-btn" onClick={onNext}>{last && !zen ? 'Terminar ronda' : 'Siguiente'} <kbd>Espacio</kbd></button></div>
          : grammar ? <div className="study-choices">{choices.map(([key, label]) => <button className="self-assess-btn" key={key} onClick={() => { setSubmitted(label); rate(key === item.answer ? 'known' : 'unknown', label); }}>{label}</button>)}</div>
            : typing && !revealed ? <form className="study-typing" onSubmit={e => { e.preventDefault(); if (!value.trim()) return; setSubmitted(value.trim()); setRevealed(true); }}><label htmlFor="study-answer-input">{vocabulary ? (item.source?.type === 'reading' ? 'Escribí la palabra del texto' : 'Escribí la palabra argentina') : 'Escribí la conjugación'}</label><input ref={answerInput} id="study-answer-input" value={value} onChange={e => setValue(e.target.value)} onKeyDown={e => {
              if (!value.trim() && !e.nativeEvent.isComposing && (e.key === 'Enter' || e.key === ' ')) {
                e.preventDefault();
                if (!e.repeat && !rated.current) { rated.current = true; onSkip(); }
              }
            }} spellCheck={false} autoComplete="off" required /><button className="reveal-btn" disabled={!value.trim()}>Comprobar</button><button type="button" className="quiet-action" onClick={() => setRevealed(true)}>No sé · Mostrar respuesta</button></form>
              : revealed ? <><p className="recall-guidance" id="recall-guidance">{incorrectTypedAnswer ? 'Elegí «No sabía» o «Casi». «Casi» conserva el nivel, sin sumar un acierto.' : '¿Cuánto recordabas antes de ver la respuesta?'}</p><div className="self-assess-row" role="group" aria-label="Evaluar lo que recordabas" aria-describedby="recall-guidance">{RATINGS.map(([key, label, number]) => <button className="self-assess-btn" key={key} disabled={incorrectTypedAnswer && key === 'known'} onClick={() => rate(key)}>{label}<kbd>{number}</kbd></button>)}</div></>
                : <><button className="reveal-btn" onClick={() => setRevealed(true)}>Mostrar respuesta <kbd>Espacio</kbd></button></>}
        </div>
      </article>
      {grammar && <div className="study-help"><button className="secondary-disclosure" aria-expanded={help} aria-controls="study-hint" onClick={() => setHelp(v => !v)}>{help ? 'Ocultar pista' : 'Ver pista'}</button>{help && <p id="study-hint">{item.track === 'porpara' ? 'Por: causa, medio o recorrido. Para: propósito, destinatario o destino.' : item.track === 'serestar' ? 'Ser: identidad y características. Estar: estado y ubicación.' : 'Indefinido: un hecho terminado. Imperfecto: un hábito, una descripción o una acción de fondo.'}</p>}</div>}
    </div>
    {note && <CapybaraMascot>{note}</CapybaraMascot>}
  </section>;
}

export default function LearningApp() {
  const { progress, storageError, recordResult, resetProgress } = useProgress();
  const [initialNavigation] = useState(() => readNavigation(window.history.state, progress.resetId));
  const [settings, setSettingsState] = useState(() => {
    let saved;
    try { saved = readSettings(window.localStorage); } catch { saved = readSettings({ getItem: () => null }); }
    return { ...saved, theme: saved.theme ?? 'dark' };
  });
  const [subject, setSubject] = useState(initialNavigation.subject ?? null);
  const [view, setView] = useState(initialNavigation.view ?? 'learn');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [session, setSession] = useState(initialNavigation.session ?? null);
  const [finished, setFinished] = useState(initialNavigation.finished ?? null);
  const [settingsError, setSettingsError] = useState(false);
  function setSettings(updater) {
    const next = typeof updater === 'function' ? updater(settings) : updater;
    setSettingsState(next);
    try { localStorage.setItem('conjugaucho:settings', JSON.stringify(next)); setSettingsError(false); } catch { setSettingsError(true); }
  }
  const [now, setNow] = useState(() => Date.now());
  // Browser navigation returns to views/rounds, not to every individual card.
  useEffect(() => {
    writeNavigation(window.history, { subject, view, session, finished }, progress.resetId);
  }, [subject, view, session, finished, progress.resetId]);
  useEffect(() => {
    function restore(event) {
      const saved = readNavigation(event.state, progress.resetId);
      setSubject(saved?.subject ?? null);
      setView(saved?.view ?? 'learn');
      setSession(saved?.session ?? null);
      setFinished(saved?.finished ?? null);
      setSettingsOpen(false);
    }
    window.addEventListener('popstate', restore);
    return () => window.removeEventListener('popstate', restore);
  }, [progress.resetId]);
  function pushView() { try { window.history.pushState(window.history.state, ''); } catch { /* Browser navigation unavailable. */ } }
  useEffect(() => {
    document.documentElement.dataset.theme = settings.theme;
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', settings.theme === 'dark' ? '#14140F' : '#FAF8F2');
  }, [settings]);
  useEffect(() => {
    function resetSession() { setSession(null); setFinished(null); }
    window.addEventListener('conjugaucho:progress-reset', resetSession);
    return () => window.removeEventListener('conjugaucho:progress-reset', resetSession);
  }, []);
  useEffect(() => { const timer = setInterval(() => setNow(Date.now()), 30000); return () => clearInterval(timer); }, []);
  const tracks = availableTracks(progress, settings);
  const pool = learningPool(progress, settings);
  const queue = buildQueue(progress, settings, null, now, subject);
  const due = pool.filter(i => progress.items[i.key] && Date.parse(progress.items[i.key].nextDueAt ?? 0) <= now);
  const introduced = Object.values(progress.items);
  const firstVisit = !introduced.length && !Object.values(progress.days ?? {}).some(count => count > 0);
  const today = progress.days?.[localDay()] ?? 0;
  const goalReached = settings.goal > 0 && today >= settings.goal;
  function start(trackId = null, scope = subject) {
    pushView();
    window.scrollTo({ top: 0, behavior: 'instant' });
    const items = buildQueue(progress, settings, trackId, now, scope);
    setFinished(null);
    setSession({ items, index: 0, zen: false, scope, trackId, results: {}, settings: { ...settings } });
    setSettingsOpen(false);
  }
  function startZen() {
    pushView();
    window.scrollTo({ top: 0, behavior: 'instant' });
    const items = zenPool(settings, subject ?? 'vocab');
    const index = Math.floor(Math.random() * items.length);
    setSession({ items, index, zen: true, scope: subject ?? 'vocab', settings: { ...settings }, turn: 0 });
    setFinished(null);
    setSettingsOpen(false);
  }
  function next(skipped = false) {
    const results = skipped ? { ...session.results, [current.key]: 'unknown' } : session.results;
    if (session.zen) {
      const length = session.items.length;
      const index = length > 1 ? (session.index + 1 + Math.floor(Math.random() * (length - 1))) % length : 0;
      setSession(s => ({ ...s, index, turn: s.turn + 1, results: {}, answers: {} }));
    } else if (session.index + 1 >= session.items.length) {
      setFinished({ count: session.items.length, known: Object.values(results).filter(r => r === 'known').length, trackId: session.trackId, scope: session.scope });
      setSession(null);
    } else setSession(s => ({ ...s, results, index: s.index + 1 }));
  }
  function navigate(type) { if (subject !== type || session || finished || view !== 'learn') pushView(); setSubject(type); setSession(null); setFinished(null); setView('learn'); setSettingsOpen(false); window.scrollTo({ top: 0, behavior: 'instant' }); }
  const readingPractice = [
    { id: 'lecturas-vocab', scope: 'vocab', label: 'palabras' },
    { id: 'lecturas-verbs', scope: 'conjugation', label: 'verbos' },
  ].map(track => ({ ...track, ready: buildQueue(progress, settings, track.id, now, track.scope).length > 0 }));
  function practiceReading(track) {
    if (track.ready) {
      setSubject(track.scope);
      setView('learn');
      start(track.id, track.scope);
    } else {
      navigate(track.scope);
      setView('progress');
    }
  }
  const current = session?.items[session.index];
  const activeSubject = settingsOpen ? null : session ? session.scope : subject;
  const sessionCompleted = session ? session.index + (session.results?.[current?.key] ? 1 : 0) : 0;
  const visibleTracks = tracks.filter(t => t.type === subject);
  const startedTracks = visibleTracks.filter(t => trackItems(t, settings).some(i => progress.items[i.key]));
  const remainingTracks = visibleTracks.filter(t => !startedTracks.includes(t));
  function renderTrack(track, detailed = false) {
    const items = trackItems(track, settings);
    const seen = items.filter(i => progress.items[i.key]);
    const retained = seen.filter(i => progress.items[i.key].stage >= MASTERED_STAGE).length;
    const countDue = due.filter(i => i.track === track.id).length;
    const state = countDue ? ['due', 'Para repasar'] : items.length && retained === items.length ? ['mastered', 'Dominado'] : seen.length ? ['started', 'En curso'] : ['new', 'Nuevo'];
    const ready = track.unlocked && buildQueue(progress, settings, track.id, now).length > 0;
    const nextDue = seen.map(i => Date.parse(progress.items[i.key].nextDueAt)).filter(Number.isFinite).sort((a, b) => a - b)[0];
    return <div className={`track-row ${detailed ? '' : 'track-row--compact'}`} key={track.id}><div><h3>{track.label}</h3>{track.unlocked && <span className={`material-state material-state--${state[0]}`}>{state[1]}</span>}
      {!detailed && <p className="topic-description">{TOPIC_DESCRIPTIONS[track.id]}</p>}
      {track.excluded ? <p>No incluido en tus filtros.</p> : !track.unlocked ? <p>Seguí con {track.prerequisite?.label}. {counted(track.prerequisite?.remaining ?? 0, 'forma más para avanzar', 'formas más para avanzar')}.</p>
        : detailed ? <><p>{counted(seen.length, 'ejercicio practicado', 'ejercicios practicados')} · {countDue} para repasar</p><progress value={retained} max={items.length || 1} aria-label={`${track.label}: ${retained} de ${items.length} ejercicios dominados`} /><small>{retained} de {items.length} ejercicios dominados</small></>
          : <p>{countDue ? `${countDue} para repasar` : seen.length ? 'Seguí donde dejaste.' : 'Sin empezar'}</p>}
      {track.unlocked && !ready && <p>{nextDue ? `Próximo repaso: ${new Date(nextDue).toLocaleString('es-AR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}.` : 'No hay ejercicios pendientes ahora.'}</p>}
      </div>{track.excluded ? <button className="secondary-disclosure" onClick={() => { setSettingsOpen(true); window.scrollTo({ top: 0 }); }}>Ajustar filtros</button> : <button className="secondary-disclosure" disabled={!ready} onClick={() => start(track.id)}>{track.unlocked ? 'Practicar' : 'Más adelante'}</button>}</div>;
  }
  return <main className="app learning-app">
    <a className="app-skip" href="#learning-content">Ir al contenido</a>
    <header className="app-navigation" aria-label="Navegación principal">
      <div className="app-brandrow"><div><button className="brand-home" onClick={() => navigate(null)}>CONJU<span>GAUCHO</span></button><p className="brand-description">Español de Argentina</p></div></div>
      <div className="header-actions"><button className="settings-toggle" aria-expanded={settingsOpen} aria-controls="learning-settings" onClick={() => setSettingsOpen(value => !value)}>Configuración</button></div>
      <nav className="button-panel" aria-label="Materias"><button className={`tab-button home-nav${!settingsOpen && !subject && !session ? ' tab-button--active' : ''}`} aria-current={!settingsOpen && !subject && !session ? 'page' : undefined} onClick={() => navigate(null)}>Inicio</button>{Object.entries({ ...SUBJECTS, reading: 'Lecturas' }).map(([key, label]) => <button key={key} className={`tab-button ${activeSubject === key ? 'tab-button--active' : ''}`} aria-current={activeSubject === key ? 'page' : undefined} onClick={() => navigate(key)}>{label.toLocaleUpperCase()}</button>)}</nav>
    </header>
    <section className="learning-workspace" id="learning-content" tabIndex={-1} aria-label={settingsOpen ? "Configuración" : "Tu aprendizaje"}>
    {(storageError || settingsError) && <p className="storage-warning" role="alert">{storageError || 'No pudimos guardar tus ajustes. Solo se aplicarán mientras esta pestaña esté abierta.'}</p>}
    {settingsOpen ? <Settings settings={settings} setSettings={setSettings} onReset={() => { resetProgress(); setSession(null); setFinished(null); }} /> : <>
    {!session && subject && subject !== 'reading' && <nav className="interaction-tabs" aria-label="Área de aprendizaje">{[['learn', 'Aprender'], ['progress', 'Progreso']].map(([key, label]) => <button key={key} className={`interaction-tab ${view === key ? 'interaction-tab--active' : ''}`} aria-current={view === key ? 'page' : undefined} onClick={() => { if (view !== key) pushView(); setView(key); }}>{label}</button>)}</nav>}
    {!session && subject === 'reading' ? <ReadingRoom practiceOptions={readingPractice} onPractice={practiceReading} /> : session ? <>
      <div className="study-toolbar"><div><span>{session.zen ? `Práctica libre · ${SUBJECTS[session.scope]}` : `${session.scope ? SUBJECTS[session.scope] : 'Repaso mixto'} · Ejercicio ${session.index + 1} de ${session.items.length}`}</span>{!session.zen && <small>{session.trackId && `${TRACKS.find(track => track.id === session.trackId)?.label} · `}Hoy: {today}{settings.goal ? ` / ${settings.goal} repasos` : ' repasos'}</small>}{!session.zen && <progress className="session-progress" value={sessionCompleted} max={session.items.length || 1} aria-label={`${sessionCompleted} de ${session.items.length} ejercicios completados en esta ronda`} />}</div><button className="quiet-action" onClick={() => navigate(session.scope ?? null)}>Salir de la ronda</button></div>
      {current ? <Exercise key={`${current.key}:${session.index}:${session.turn ?? 0}`} item={current} settings={session.settings} zen={session.zen} last={session.index === session.items.length - 1} previousRating={session.results?.[current.key]} previousAnswer={session.answers?.[current.key]} onRate={(rating, answer) => { if (!session.zen) recordResult(current.key, rating); setSession(s => ({ ...s, results: { ...s.results, [current.key]: rating }, answers: { ...s.answers, [current.key]: answer } })); }} onNext={() => next()} onSkip={() => { if (!session.zen) recordResult(current.key, 'unknown'); next(true); }} />
        : <section className="learning-empty"><h2>No hay ejercicios disponibles ahora.</h2><p>Revisá tus filtros o volvé cuando llegue el próximo repaso.</p><button className="secondary-disclosure" onClick={() => { setSession(null); setSettingsOpen(true); }}>Ajustar filtros</button></section>}
    </> : <>
      {finished && <section className="round-summary" aria-label="Ronda completada"><h1>Buen repaso.</h1><p>Completaste {counted(finished.count, 'ejercicio', 'ejercicios')}. Evaluaste {finished.known} como «Lo sabía».</p>{goalReached && <p className="learning-muted">Meta cumplida.</p>}<div className="learning-actions"><button className="reveal-btn" disabled={!buildQueue(progress, settings, finished.trackId, now, finished.scope).length} onClick={() => start(finished.trackId, finished.scope)}>Seguir repasando</button><button className="secondary-disclosure" onClick={() => navigate(null)}>Terminar por hoy</button></div></section>}
      {!subject && !finished && <LearningHome progress={progress} settings={settings} queue={queue} due={due} firstVisit={firstVisit} now={now} onStart={() => start(null, null)} />}
      {subject && !finished && view === 'learn' && <section className="today-panel today-panel--subject"><div><h1>{SUBJECTS[subject]}</h1><p className="practice-intro">{SUBJECT_GUIDES[subject].description}</p><p className="subject-example">{SUBJECT_GUIDES[subject].example}</p>{subject !== 'grammar' && <ResponseMode settings={settings} setSettings={setSettings} />}<div className="learning-actions"><button className="reveal-btn" disabled={!queue.length} onClick={() => start()}>Practicar {SUBJECTS[subject].toLocaleLowerCase()}</button><button className="quiet-action" onClick={startZen}>Práctica libre</button></div><p className="learning-muted">{queue.length} ejercicios en esta ronda · La práctica libre no cambia tu progreso.</p></div></section>}
      {subject && !finished && view === 'learn' && <section className="topic-list" aria-labelledby="topic-list-title"><div className="section-heading"><h2 id="topic-list-title">Elegí un tema</h2></div>{visibleTracks.map(track => renderTrack(track))}</section>}
      {subject && !finished && view === 'progress' && <section className="track-list" aria-label="Recorridos de aprendizaje"><h2>Tu progreso</h2>
        {startedTracks.length ? startedTracks.map(t => renderTrack(t, true)) : <p className="learning-muted">Todavía no practicaste esta materia. Empezá desde Aprender.</p>}{remainingTracks.length > 0 && <details className="unstarted-tracks"><summary>Explorar {counted(remainingTracks.length, 'recorrido sin empezar', 'recorridos sin empezar')}</summary>{remainingTracks.map(t => renderTrack(t))}</details>}<details className="progress-explanation"><summary>¿Qué significa «dominado»?</summary><p>Recordaste este ejercicio en varias revisiones y alcanzaste el nivel 3. La barra muestra cuántos ejercicios dominás dentro de este recorrido, según tus filtros actuales.</p></details>
        {subject === 'conjugation' && <details className="progress-explanation"><summary>¿Cómo avanzo con mis pronombres?</summary><p>Los recorridos usan los tiempos y pronombres que elegiste en Configuración. El siguiente se abre cuando recordás el 60% de las formas del anterior en dos revisiones. Los tiempos que excluiste no son requisitos. Futuro y condicional están en Práctica libre.</p></details>}
      </section>}
    </>}
    </>}
    </section>
  </main>;
}
