import test from "node:test";
import assert from "node:assert/strict";
import { conjugate } from "../src/lib/conjugate.js";

test("present tense consistently uses Rioplatense voseo", () => {
  const cases = {
    hablar: "hablás",
    tener: "tenés",
    poder: "podés",
    venir: "venís",
    querer: "querés",
  };

  for (const [verb, expected] of Object.entries(cases)) {
    assert.equal(conjugate(verb, "vos", "present"), expected);
  }
});

test("affirmative imperative consistently uses Rioplatense voseo", () => {
  const cases = {
    hablar: "hablá",
    venir: "vení",
    hacer: "hacé",
    decir: "decí",
    poner: "poné",
    salir: "salí",
  };

  for (const [verb, expected] of Object.entries(cases)) {
    assert.equal(conjugate(verb, "vos", "imperative"), expected);
  }
});
