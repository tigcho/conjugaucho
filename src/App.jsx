import { useMemo, useRef, useState } from "react";
import "./App.css";
import verbs from "./data/verbs.json";
import porparaItems from "./data/porpara.json";
import pasttenseItems from "./data/pasttense.json";
import { PRONOUNS, TENSES, conjugate, normalizeAnswer } from "./lib/conjugate";

function pickRandom(arr) {
	return arr[Math.floor(Math.random() * arr.length)];
}

function usePractice(getNextQuestion) {
	const [q, setQ] = useState(getNextQuestion);
	const [status, setStatus] = useState({ kind: "idle" });
	const [score, setScore] = useState({ correct: 0, total: 0, streak: 0 });

	function answer(isCorrect, meta = {}) {
		setScore((s) => ({
			correct: s.correct + (isCorrect ? 1 : 0),
			total: s.total + 1,
			streak: isCorrect ? s.streak + 1 : 0,
		}));
		setStatus(isCorrect ? { kind: "ok", ...meta } : { kind: "bad", ...meta });
	}

	function next() {
		setStatus({ kind: "idle" });
		setQ(getNextQuestion());
	}

	return { q, status, score, answer, next };
}

const MODES = [
	{ key: "conjugation", label: "Conjugaciones" },
	{ key: "porpara", label: "Por · Para" },
	{ key: "pasttense", label: "Indefinido · Imperfecto" },
];

function Tabs({ mode, setMode }) {
	return (
		<nav className="tabs" aria-label="Practice tabs">
			{MODES.map((m) => (
				<button
					key={m.key}
					type="button"
					className={`tab ${mode === m.key ? "active" : ""}`}
					onClick={() => setMode(m.key)}
				>
					{m.label}
				</button>
			))}
		</nav>
	);
}

function ScoreBar({ score }) {
	return (
		<div className="stats">
			<div className="statItem">
				<span className="statVal">{score.correct}</span>
				<span className="statKey">correct</span>
			</div>
			<div className="statDivider" />
			<div className="statItem">
				<span className="statVal">{score.total}</span>
				<span className="statKey">total</span>
			</div>
			<div className="statDivider" />
			<div className="statItem">
				<span className="statVal">{score.streak}</span>
				<span className="statKey">streak</span>
			</div>
		</div>
	);
}

function newConjugationQuestion({ enabledPronouns, enabledTenses }) {
	const tense = pickRandom(enabledTenses);

	const allowedPronounsForTense =
		tense === "imperative"
			? enabledPronouns.filter(
				(p) => p === "vos" || p === "el" || p === "nosotros" || p === "ustedes"
			)
			: enabledPronouns;

	const pronounKey = pickRandom(
		allowedPronounsForTense.length ? allowedPronounsForTense : ["vos"]
	);

	return {
		verb: pickRandom(verbs),
		pronounKey,
		tense,
	};
}

function ConjugationPractice() {
	const [enabledPronounKeys, setEnabledPronounKeys] = useState(
		() => new Set(PRONOUNS.map((p) => p.key))
	);
	const enabledPronouns = useMemo(() => {
		const keys = PRONOUNS.map((p) => p.key).filter((k) => enabledPronounKeys.has(k));
		return keys.length ? keys : ["vos"];
	}, [enabledPronounKeys]);

	const [enabledTenseKeys, setEnabledTenseKeys] = useState(() => new Set(["present"]));
	const enabledTenses = useMemo(() => {
		const keys = TENSES.map((t) => t.key).filter((k) => enabledTenseKeys.has(k));
		return keys.length ? keys : ["present"];
	}, [enabledTenseKeys]);

	const enabledPronounsRef = useRef(enabledPronouns);
	enabledPronounsRef.current = enabledPronouns;
	const enabledTensesRef = useRef(enabledTenses);
	enabledTensesRef.current = enabledTenses;

	const { q, status, score, answer, next } = usePractice(() =>
		newConjugationQuestion({
			enabledPronouns: enabledPronounsRef.current,
			enabledTenses: enabledTensesRef.current,
		})
	);

	const expected = useMemo(() => conjugate(q.verb.lemma, q.pronounKey, q.tense), [q]);

	const [value, setValue] = useState("");
	const inputRef = useRef(null);

	const pronounLabel = useMemo(
		() => PRONOUNS.find((p) => p.key === q.pronounKey)?.label ?? q.pronounKey,
		[q.pronounKey]
	);
	const tenseLabel = useMemo(
		() => TENSES.find((t) => t.key === q.tense)?.label ?? q.tense,
		[q.tense]
	);

	function togglePronoun(key) {
		setEnabledPronounKeys((prev) => {
			const next = new Set(prev);
			if (next.has(key)) next.delete(key); else next.add(key);
			return next;
		});
	}

	function toggleTense(key) {
		setEnabledTenseKeys((prev) => {
			const next = new Set(prev);
			if (next.has(key)) next.delete(key); else next.add(key);
			return next;
		});
	}

	function handleNext() {
		setValue("");
		next();
		requestAnimationFrame(() => inputRef.current?.focus());
	}

	function check() {
		const ok = normalizeAnswer(value) === normalizeAnswer(expected);
		answer(ok);
		requestAnimationFrame(() => inputRef.current?.focus());
	}

	function onSubmit(e) {
		e.preventDefault();
		if (status.kind === "idle") check();
		else handleNext();
	}

	return (
		<div className="appBody">
			<header className="top">
				<h1 className="appTitle">ConjuGaucho</h1>
				<ScoreBar score={score} />
			</header>

			<section className={`card questionCard ${status.kind !== "idle" ? `card--${status.kind}` : ""}`}>
				<div className="verbMeta">
					<span className="tensePill">{tenseLabel}</span>
					<span className="verbEn">{q.verb.en}</span>
				</div>
				<div className="prompt">
					<span className="inf">{q.verb.lemma}</span>
					<span className="pronounChip">{pronounLabel}</span>
				</div>

				<form className="form" onSubmit={onSubmit}>
					<input
						ref={inputRef}
						className="input"
						value={value}
						onChange={(e) => setValue(e.target.value)}
						placeholder="escribí la conjugación…"
						autoFocus
						spellCheck={false}
					/>
					<button className={`submitBtn submitBtn--${status.kind}`} type="submit">
						{status.kind === "idle" ? "Verificar" : "Siguiente →"}
					</button>
				</form>

				<div className={`feedbackRow feedbackRow--${status.kind}`}>
					{status.kind === "idle" && <span className="hint">Argentina · voseo</span>}
					{status.kind === "ok" && <span className="feedbackOk">✓ Correcto</span>}
					{status.kind === "bad" && (
						<div className="feedbackBad">
							<span>✗ Incorrecto —</span>
							<span className="answerReveal">{expected}</span>
						</div>
					)}
				</div>
			</section>

			<div className="settingsRow">
				<section className="card settingsCard">
					<h2 className="settingsTitle">Tiempos</h2>
					<div className="toggles">
						{TENSES.map((t) => (
							<label key={t.key} className={`toggle ${enabledTenseKeys.has(t.key) ? "toggle--on" : ""}`}>
								<input type="checkbox" checked={enabledTenseKeys.has(t.key)} onChange={() => toggleTense(t.key)} />
								<span>{t.label}</span>
							</label>
						))}
					</div>
				</section>

				<section className="card settingsCard">
					<h2 className="settingsTitle">Pronombres</h2>
					<div className="toggles">
						{PRONOUNS.map((p) => (
							<label key={p.key} className={`toggle ${enabledPronounKeys.has(p.key) ? "toggle--on" : ""}`}>
								<input type="checkbox" checked={enabledPronounKeys.has(p.key)} onChange={() => togglePronoun(p.key)} />
								<span>{p.label}</span>
							</label>
						))}
					</div>
				</section>
			</div>
		</div>
	);
}

function PorParaPractice() {
	const { q, status, score, answer, next } = usePractice(() => pickRandom(porparaItems));

	function choose(choice) {
		if (status.kind !== "idle") return;
		answer(choice === q.answer, { picked: choice });
	}

	return (
		<div className="appBody">
			<header className="top">
				<h1 className="appTitle">Por · Para</h1>
				<ScoreBar score={score} />
			</header>

			<section className={`card questionCard ${status.kind !== "idle" ? `card--${status.kind}` : ""}`}>
				<p className="ppSentence">{q.sentence}</p>

				<div className="choiceBtns">
					{["por", "para"].map((opt) => {
						let state = "idle";
						if (status.kind !== "idle") {
							if (opt === q.answer) state = "correct";
							else if (opt === status.picked) state = "wrong";
						}
						return (
							<button
								key={opt}
								type="button"
								className={`choiceBtn choiceBtn--${state}`}
								onClick={() => choose(opt)}
								disabled={status.kind !== "idle"}
							>
								{opt}
							</button>
						);
					})}
					<button
						className="submitBtn submitBtn--next"
						type="button"
						onClick={next}
						disabled={status.kind === "idle"}
					>
						Siguiente →
					</button>
				</div>

				<div className={`feedbackRow feedbackRow--${status.kind}`}>
					{status.kind === "idle" && <span className="hint">¿Por o para?</span>}
					{status.kind === "ok" && <span className="feedbackOk">✓ Correcto</span>}
					{status.kind === "bad" && <span className="feedbackBad">✗ Incorrecto</span>}
				</div>

				{status.kind !== "idle" && (
					<div className="explainBox">
						<span className="explainLabel">Por qué:</span>
						<span>{q.explain}</span>
					</div>
				)}
			</section>
		</div>
	);
}

const TENSE_CHOICES = [
	{ key: "preterite", label: "Indefinido", sub: "acción puntual / completa" },
	{ key: "imperfect", label: "Imperfecto", sub: "estado / hábito / descripción" },
];

function PastTensePractice() {
	const { q, status, score, answer, next } = usePractice(() => pickRandom(pasttenseItems));

	function choose(choice) {
		if (status.kind !== "idle") return;
		answer(choice === q.answer, { picked: choice });
	}

	return (
		<div className="appBody">
			<header className="top">
				<h1 className="appTitle">Pasado</h1>
				<ScoreBar score={score} />
			</header>

			<section className={`card questionCard ${status.kind !== "idle" ? `card--${status.kind}` : ""}`}>
				<p className="ppSentence">{q.sentence}</p>

				<div className="choiceBtns choiceBtns--stacked">
					{TENSE_CHOICES.map((opt) => {
						let state = "idle";
						if (status.kind !== "idle") {
							if (opt.key === q.answer) state = "correct";
							else if (opt.key === status.picked) state = "wrong";
						}
						return (
							<button
								key={opt.key}
								type="button"
								className={`choiceBtn choiceBtn--tense choiceBtn--${state}`}
								onClick={() => choose(opt.key)}
								disabled={status.kind !== "idle"}
							>
								<span className="choiceBtnMain">{opt.label}</span>
								<span className="choiceBtnSub">{opt.sub}</span>
							</button>
						);
					})}
				</div>

				<div className={`feedbackRow feedbackRow--${status.kind}`}>
					{status.kind === "idle" && <span className="hint">¿Qué tiempo verbal usarías?</span>}
					{status.kind === "ok" && <span className="feedbackOk">✓ Correcto</span>}
					{status.kind === "bad" && <span className="feedbackBad">✗ Incorrecto</span>}
				</div>

				{status.kind !== "idle" && (
					<div className="explainBox">
						<div className="answerReveal" style={{ marginBottom: 6 }}>{q.verb}</div>
						<span className="explainLabel">Por qué: </span>
						<span>{q.explain}</span>
					</div>
				)}

				{status.kind !== "idle" && (
					<button className="submitBtn submitBtn--next" style={{ marginTop: 14 }} type="button" onClick={next}>
						Siguiente →
					</button>
				)}
			</section>

			<section className="card settingsCard">
				<h2 className="settingsTitle">Referencia rápida</h2>
				<div className="referenceGrid">
					<div className="refCol">
						<div className="refHeader">Indefinido — acción completa</div>
						<ul className="refList">
							<li>Momento específico: <em>ayer, el lunes, en 2010</em></li>
							<li>Número de veces definido: <em>tres veces</em></li>
							<li>Interrupción de otra acción</li>
							<li>Cambio de estado repentino</li>
						</ul>
					</div>
					<div className="refCol">
						<div className="refHeader">Imperfecto — estado / hábito</div>
						<ul className="refList">
							<li>Hábito pasado: <em>siempre, todos los días</em></li>
							<li>Descripción de personas, lugares, estados</li>
							<li>Acción de fondo mientras otra ocurre</li>
							<li>La hora, la edad, el tiempo atmosférico</li>
						</ul>
					</div>
				</div>
			</section>
		</div>
	);
}

export default function App() {
	const [mode, setMode] = useState("conjugation");
	return (
		<div className="app">
			<Tabs mode={mode} setMode={setMode} />
			{mode === "conjugation" && <ConjugationPractice />}
			{mode === "porpara" && <PorParaPractice />}
			{mode === "pasttense" && <PastTensePractice />}
		</div>
	);
}
