/**
 * Phân tích chuỗi "Cách chế biến nhanh" (prepNote) thành danh sách bước
 * kèm phân đoạn thời gian / nhiệt độ, và tách phần "Lưu ý / Gợi ý / Có thể" ở cuối ra làm tips.
 * Toàn cục: không nhập khẩu DOM / Framework7.
 */
export type PrepSegmentKind = 'text' | 'time' | 'temp';

export interface PrepSegment {
  kind: PrepSegmentKind;
  text: string;
}

export interface PrepStep {
  segments: PrepSegment[];
}

export interface PrepNoteResult {
  steps: PrepStep[];
  tip: string | null;
}

/**
 * Bắt tip kèm theo từ khóa (Lưu ý / Gợi ý / Có thể) trong ngoặc đơn ở cuối chuỗi.
 * Không bắt ngoặc nhâme trong sốt (ví dụ sốt (2 mcf ...)) vì chúng không bắt đầu bằng từ khóa tip.
 */
const TIP_RE = /\s*\(\s*((?:Lưu ý|Gợi ý|Có thể)[^()]*)\)\s*\.?\s*$/iu;

/**
 * Regex phân đoạn thời gian và nhiệt độ trong một bước.
 * Nhóm 1: nhiệt độ (ví dụ 160°C). Nhóm 2: thời gian (ví dụ 5p, 10p/mặt, 15-20p, 45 phút).
 * Lookbehind tránh bắt số trong đơn vị khác (1/2, 1 lát, 100g).
 */
const SEG_RE =
  /(?<![\p{L}\p{N}])(\d+\s?°C)|(?<![\p{L}\p{N}\/])(\d+(?:\s?-\s?\d+)?\s?(?:phút|p)(?:\/mặt)?)(?![\p{L}])/gu;

function extractTip(source: string): { body: string; tip: string | null } {
  const m = source.match(TIP_RE);
  if (!m) {
    return { body: source, tip: null };
  }
  let tip = m[1].trim();
  tip = tip.replace(/^(?:Lưu ý|Gợi ý|Có thể)\s*:?\s*/i, '');
  tip = tip.replace(/[\.\s]+$/, '');
  tip = tip.length > 0 ? capitalizeFirst(tip) : tip;
  const body = source.slice(0, m.index).replace(/\s+$/, '');
  return { body, tip: tip.length > 0 ? tip : null };
}

/**
 * Cắt chuỗi thành các bước ở 깊이 ngoặc 0: tại dấu `;` và tại dấu `.` khi ký tự tiếp theo
 * là khoảng trắng hoặc hết chuỗi. Dấu phân cách bị tiêu thụ (không giữ lại ở cuối bước).
 */
function splitSteps(body: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < body.length; i++) {
    const ch = body[i];
    if (ch === '(') {
      depth++;
      continue;
    }
    if (ch === ')') {
      depth = Math.max(0, depth - 1);
      continue;
    }
    if (depth === 0 && ch === ';') {
      parts.push(body.slice(start, i));
      start = i + 1;
      continue;
    }
    if (depth === 0 && ch === '.') {
      const next = body[i + 1];
      if (next === undefined || next === ' ' || next === '\t' || next === '\n') {
        parts.push(body.slice(start, i));
        start = i + 1;
        continue;
      }
    }
  }
  if (start < body.length) {
    parts.push(body.slice(start));
  }
  return parts.map((s) => s.trim()).filter((s) => s.length > 0);
}

function segmentStep(text: string): PrepSegment[] {
  const segments: PrepSegment[] = [];
  let lastIndex = 0;
  SEG_RE.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = SEG_RE.exec(text)) !== null) {
    const [, temp, time] = match;
    if (match.index > lastIndex) {
      segments.push({ kind: 'text', text: text.slice(lastIndex, match.index) });
    }
    if (temp !== undefined) {
      segments.push({ kind: 'temp', text: temp });
    } else if (time !== undefined) {
      segments.push({ kind: 'time', text: time });
    }
    lastIndex = SEG_RE.lastIndex;
  }
  if (lastIndex < text.length) {
    segments.push({ kind: 'text', text: text.slice(lastIndex) });
  }
  return segments;
}

/**
 * Chuẩn hóa ký tự đầu tiên của từng bước theo locale tiếng Việt.
 */
function capitalizeFirst(text: string): string {
  if (text.length === 0) return text;
  return text.charAt(0).toLocaleUpperCase('vi-VN') + text.slice(1);
}

/**
 * Parse chuỗi prepNote.
 */
export function parsePrepNote(prepNote: string | undefined | null): PrepNoteResult {
  const source = (prepNote || '').trim();
  if (source.length === 0) {
    return { steps: [], tip: null };
  }

  const { body, tip } = extractTip(source);
  const steps = splitSteps(body).map((s) => ({
    segments: segmentStep(capitalizeFirst(s)),
  }));

  return { steps, tip };
}
