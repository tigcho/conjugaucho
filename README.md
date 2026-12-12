# ConjuGaucho

A local-first Argentine Spanish learning app built with React and Vite.
Practice regional vocabulary, voseo conjugation, and grammar, or explore
poems and short stories with contextual glosses, simpler versions, and audio.

## Learning

- **Continuar aprendiendo** starts a mixed round of due reviews and new material.
- Subject pages offer focused practice, topic selection, and progress details.
- **Tarjetas** uses answer reveal and self-assessment; **Escribir** checks typed answers.
- Incorrect typed answers cannot receive **Lo sabía**. **Casi** preserves mastery
  without adding a correct answer; **No sabía** schedules an earlier review.
- **Práctica libre** does not change progress or daily counts.
- Settings include theme, response mode, accents, daily goal, tenses, and pronouns.

Progress and preferences stay in your browser; no account or cloud sync is used.
Clearing site data deletes them. Resetting progress requires confirmation.
Practice works offline after the app has loaded online and finished caching.
Audio recordings are cached after playback, subject to browser storage availability.

## Development

Requires Node.js 22.12+.

```bash
npm ci
npm run dev
```

Run the release checks:

```bash
npm run check
npm audit --audit-level=high
npx playwright install --with-deps chromium webkit
npm run test:e2e -- --workers=1
```

`check` runs lint, unit tests, content validation, and the production build.
Browser tests use the built app and cover learning flows, persistence, audio,
offline behavior, and accessibility. Playwright needs supported host libraries;
`PLAYWRIGHT_CHROMIUM_EXECUTABLE` optionally selects an installed Chromium browser.

## Pronunciation audio

Bundled recordings cover vocabulary and grammar sentences and the reading
collection. Conjugations and unmatched content use an installed Spanish device
voice. Playback identifies its voice source. Learners do not need a VoiceStudio server.

To regenerate recordings, run [VoiceStudio](https://github.com/debpalash/VoiceStudio)
locally at `http://127.0.0.1:3900` with an installed cloning engine and a saved
voice profile containing a reference transcript. FFmpeg/ffprobe are required.

```bash
npm run audio:generate -- --dry-run
npm run audio:generate -- --voice PROFILE_ID
npm run check
```

Use `--reference FILE --transcript FILE` to create a profile from a clean clip
of at most 60 seconds; `--limit 1` generates a sample. `--url`, `--model`, and
`VOICESTUDIO_API_KEY` configure the backend. Generation runs sequentially and
resumes using cached files. Commit `public/audio/` with
`src/data/pronunciation-audio.json`. Keep reference recordings and model files private.
