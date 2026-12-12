import { useEffect, useId, useRef, useState } from 'react';
import recordings from './data/pronunciation-audio.json';
import { audioRecording, spanishVoice, speechChunks } from './lib/pronunciation';
import './Pronunciation.css';

const STOP_EVENT = 'conjugaucho:stop-audio';

export default function Pronunciation({ audioId, text, label = 'Escuchar oración' }) {
  const [state, setState] = useState('idle');
  const [error, setError] = useState('');
  const [speed, setSpeed] = useState('1');
  const playback = useRef(null);
  const id = useId();
  const recording = audioRecording(recordings, audioId, text);
  const supported = Boolean(recording || ('speechSynthesis' in window && 'SpeechSynthesisUtterance' in window));

  useEffect(() => {
    function stop() {
      playback.current?.();
      playback.current = null;
      setState('idle');
    }
    function hide() { if (document.hidden) stop(); }
    window.addEventListener(STOP_EVENT, stop);
    document.addEventListener('visibilitychange', hide);
    return () => {
      window.removeEventListener(STOP_EVENT, stop);
      document.removeEventListener('visibilitychange', hide);
      playback.current?.();
      playback.current = null;
    };
  }, [audioId, text]);

  function play() {
    window.dispatchEvent(new Event(STOP_EVENT));
    setError('');
    setState('loading');
    let cancelled = false;
    let audio;
    let timer;
    const synth = window.speechSynthesis;
    function cleanup() {
      cancelled = true;
      clearTimeout(timer);
      synth?.removeEventListener('voiceschanged', startSpeech);
      if (audio) { audio.pause(); audio.removeAttribute('src'); audio.load(); }
      else synth?.cancel();
    }
    playback.current = cleanup;
    function finish(message = '') {
      if (cancelled) return;
      cleanup();
      playback.current = null;
      setState('idle');
      setError(message);
    }
    function armTimeout() {
      clearTimeout(timer);
      timer = setTimeout(() => finish('No pudimos iniciar el audio. Volvé a intentar.'), 20000);
    }
    function startSpeech() {
      if (cancelled) return;
      const voice = spanishVoice(synth.getVoices());
      if (!voice) {
        if (synth.getVoices().length) finish('No hay una voz en español. Agregá una en los ajustes de voz de tu dispositivo.');
        return;
      }
      synth.removeEventListener('voiceschanged', startSpeech);
      const chunks = speechChunks(text);
      function speak(index) {
        if (cancelled) return;
        if (index === chunks.length) return finish();
        const utterance = new SpeechSynthesisUtterance(chunks[index]);
        utterance.voice = voice;
        utterance.lang = voice.lang;
        utterance.rate = Number(speed);
        utterance.onstart = () => { if (!cancelled) { clearTimeout(timer); setState('playing'); } };
        utterance.onend = () => speak(index + 1);
        utterance.onerror = () => finish('No pudimos reproducir la voz. Volvé a intentar o revisá los ajustes de voz de tu dispositivo.');
        armTimeout();
        synth.speak(utterance);
      }
      speak(0);
    }
    armTimeout();
    try {
      if (recording) {
        const url = `${import.meta.env.BASE_URL}${recording.src}`;
        audio = new Audio(url);
        audio.playbackRate = Number(speed);
        let warmed = false;
        audio.onplaying = () => {
          if (cancelled) return;
          clearTimeout(timer);
          setState('playing');
          // Media range requests return 206, which Workbox cannot cache as a
          // complete file. Warm the same route with a full 200 response.
          if (!warmed && navigator.serviceWorker?.controller) {
            warmed = true;
            fetch(url).catch(() => { /* Optional offline caching must not interrupt playback. */ });
          }
        };
        audio.onended = () => finish();
        audio.onerror = () => finish('No pudimos cargar la grabación. Revisá tu conexión y volvé a intentar.');
        audio.play().catch(() => finish('No pudimos reproducir la grabación. Volvé a intentar.'));
      } else {
        synth.addEventListener('voiceschanged', startSpeech);
        startSpeech();
      }
    } catch {
      finish('El audio no está disponible. Volvé a intentar.');
    }
  }

  const active = state !== 'idle';
  return <div className="pronunciation" onKeyDown={e => e.stopPropagation()}>
    <div className="pronunciation-controls">
      <button type="button" className="pronunciation-play" disabled={!supported || !text.trim()}
        aria-describedby={`${id}-source`} onClick={() => active ? window.dispatchEvent(new Event(STOP_EVENT)) : play()}>
        <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round">
          {active ? <path d="M6 6h12v12H6z" /> : <><path d="m11 5-6 4H2v6h3l6 4z" /><path d="M15 8a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14" /></>}
        </svg>
        {active ? `Detener · ${label}` : label}
      </button>
      <label className="pronunciation-speed">Velocidad
        <select value={speed} disabled={active} onChange={e => setSpeed(e.target.value)}>
          <option value="1">Normal</option><option value="0.75">Lenta · 0,75×</option>
        </select>
      </label>
    </div>
    <p className="pronunciation-source" id={`${id}-source`}>{recording ? 'Voz clonada · lectura generada con IA' : supported ? 'Voz del dispositivo · español' : 'Este navegador no admite audio de voz. Probá con otro navegador.'}</p>
    <span className="pronunciation-status" role="status">{state === 'loading' ? 'Preparando audio…' : state === 'playing' ? 'Reproduciendo' : ''}</span>
    {error && <p className="pronunciation-error" role="alert">{error}</p>}
  </div>;
}
