import irregulars from "../data/irregulars.json";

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
};

function getGroup(lemma) {
	if (lemma.endsWith("ar")) return "ar";
	if (lemma.endsWith("er")) return "er";
	if (lemma.endsWith("ir")) return "ir";
	return null;
}

export function conjugate(lemma, pronounKey, tense) {
	const v = lemma.trim().toLowerCase();

	const irr = irregulars?.[v]?.[tense]?.[pronounKey];
	if (irr) return irr;

	const group = getGroup(v);
	if (!group) return "";

	const endings = ENDINGS[tense]?.[group];
	if (!endings) return "";

	const stem = (tense === "future" || tense === "conditional")
		? v
		: v.slice(0, -2);

	return stem + endings[pronounKey];
}

export function normalizeAnswer(s) {
	return s
		.trim()
		.toLowerCase()
		.normalize("NFD")
		.replace(/[\u0300-\u036f]/g, "");
}
