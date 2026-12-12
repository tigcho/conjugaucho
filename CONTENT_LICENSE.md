# Content license

## Guest literature

The collection in `src/data/readings.json` and its original HTML export,
`tests/fixtures/matis-poems.html`, is included with the
author's permission. The supplied file includes the signature “MatiGodot”.
Copyright remains with the author. These texts, including excerpts displayed
in exercises, are not covered by the application's MIT or CC BY-SA licenses.
Permission to display them here is not a grant of redistribution rights.
Original wording, spelling, and line breaks are preserved.

The explanatory glosses are editorial learning aids, not alterations to the works.

## Generated pronunciation recordings

Recordings in `public/audio/` are AI-generated readings of the educational
sentences and guest texts using a locally saved VoiceStudio voice clone.
They do not extend the permission granted for the underlying guest literature.
The original voice reference is private and is excluded from version control.

Generation uses the `k2-fsa/OmniVoice` model. Its model card distinguishes
Apache-2.0 code from CC-BY-NC pretrained weights; the audio tokenizer also
has its own terms. See the [model card](https://huggingface.co/k2-fsa/OmniVoice)
and [tokenizer model card](https://huggingface.co/eustlb/higgs-audio-v2-tokenizer).
The application's MIT source-code license does not replace these model terms.

## Other educational content

Unless an individual data record says otherwise, the educational content in
`src/data/vocab.json`, `src/data/porpara.json`, `src/data/pasttense.json`, and
`src/data/serestar.json` is licensed under the Creative Commons
Attribution-ShareAlike 4.0 International license (CC BY-SA 4.0).

You may share and adapt this content, including commercially, provided that
you give appropriate credit, indicate changes, and distribute adaptations
under the same license. The complete license is available at:

https://creativecommons.org/licenses/by-sa/4.0/

Suggested attribution: “Conjugaucho contributors, CC BY-SA 4.0.”

The application source code is separately licensed under the MIT License in
`LICENSE`.
