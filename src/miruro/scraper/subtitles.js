// Browsers only read WebVTT, and upstream labels SRT and ASS files as vtt too, so
// the format is taken from the file itself.

const HEADER = 'WEBVTT\n\n';

const escapeText = (text) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

const srtToVtt = (text) => HEADER + text.replace(/(\d\d:\d\d:\d\d),(\d{3})/g, '$1.$2');

// "0:00:24.52" -> "00:00:24.520"
const assTime = (time) => time.trim().padStart(11, '0').padEnd(12, '0');

const assToVtt = (text) => {
  const lines = text.split('\n').map((line) => line.trim());
  const events = lines.slice(lines.findIndex((line) => /^\[Events\]/i.test(line)) + 1);
  const fields = (events.find((line) => line.startsWith('Format:')) || '').slice(7).split(',').map((f) => f.trim());
  const [start, end, body] = ['Start', 'End', 'Text'].map((name) => fields.indexOf(name));
  if (start < 0 || end < 0 || body < 0) return HEADER;

  const cues = new Set(); // layered signs repeat the same text at the same time
  for (const line of events) {
    // {\p1} starts a drawing, which has no text.
    if (!line.startsWith('Dialogue:') || /\\p[1-9]/.test(line)) continue;
    const values = line.slice(9).split(',');
    // Text is the last field and may hold commas.
    const words = values.slice(body).join(',').replace(/\{[^}]*\}/g, '').replace(/\\N/gi, '\n').replace(/\\h/g, ' ');
    const shown = words.split('\n').map((part) => part.trim()).filter(Boolean).join('\n');
    if (shown) cues.add(`${assTime(values[start])} --> ${assTime(values[end])}\n${escapeText(shown)}`);
  }
  return HEADER + [...cues].sort().join('\n\n');
};

// WebVTT text for a subtitle file, or null when the body is no known subtitle format.
export const toVtt = (body) => {
  const start = body.subarray(0, 200).toString('utf-8').replace(/^\uFEFF/, '').trimStart();
  const convert = start.startsWith('WEBVTT')
    ? (text) => text
    : start.startsWith('[Script Info]')
      ? assToVtt
      : /^\d+\r?\n\d\d:\d\d:\d\d,\d{3} -->/.test(start)
        ? srtToVtt
        : null;
  return convert && convert(body.toString('utf-8').replace(/^\uFEFF/, ''));
};
