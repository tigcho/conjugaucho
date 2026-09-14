import irregulars from "../data/irregulars.json" with { type: "json" };

export const PRONOUNS = [
	{ key: "yo", label: "yo" },
	{ key: "vos", label: "vos" },
	{ key: "el", label: "él/ella/usted" },
	{ key: "nosotros", label: "nosotros/as" },
	{ key: "ustedes", label: "ustedes" },
	{ key: "ellos", label: "ellos/ellas" },
];

export const TENSES = [
	{ key: "present", label: "Presente" },
	{ key: "preterite", label: "Pretérito indefinido" },
	{ key: "imperfect", label: "Pretérito imperfecto" },
	{ key: "future", label: "Futuro" },
	{ key: "conditional", label: "Condicional" },
	{ key: "subjunctive", label: "Subjuntivo presente" },
	{ key: "imperative", label: "Imperativo (afirmativo)" },
];

const ENDINGS = {
	present: {
		ar: { yo: "o", vos: "ás", el: "a", nosotros: "amos", ustedes: "an", ellos: "an" },
		er: { yo: "o", vos: "és", el: "e", nosotros: "emos", ustedes: "en", ellos: "en" },
		ir: { yo: "o", vos: "ís", el: "e", nosotros: "imos", ustedes: "en", ellos: "en" },
	},
	preterite: {
		ar: { yo: "é", vos: "aste", el: "ó", nosotros: "amos", ustedes: "aron", ellos: "aron" },
		er: { yo: "í", vos: "iste", el: "ió", nosotros: "imos", ustedes: "ieron", ellos: "ieron" },
		ir: { yo: "í", vos: "iste", el: "ió", nosotros: "imos", ustedes: "ieron", ellos: "ieron" },
	},
	imperfect: {
		ar: { yo: "aba", vos: "abas", el: "aba", nosotros: "ábamos", ustedes: "aban", ellos: "aban" },
		er: { yo: "ía", vos: "ías", el: "ía", nosotros: "íamos", ustedes: "ían", ellos: "ían" },
		ir: { yo: "ía", vos: "ías", el: "ía", nosotros: "íamos", ustedes: "ían", ellos: "ían" },
	},
	future: {
		ar: { yo: "é", vos: "ás", el: "á", nosotros: "emos", ustedes: "án", ellos: "án" },
		er: { yo: "é", vos: "ás", el: "á", nosotros: "emos", ustedes: "án", ellos: "án" },
		ir: { yo: "é", vos: "ás", el: "á", nosotros: "emos", ustedes: "án", ellos: "án" },
	},
	conditional: {
		ar: { yo: "ía", vos: "ías", el: "ía", nosotros: "íamos", ustedes: "ían", ellos: "ían" },
		er: { yo: "ía", vos: "ías", el: "ía", nosotros: "íamos", ustedes: "ían", ellos: "ían" },
		ir: { yo: "ía", vos: "ías", el: "ía", nosotros: "íamos", ustedes: "ían", ellos: "ían" },
	},
	subjunctive: {
		ar: { yo: "e", vos: "es", el: "e", nosotros: "emos", ustedes: "en", ellos: "en" },
		er: { yo: "a", vos: "as", el: "a", nosotros: "amos", ustedes: "an", ellos: "an" },
		ir: { yo: "a", vos: "as", el: "a", nosotros: "amos", ustedes: "an", ellos: "an" },
	},
	imperative: {
		ar: { vos: "á" },
		er: { vos: "é" },
		ir: { vos: "í" },
	},
};

function getGroup(lemma) {
	if (lemma.endsWith("ar")) return "ar";
	if (lemma.endsWith("er")) return "er";
	if (lemma.endsWith("ir")) return "ir";
	return null;
}

function applyPredictableRules(lemma, stem, tense, pronounKey, ending) {
	if (tense === "preterite" && lemma.endsWith("eer")) {
		if (pronounKey === "yo") return { stem, ending: "í" };
		if (pronounKey === "vos") return { stem, ending: "íste" };
		if (pronounKey === "el") return { stem: stem + "y", ending: "ó" };
		if (pronounKey === "nosotros") return { stem, ending: "ímos" };
		if (pronounKey === "ustedes") return { stem: stem + "y", ending: "eron" };
		if (pronounKey === "ellos") return { stem: stem + "y", ending: "eron" };
	}

	const startsWithE = ending && (ending.startsWith("e") || ending.startsWith("é"));
	if (startsWithE) {
		const isPresentSubj = tense === "subjunctive";
		const isPreteriteYoAr = tense === "preterite" && pronounKey === "yo" && lemma.endsWith("ar");

		if (isPresentSubj || isPreteriteYoAr) {
			if (lemma.endsWith("car")) return { stem: stem.replace(/c$/u, "qu"), ending };
			if (lemma.endsWith("gar")) return { stem: stem.replace(/g$/u, "gu"), ending };
			if (lemma.endsWith("zar")) return { stem: stem.replace(/z$/u, "c"), ending };
		}
	}

	return { stem, ending };
}

function conjugateRegular(v, pronounKey, tense) {
	const group = getGroup(v);
	if (!group) return "";

	const endings = ENDINGS[tense]?.[group];
	if (!endings) return "";

	let ending = endings[pronounKey];
	if (!ending) return "";

	const baseStem = tense === "future" || tense === "conditional" ? v : v.slice(0, -2);
	const { stem, ending: finalEnding } = applyPredictableRules(v, baseStem, tense, pronounKey, ending);
	return stem + finalEnding;
}

export function conjugate(lemma, pronounKey, tense) {
	const v = lemma.trim().toLowerCase();

	const irr = irregulars?.[v]?.[tense]?.[pronounKey];
	if (irr) return irr;

	if (tense === "imperative") {
		if (pronounKey === "vos") return conjugateRegular(v, "vos", "imperative");
		if (pronounKey === "el") return conjugateRegular(v, "el", "subjunctive");
		if (pronounKey === "nosotros") return conjugateRegular(v, "nosotros", "subjunctive");
		if (pronounKey === "ustedes") return conjugateRegular(v, "ustedes", "subjunctive");
		return null;
	}

	return conjugateRegular(v, pronounKey, tense);
}

export function normalizeAnswer(s) {
	return s
		.trim()
		.toLowerCase()
		.normalize("NFD")
		.replace(/[\u0300-\u036f]/g, "");
}

// Strict variant: trims + lowercases but PRESERVES diacritics — used when the
// "Exigir acentos" setting is on.
export function normalizeAnswerStrict(s) {
	return s.normalize("NFC").trim().toLowerCase();
}
