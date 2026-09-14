# Conjugaucho

Conjugaucho is a local-first Argentine Spanish practice app built with React
and Vite. It includes regional vocabulary, voseo-aware conjugation drills, and
grammar practice for por/para, past-tense choice, and ser/estar.

Learning progress is stored in the browser. Exercises are selected by due date
and mastery stage while avoiding immediate repeats. No account or network
connection is required for practice after the production app has loaded online
once and finished caching. The first visit requires a connection.

## Learning loop

Vocabulary starts with a Spanish meaning and asks for the Argentine word.
In Tarjetas, recall it before revealing the word and example; in Escribir,
type the Argentine word (not its definition). The accent setting still applies.
Examples and usage notes stay hidden until reveal or submission.

The home screen shows today's reviews, a daily goal (10, 20, 40, or no goal),
a day streak, and mastery among practiced items. `Repaso mixto` mixes due reviews
across subjects, followed by at most five new items. Rounds contain at most ten
exercises, or the remaining daily target when smaller. Reaching that target
never blocks tracked practice. Subject-level `Practicar` stays in that subject;
category tabs select the subject and tracks live only under `Progreso`. `Zen` offers unlimited random
practice in the selected subject without changing review state or daily counts.

Each vocabulary item, grammar question, and verb/tense/pronoun combination has
its own strength (`stage`, 0–5), due date, correct streak, and failure count.
`No sabía` lowers strength one step and returns in five minutes. `Casi` preserves
strength and returns in twelve hours. `Lo sabía` advances one step through
1, 3, 7, 21, and 60 days. Level 3 or higher counts as mastered. Typed and grammar
answers map to known/unknown. Old progress is migrated without inventing daily
activity history. Submitted answers remain visible; assessment is final after
selection. Each round ends with a completion summary. Browser Back/Forward
returns between categories, learning/progress views, and rounds. Restored rated
cards cannot record the same assessment again.

Vocabulary tracks group 50 Argentine words semantically, with a separate
102-item literary track from the guest collection. Conjugation starts with
basic present forms and introduces five combinations at a time; retained forms
make room for more. The next track opens after 60% of the previous track's forms
reach level 2, considering only the selected pronouns and enabled tenses.
Excluded tracks are not prerequisites; empty saved filters fall back to defaults.
Curated conjugation tracks cover basic present, irregular present,
preterite, imperfect, voseo imperative, and subjunctive. The full verb set,
future, and conditional remain available in Zen. Existing studied combinations
remain eligible for due reviews even if outside those curated tracks.

Appearance, input mode, accents, daily goal, tenses, and pronouns are saved under
Configuración. Exercise settings take effect when starting the next practice.
Progress details focus on started tracks; unstarted tracks are collapsed.
Mastery bars show mastered exercises out of the current track's eligible pool,
not average strength over an unstable introduced-item denominator.

## Development

Use Node 22.12+ and the committed lockfile.

```bash
npm ci
npm run check
npx playwright install --with-deps chromium webkit
npm run test:e2e
npm run dev
```

`check` runs lint, unit tests, content validation and the production build.
Browser tests launch the built app with Vite preview, not the development server.
They cover review flows, browser history, reset, offline reload, storage failures,
cross-tab progress, accent strictness, and automated WCAG checks in both themes.
An optional `PLAYWRIGHT_CHROMIUM_EXECUTABLE` override supports a locally installed
Chromium; CI uses Playwright's matching browser versions.

## Deployment and release checklist

The existing GitHub Pages workflow now gates deployment on all checks, a dependency
audit, and Chromium/WebKit browser tests. Pull requests run the same checks without
deploying. No secrets or accounts are required by the application itself.

- Deploy only `dist/`, under `/conjugaucho/`, over HTTPS. The configured Vite base,
  manifest scope and service-worker URLs match that path. Change `base` and browser
  test URLs together when deploying to a different path.
- The service worker caches the app shell, content bundle and locally bundled
  fonts. Private browsing, storage eviction or failed initial caching may prevent
  offline use. No CDN font request is needed.
- Updates wait until old app tabs are closed, avoiding forced reloads mid-exercise.
  Close all tabs and reopen to take a newly deployed version. Do not clear browser
  storage as an update step: that also deletes learning progress.
- On a configurable static host, serve HTML, `sw.js`, and the manifest with
  revalidation; hashed `/assets/` files can use long-lived immutable caching.
  Serve the manifest as `application/manifest+json` and JavaScript with its correct
  MIME type. Enable HTTPS, `X-Content-Type-Options: nosniff` and a restrictive
  `frame-ancestors` policy where host-level response headers are supported.
- Confirm the deployed URL, favicon, offline reload and update behavior after the
  first deployment. Local tests cannot verify hosting permissions or live headers.
- Language content still needs human editorial review by an Argentine Spanish
  speaker. Automated validation checks structure, not linguistic correctness.

Progress is local to this browser and origin; there is no cloud backup. Failed
writes show an explicit warning. Unreadable/newer-version saved data is left intact
rather than overwritten. Other tabs receive progress updates, and Web Locks
serialize concurrent writes on supported browsers. A reset invalidates old round
history. Rendering failures show a reload path without deleting saved progress.

Offline setup follows the [Vite PWA service-worker guidance](https://vite-pwa-org.netlify.app/guide/service-worker-strategies-and-behaviors).
Release tests use [Playwright's production preview server configuration](https://playwright.dev/docs/test-webserver).

## Content

- 50 Argentine vocabulary entries plus 102 literary vocabulary exercises
- 118 conjugation verbs and seven tense settings, including a 65-verb reading track
- 36 guest texts with 167 word/phrase glosses and 57 passage paraphrases
- 40 por/para exercises
- 40 past-tense exercises
- 40 ser/estar exercises

### Reading collection

`src/data/readings.json` is a plain-text snapshot of the supplied HTML collection,
kept in `tests/fixtures/matis-poems.html` for source-preservation checks.
Its 36 sections retain the original paragraphs and line breaks; untitled pieces
use their opening words in the selector without a heading above the reading.
The empty trailing “microcuento” label
is not published as a text. The app never injects the export's HTML or scripts.

`reading-glosses.json` contains contextual, simple-Spanish explanations.
Matching is case-insensitive and whole-word, including accented letters and
phrases across line breaks. Only the first occurrence of each word or phrase
in a reading receives a hint. Verb hints include the infinitive and form notes.
Hover, focus, and touch open the same explanation; Escape or a tap elsewhere
dismisses it. The selected text survives navigation and reload in the same tab.
`reading-paraphrases.json` supplies optional simple-Spanish interpretations below
each original passage. The author's name links to his Instagram profile.

`reading-verbs.json` contains the curated verb lemmas and attested source forms.
These merge with the existing conjugation dictionary without duplicating verbs.
The collection's vocabulary and verbs have separate tracks under Progreso
and are available in Zen and review.
New conjugation units remain capped at five at a time across tracks.

When editing the collection, update these data files together and run
`npm run check` and `npm run test:e2e`. Tests check source preservation,
gloss coverage, study integration, and accessible reading interactions.

Application code uses the MIT License. Guest literature and its quoted excerpts
are included with author permission, not under the app's open-source licenses.
Other educational content uses CC BY-SA 4.0;
see `CONTENT_LICENSE.md`.

![Preview](https://i.imgur.com/GqzHiSS.png)
