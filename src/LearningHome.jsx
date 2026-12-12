import { localDay, MASTERED_STAGE } from './lib/progress';
import { SUBJECTS, TRACKS, trackItems, learningPool } from './lib/learning';
import { readings } from './lib/readings';
import { PRONOUNS, TENSES, conjugate } from './lib/conjugate';
import vocabulary from './data/vocab.json' with { type: 'json' };
import './LearningHome.css';

const SKILLS = {
  vocab: 'Recordar la palabra argentina a partir de su significado.',
  conjugation: 'Conjugar según la persona y el tiempo indicados.',
  grammar: 'Completar una oración y entender la elección.',
};
const ACTIVITY_COPY = {
  vocab: 'Palabras y expresiones argentinas en contexto.',
  conjugation: 'Voseo, pronombres y tiempos verbales.',
  grammar: 'Por/para, ser/estar y los tiempos del pasado.',
};
function ExercisePreview({ item }) {
  const prompt = item.type === 'vocab' ? item.clue : item.type === 'grammar' ? item.sentence : item.verb.lemma;
  const question = item.type === 'vocab' ? item.source?.type === 'reading' ? '¿Qué palabra corresponde a este significado?' : '¿Cómo lo decís en Argentina?' : item.type === 'grammar' ? '¿Qué completa la oración?' : '¿Cómo se conjuga?';
  const answer = item.type === 'vocab' ? item.word : item.type === 'grammar' ? item.fill ?? item.verb ?? item.answer : item.answers?.join(' · ');
  const explanation = item.type === 'grammar' ? item.explain : item.usageNote;
  return <aside className="exercise-preview" aria-label="Vista previa del próximo ejercicio"><h3>Próximo ejercicio</h3><p className="preview-question">{question}</p><p className="preview-prompt" lang="es-AR">{prompt}</p>{item.type === 'conjugation' && <p className="preview-person">{PRONOUNS.find(person => person.key === item.pronounKey)?.label} · {TENSES.find(tense => tense.key === item.tense)?.label}</p>}<details><summary><span className="preview-reveal-label">Revelar respuesta</span><span className="preview-hide-label">Ocultar respuesta</span></summary><div className="preview-answer"><span>Respuesta</span><p lang="es-AR">{answer}</p>{item.example && <blockquote lang="es-AR">{item.example}</blockquote>}{explanation && <p className="preview-explanation">{explanation}</p>}</div></details></aside>;
}

function SubjectSample({ type, reading }) {
  if (type === 'vocab') {
    const word = vocabulary.find(item => item.word === 'bondi');
    return <div className="vocabulary-sample"><strong>{word.word}</strong><span>{word.clue}</span><blockquote>«{word.example}»</blockquote></div>;
  }
  if (type === 'conjugation') return <dl className="verb-transformations">{['hablar', 'comer', 'vivir'].map(verb => { const form = conjugate(verb, 'vos', 'present'); return <div key={verb}><dt>{verb}</dt><dd>vos {form.slice(0, -2)}<em>{form.slice(-2)}</em></dd></div>; })}</dl>;
  if (type === 'grammar') return <div className="grammar-sample"><p>Este regalo es <mark>para</mark> vos.</p><span>para + destinatario</span></div>;
  return <figure className="reading-sample"><blockquote>{reading.blocks[0].split('\n').slice(0, 2).join('\n')}</blockquote><figcaption>{reading.title} · MatiGodot</figcaption></figure>;
}
function Arrow() { return <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M4 12h15m-6-6 6 6-6 6" /></svg>; }
export default function LearningHome({ progress, settings, queue, due, firstVisit, now, onStart }) {
  const day = localDay(new Date(now));
  const completed = progress.days?.[day] ?? 0;
  const materialKeys = new Set([...TRACKS.flatMap(track => trackItems(track, settings)), ...learningPool(progress, settings)].map(item => item.key));
  const mastered = [...materialKeys].filter(key => (progress.items[key]?.stage ?? 0) >= MASTERED_STAGE).length;
  const dueCount = new Set(due.filter(item => progress.items[item.key] && Date.parse(progress.items[item.key].nextDueAt ?? 0) <= now).map(item => item.key)).size;
  const next = queue[0];
  const sessionSubjects = [...new Set(queue.map(item => item.type))];
  const mixed = sessionSubjects.length > 1;
  const sameTrack = next?.track && queue.every(item => item.track === next.track);
  const nextTrack = sameTrack ? TRACKS.find(track => track.id === next.track) : null;
  const subjectList = new Intl.ListFormat('es-AR', { style: 'long', type: 'conjunction' }).format(sessionSubjects.map(type => SUBJECTS[type].toLocaleLowerCase()));
  const minutes = Math.max(1, Math.ceil(queue.length * 25 / 60));
  const shortReading = readings.find(reading => reading.id === 'lectura-02') ?? readings[0];
  return <div className="learning-home">
    <header className="home-heading"><h1>{firstVisit ? 'Español argentino' : 'Tu práctica de hoy'}</h1></header>
    <div className="home-study-grid">
      <section className="recommended-lesson" aria-labelledby="recommended-title"><div className="recommended-copy">
        <div className="recommendation-heading"><h2 id="recommended-title">{next ? mixed ? 'Repaso mixto' : nextTrack?.label ?? SUBJECTS[next.type] : 'Repasos al día'}</h2></div>
        {next ? <><p className="recommended-skill">{mixed ? `Una ronda de ${subjectList}.` : `${SUBJECTS[next.type]} · ${SKILLS[next.type]}`}</p><div className="recommendation-footer"><button className="reveal-btn" onClick={() => onStart()}>Continuar aprendiendo<Arrow /></button><span>{queue.length} ejercicios · aprox. {minutes} min</span></div></>
          : <div className="recommendation-empty"><p>No hay ejercicios pendientes con tus filtros actuales.</p><button className="reveal-btn" disabled>Continuar aprendiendo</button></div>}
      </div>{next && <ExercisePreview key={next.key} item={next} />}</section>
      <section className="daily-overview" aria-labelledby="daily-overview-title"><h2 id="daily-overview-title">Hoy</h2><dl><div className="completion-stat"><dt title={settings.goal > 0 ? "Respuestas registradas hoy frente a tu meta diaria" : "Respuestas registradas hoy, sin meta diaria"}>Completados</dt><dd><span>{completed}{settings.goal > 0 && <small> / {settings.goal}</small>}</span>{settings.goal > 0 && <progress value={Math.min(completed, settings.goal)} max={settings.goal} aria-label={`${completed} de ${settings.goal} ejercicios completados hoy`} />}</dd></div><div className={dueCount ? "review-stat review-stat--due" : "review-stat"}><dt title="Ejercicios ya practicados cuya fecha de revisión ha llegado">Para repasar</dt><dd>{dueCount}</dd></div><div className="mastery-stat"><dt>Dominados</dt><dd title={`${mastered} de ${materialKeys.size} ejercicios con tus filtros actuales dominados`}>{mastered} {mastered === 1 ? 'dominado' : 'dominados'}</dd></div></dl></section>
    </div>
    <section className="learning-path" aria-labelledby="learning-path-title"><header className="home-section-heading"><h2 id="learning-path-title">Áreas de estudio</h2></header><div className="learning-activities">
      {Object.entries(SUBJECTS).map(([type, label]) => <article className={`learning-activity learning-activity--${type}`} key={type}><h3>{label}</h3><p>{ACTIVITY_COPY[type]}</p><SubjectSample type={type} /></article>)}
      <article className="learning-activity learning-activity--reading"><h3>Lecturas</h3><p>Poemas y microcuentos con audio, glosario y versión sencilla.</p><SubjectSample type="reading" reading={shortReading} /></article>
    </div></section>
  </div>;
}
