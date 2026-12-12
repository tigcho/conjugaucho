import { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { annotateReading, paraphrases, readings } from './lib/readings';
import './ReadingRoom.css';
import Pronunciation from './Pronunciation';

function ExplainedWord({ text, gloss }) {
  const [open, setOpen] = useState(false);
  const [position, setPosition] = useState({});
  const [container, setContainer] = useState(null);
  const anchor = useRef(null);
  const tooltip = useRef(null);
  const timer = useRef(null);
  const id = useId();
  function place() {
    const rect = anchor.current.getBoundingClientRect();
    setContainer(anchor.current.closest('main'));
    const width = Math.min(280, window.innerWidth - 32);
    setPosition({ left: Math.max(16, Math.min(rect.left, window.innerWidth - width - 16)),
      ...(rect.bottom > window.innerHeight - 150 ? { bottom: window.innerHeight - rect.top + 8 } : { top: rect.bottom + 8 }), width });
    return rect;
  }
  function show() {
    clearTimeout(timer.current);
    place();
    setOpen(true);
  }
  function closeSoon() { timer.current = setTimeout(() => { if (document.activeElement !== anchor.current) setOpen(false); }, 160); }
  function move(e) {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    const words = document.querySelectorAll('.reading-word');
    const index = Array.prototype.indexOf.call(words, anchor.current);
    const next = words[index + (e.key === 'ArrowRight' ? 1 : -1)];
    if (next) { e.preventDefault(); next.focus(); }
  }
  useEffect(() => {
    if (!open) return;
    function follow() {
      if (!anchor.current) return setOpen(false);
      const rect = place();
      if (rect.bottom < 0 || rect.top > window.innerHeight) setOpen(false);
    }
    function dismiss(event) {
      if (event.type === 'keydown' && event.key !== 'Escape') return;
      if (event.type === 'pointerdown' && (anchor.current?.contains(event.target) || tooltip.current?.contains(event.target))) return;
      setOpen(false);
    }
    document.addEventListener('keydown', dismiss);
    document.addEventListener('pointerdown', dismiss);
    window.addEventListener('scroll', follow, true);
    window.addEventListener('resize', follow);
    return () => {
      document.removeEventListener('keydown', dismiss);
      document.removeEventListener('pointerdown', dismiss);
      window.removeEventListener('scroll', follow, true);
      window.removeEventListener('resize', follow);
    };
  }, [open]);
  useEffect(() => () => clearTimeout(timer.current), []);
  return <><button ref={anchor} className="reading-word" aria-describedby={open ? id : undefined}
    onMouseEnter={show} onMouseLeave={closeSoon} onFocus={show} onBlur={() => setOpen(false)}
    onClick={show} onKeyDown={move}>{text}</button>{open && container && createPortal(
      <span ref={tooltip} role="tooltip" id={id} className="reading-gloss" style={position}
        onMouseEnter={() => clearTimeout(timer.current)} onMouseLeave={closeSoon}>
        {gloss.lemma && <strong className="reading-gloss-lemma">{gloss.lemma}</strong>}
        {gloss.clue}
        {gloss.grammar && <span className="reading-gloss-grammar">{gloss.grammar}</span>}
      </span>, container)}</>;
}

export default function ReadingRoom({ practiceOptions = [], onPractice }) {
  const [showParaphrases, setShowParaphrases] = useState(false);
  const [selected, setSelected] = useState(() => {
    try { return sessionStorage.getItem('conjugaucho:reading') ?? readings[0].id; } catch { return readings[0].id; }
  });
  const reading = readings.find(r => r.id === selected) ?? readings[0];
  const ParaphraseHeading = reading.untitled ? 'h2' : 'h3';
  function choose(id) {
    setSelected(id);
    try { sessionStorage.setItem('conjugaucho:reading', id); } catch { /* Reading works without storage. */ }
  }
  const index = readings.indexOf(reading);
  function step(delta) { choose(readings[(index + delta + readings.length) % readings.length].id); }
  function advance() {
    choose(index < readings.length - 1 ? readings[index + 1].id : readings[0].id);
    window.scrollTo({ top: 0, behavior: 'instant' });
  }
  return <section className="reading-room" aria-label="Lecturas">
    <header className="reading-intro"><h1>Lecturas</h1><p>Poemas y microcuentos · <a className="reading-author" href="https://www.instagram.com/matigodot/" title="MatiGodot en Instagram" aria-label="MatiGodot en Instagram">MatiGodot</a></p>
    </header>
    <a className="reading-skip" href="#reading-text">Ir al texto</a>
    <div className="reading-picker"><label htmlFor="reading-selection">Elegí un texto</label>
      <div className="reading-nav">
        <button type="button" className="reading-step" aria-label="Texto anterior" onClick={() => step(-1)}>‹</button>
        <select id="reading-selection" value={reading.id} onChange={e => choose(e.target.value)}>
          {readings.map((r, i) => <option key={r.id} value={r.id}>{i + 1}. {r.title}</option>)}
        </select>
        <button type="button" className="reading-step" aria-label="Texto siguiente" onClick={() => step(1)}>›</button>
      </div>
      <p className="reading-length">{reading.blocks.join(" ").trim().split(/\s+/).length} palabras · {Math.max(1, Math.ceil(reading.blocks.join(" ").trim().split(/\s+/).length / 150))} min de lectura</p>
    </div>
    <div className="reading-help">
      <p className="reading-gloss-help">Elegí una palabra subrayada para ver su significado.</p>
      <label><input type="checkbox" checked={showParaphrases} onChange={e => setShowParaphrases(e.target.checked)} /> Mostrar versión sencilla</label>
    </div>
    <article id="reading-text" className="reading-text" key={reading.id}
      aria-labelledby={reading.untitled ? undefined : 'reading-title'} aria-label={reading.untitled ? reading.title : undefined}>
      {!reading.untitled && <h2 id="reading-title">{reading.title}</h2>}
      <Pronunciation audioId={`reading:${reading.id}`} text={reading.blocks.join('\n\n')} label="Escuchar texto completo" />
      {annotateReading(reading.blocks).map((parts, i) => <div className="reading-passage" key={i}>
        <p>{parts.map((part, j) => part.gloss
          ? <ExplainedWord key={j} {...part} /> : part.text)}</p>
        {reading.blocks.length > 1 && <Pronunciation audioId={`reading:${reading.id}:passage:${i}`} text={reading.blocks[i]} label={`Escuchar parte ${i + 1}`} />}
        {showParaphrases && <aside className="reading-paraphrase" aria-label={`Versión sencilla, parte ${i + 1}`}>
          <ParaphraseHeading>En palabras simples</ParaphraseHeading><p>{paraphrases[reading.id][i]}</p>
        </aside>}
      </div>)}
    </article>
    <footer className="reading-footer">
      {onPractice && <section className="reading-practice" aria-labelledby="reading-practice-title">
        <h2 id="reading-practice-title">De la lectura a la práctica</h2>
        <p>Leer no cambia tu progreso. Estos ejercicios usan palabras y verbos de toda la colección.</p>
        <div className="reading-practice-actions">{practiceOptions.map(track => <button key={track.id} className="secondary-disclosure" onClick={() => onPractice(track)}>{track.ready ? `Practicar ${track.label} de la colección` : `Ver progreso de ${track.label}`}</button>)}</div>
      </section>}
      <div className="reading-next"><span>{index + 1} de {readings.length} textos</span>
        <button className="secondary-disclosure" onClick={advance}>{index < readings.length - 1 ? 'Siguiente texto' : 'Volver al primer texto'}</button>
      </div>
    </footer>
  </section>;
}
