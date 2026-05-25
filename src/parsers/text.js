export function cleanExtractedText(text) {
  const raw = String(text || "");
  const bounded = raw.length > 8_000_000 ? raw.slice(0, 8_000_000) : raw;
  const lines = bounded
    .replace(/\u00ad/g, "")
    .replace(/\r/g, "")
    .replace(/-\n(?=\p{L})/gu, "")
    .replace(/\u00a0/g, " ")
    .split("\n")
    .map((line) => line.replace(/\s+/g, " ").trim());

  const counts = new Map();
  for (const line of lines) {
    if (line.length > 4 && line.length < 90) counts.set(line, (counts.get(line) || 0) + 1);
  }

  return lines
    .filter((line) => line && !/^\d{1,4}$/.test(line))
    .filter((line) => (counts.get(line) || 0) < 4)
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export function tokenize(text) {
  const raw = String(text || "");
  const bounded = raw.length > 8_000_000 ? raw.slice(0, 8_000_000) : raw;
  return bounded
    .replace(/\s+/g, " ")
    .trim()
    .split(" ")
    .map((word) => word.trim())
    .filter(Boolean);
}

export function buildWordData(text) {
  const paragraphs = cleanExtractedText(text).split(/\n{2,}/).map((part) => part.trim()).filter(Boolean);
  const words = [];
  const paragraphBreaks = [];
  for (const paragraph of paragraphs) {
    const paragraphWords = tokenize(paragraph);
    if (!paragraphWords.length) continue;
    for (const word of paragraphWords) words.push(word);
    paragraphBreaks.push(words.length - 1);
  }
  return { words, paragraphBreaks };
}

export function detectChapters(text, provided = []) {
  if (provided.length) return normalizeChapters(provided);
  const lines = cleanExtractedText(text).split("\n");
  const chapters = [];
  let runningWords = 0;
  for (const line of lines) {
    const trimmed = line.trim();
    const isHeading = trimmed.length < 90 && (
      /^(chapter|bab|bagian|part)\s+[\w\divxlc]+/i.test(trimmed) ||
      /^\d{1,2}\.\s+\S/.test(trimmed) ||
      (trimmed.length > 3 && trimmed === trimmed.toUpperCase() && /[A-Z]/.test(trimmed))
    );
    if (isHeading) chapters.push({ title: trimmed, start: runningWords });
    runningWords += tokenize(trimmed).length;
  }
  if (!chapters.length) chapters.push({ title: "Awal dokumen", start: 0 });
  return normalizeChapters(chapters);
}

export function normalizeChapters(chapters) {
  const normalized = chapters
    .filter((chapter) => chapter && chapter.title)
    .map((chapter, index) => ({
      title: chapter.title.slice(0, 72),
      start: Math.max(0, Number(chapter.start) || 0),
      order: index
    }))
    .sort((a, b) => a.start - b.start || a.order - b.order);
  return normalized.length ? normalized : [{ title: "Awal dokumen", start: 0 }];
}

export function makeParseReport({ name, type, bytes, words, chapters, durationMs, usedOcr = false }) {
  const sec = (durationMs / 1000).toFixed(2);
  return `${name} | ${type} | ${(bytes / 1024).toFixed(1)}KB | ${words.toLocaleString("id-ID")} kata | ${chapters} chapter | ${sec}s${usedOcr ? " | OCR" : ""}`;
}
