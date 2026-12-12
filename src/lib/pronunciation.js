export function exercisePronunciation(item) {
  if (item.type === 'grammar') {
    const fill = item.fill ?? item.verb ?? item.answer;
    return item.sentence.replaceAll('___', fill).replace(/\s*\([^()]*\/[^()]*\)/gu, '');
  }
  if (item.type === 'vocab') return item.example || item.word;
  return item.answers?.[0] ?? '';
}

// Short utterances avoid browser speech engines truncating long poems.
export function speechChunks(text, limit = 220) {
  const words = text.trim().split(/\s+/u);
  const chunks = [];
  let chunk = '';
  for (const word of words) {
    if (chunk && chunk.length + word.length + 1 > limit) {
      chunks.push(chunk);
      chunk = '';
    }
    chunk += `${chunk ? ' ' : ''}${word}`;
    if (/[.!?…]$/u.test(word) && chunk.length > limit / 2) {
      chunks.push(chunk);
      chunk = '';
    }
  }
  if (chunk) chunks.push(chunk);
  return chunks;
}

export function spanishVoice(voices) {
  return voices.find(v => /^es[-_]AR$/i.test(v.lang))
    ?? voices.find(v => /^es[-_]UY$/i.test(v.lang))
    ?? voices.find(v => /^es(?:[-_]|$)/i.test(v.lang));
}

export function audioRecording(manifest, id, text) {
  const entry = Object.hasOwn(manifest, id) ? manifest[id] : null;
  // A changed sentence must never play a stale recording of a different answer.
  return entry?.text === text && /^audio\/[a-zA-Z0-9_./-]+\.(mp3|ogg|wav|m4a)$/.test(entry.src)
    && !entry.src.includes('..') ? entry : null;
}
