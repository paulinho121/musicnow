// Transposição de cifras no formato "acordes sobre a letra" (o padrão das cifras brasileiras).
//
// Uma linha é tratada como linha de acordes quando quase todos os seus tokens são acordes.
// Ao transpor, cada acorde mantém a coluna original sempre que possível, para não
// desalinhar da sílaba da letra logo abaixo.

const SHARPS = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'] as const
const FLATS = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'] as const

const NOTE_INDEX: Record<string, number> = {
  C: 0, 'B#': 0, 'C#': 1, Db: 1, D: 2, 'D#': 3, Eb: 3, E: 4, Fb: 4, 'E#': 5, F: 5,
  'F#': 6, Gb: 6, G: 7, 'G#': 8, Ab: 8, A: 9, 'A#': 10, Bb: 10, B: 11, Cb: 11,
}

/** Tons em que a grafia com bemóis é a convencional. */
const FLAT_KEYS = new Set(['F', 'Bb', 'Eb', 'Ab', 'Db', 'Gb', 'Dm', 'Gm', 'Cm', 'Fm', 'Bbm', 'Ebm'])

/** Os 12 tons maiores, na grafia usada no seletor de tom. */
export const MAJOR_KEYS = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'] as const
export const MINOR_KEYS = ['Cm', 'C#m', 'Dm', 'Ebm', 'Em', 'Fm', 'F#m', 'Gm', 'G#m', 'Am', 'Bbm', 'Bm'] as const

// Raiz + sufixo (qualidade/extensões) + baixo opcional. O sufixo aceita a notação
// brasileira: 7M, 7(9), m7(b5), 4, 9, °, º, ø, +, sus4, add9, dim, aug...
const CHORD_RE =
  /^([A-G])([#b]?)((?:maj|min|dim|aug|sus|add|m|M|[0-9]|[#b+\-°º◦ø]|\/(?:9|11|13)(?![0-9])|\((?:[0-9#b+\-,/ ]|maj|add)*\))*)(?:\/([A-G])([#b]?))?$/

export interface ParsedChord {
  root: string
  suffix: string
  bass?: string
}

export function parseChord(token: string): ParsedChord | null {
  const m = CHORD_RE.exec(token)
  if (!m) return null
  return {
    root: m[1] + m[2],
    suffix: m[3] ?? '',
    bass: m[4] ? m[4] + (m[5] ?? '') : undefined,
  }
}

export function isChord(token: string): boolean {
  return parseChord(token) !== null
}

function mod12(n: number) {
  return ((n % 12) + 12) % 12
}

function transposeNote(note: string, semitones: number, useFlats: boolean): string {
  const idx = NOTE_INDEX[note]
  if (idx === undefined) return note
  return (useFlats ? FLATS : SHARPS)[mod12(idx + semitones)]
}

/** Decide sharps/bemóis a partir do tom de destino (ex.: "Bb" → bemóis). */
export function prefersFlats(key: string | null | undefined): boolean {
  if (!key) return false
  return FLAT_KEYS.has(key) || key[1] === 'b'
}

/**
 * Grafia que o tom pede: 'flat' (Bb, F, Gm...), 'sharp' (F#, C#m...) ou null nos tons sem
 * acidentes (C, G, D, A, E, B, Am...), em que a cifra fica como foi escrita.
 */
function keySpelling(key: string | null | undefined): 'flat' | 'sharp' | null {
  if (!key) return null
  if (prefersFlats(key)) return 'flat'
  return key[1] === '#' ? 'sharp' : null
}

/**
 * Como escrever as notas com acidente: 'auto' segue o tom (Bb no tom de F, A# no tom de B);
 * 'sharp' sempre com sustenido (A#); 'flat' sempre com bemol (Bb). Escolha de cada músico.
 */
export type Accidentals = 'auto' | 'sharp' | 'flat'

/** Ajusta a linha ao tom: transpõe e/ou acerta a grafia (A# → Bb no tom de Bb). */
function shiftLine(line: string, semitones: number, targetKey: string | null | undefined, accidentals: Accidentals): string {
  if (accidentals !== 'auto') return transposeChordLine(line, semitones, accidentals === 'flat')
  if (semitones === 0 && !keySpelling(targetKey)) return line
  return transposeChordLine(line, semitones, prefersFlats(targetKey))
}

/** O nome do tom na grafia escolhida ("Bb" → "A#" para quem prefere sustenidos). */
export function spellKey(key: string, accidentals: Accidentals): string {
  return accidentals === 'auto' ? key : transposeChord(key, 0, accidentals === 'flat')
}

export function transposeChord(token: string, semitones: number, useFlats = false): string {
  const c = parseChord(token)
  if (!c) return token
  const root = transposeNote(c.root, semitones, useFlats)
  const bass = c.bass ? '/' + transposeNote(c.bass, semitones, useFlats) : ''
  return root + c.suffix + bass
}

/** Transpõe um tom ("A", "F#m", "Bb"), escolhendo a grafia convencional do resultado. */
export function transposeKey(key: string, semitones: number): string {
  const c = parseChord(key)
  if (!c) return key
  const minor = c.suffix.startsWith('m') && !c.suffix.startsWith('maj')
  const list = minor ? MINOR_KEYS : MAJOR_KEYS
  const idx = NOTE_INDEX[c.root]
  if (idx === undefined) return key
  return list[mod12(idx + semitones)]
}

/** Quantos semitons separam dois tons (sempre de 0 a 11). */
export function semitonesBetween(fromKey: string, toKey: string): number {
  const a = parseChord(fromKey)
  const b = parseChord(toKey)
  if (!a || !b) return 0
  return mod12(NOTE_INDEX[b.root] - NOTE_INDEX[a.root])
}

/** Normaliza um deslocamento para -5..+6, o caminho mais curto até o tom. */
export function normalizeOffset(semitones: number): number {
  const m = mod12(semitones)
  return m > 6 ? m - 12 : m
}

// ---------------------------------------------------------------------------
// Linhas e seções

/** Marcadores aceitos como início de seção: [Refrão], [Intro], Refrão:, etc. */
export const SECTION_TYPES = {
  intro: ['intro', 'introdução', 'introducao'],
  verso: ['verso', 'estrofe', 'parte'],
  pre_refrao: ['pré-refrão', 'pre-refrão', 'pré refrão', 'pre refrao', 'pré-refrao', 'pre-refrao'],
  refrao: ['refrão', 'refrao', 'coro'],
  ponte: ['ponte'],
  solo: ['solo'],
  interludio: ['interlúdio', 'interludio'],
  final: ['final', 'finalização', 'finalizacao', 'outro'],
} as const

export type SectionType = keyof typeof SECTION_TYPES

export const SECTION_LABELS: Record<SectionType, string> = {
  intro: 'Introdução',
  verso: 'Verso',
  pre_refrao: 'Pré-refrão',
  refrao: 'Refrão',
  ponte: 'Ponte',
  solo: 'Solo',
  interludio: 'Interlúdio',
  final: 'Final',
}

const SECTION_RE = /^\s*\[([^\]]+)\]\s*(.*)$/
/** "INTRO: E A E B" / "Refrão:" — muito usado nas cifras da internet. */
const LABEL_SECTION_RE = /^\s*([A-Za-zÀ-ÿ][A-Za-zÀ-ÿ -]{1,24}?)\s*:\s*(.*)$/

/**
 * Linha de seção: "[Refrão] C G" ou "INTRO: E A E B". O formato com dois-pontos só vale
 * para nomes de seção conhecidos e se o resto for acorde (senão "Tom: C" viraria seção).
 */
function matchSection(line: string): { label: string; rest: string } | null {
  const sec = SECTION_RE.exec(line)
  if (sec) return { label: sec[1].trim(), rest: sec[2] }
  const lab = LABEL_SECTION_RE.exec(line)
  if (lab && sectionTypeFromLabel(lab[1]) && (!lab[2].trim() || isChordLine(lab[2]))) {
    const label = lab[1].trim()
    // "INTRO" → "Intro"
    return { label: label === label.toUpperCase() ? label[0] + label.slice(1).toLowerCase() : label, rest: lab[2] }
  }
  return null
}

export function sectionTypeFromLabel(label: string): SectionType | null {
  const l = label.trim().toLowerCase().replace(/\s*\d+$/, '')
  for (const [type, names] of Object.entries(SECTION_TYPES)) {
    if ((names as readonly string[]).includes(l)) return type as SectionType
  }
  return null
}

// Tokens que podem aparecer numa linha de acordes sem serem acordes.
const NOISE_RE = /^(\||\|\||\(|\)|x\d+|\d+x|%|-+|\/+|\.+|:|x|×|n\.?c\.?|\d\.|<)$/i

// ---------------------------------------------------------------------------
// Sinais de navegação da partitura, escritos por extenso na linha de compassos:
// "|| Bm7 | A | G7 | % |" com "Segno" antes, "Para o Coda" no fim, "D.S. al Coda"...

export type NavMark = 'segno' | 'coda' | 'toCoda' | 'ds' | 'dc' | 'dsAlCoda' | 'dsAlFine' | 'dcAlCoda' | 'dcAlFine' | 'fine'

export const NAV_LABELS: Record<NavMark, string> = {
  segno: 'Segno',
  coda: 'Coda',
  toCoda: 'Para o Coda',
  ds: 'D.S.',
  dc: 'D.C.',
  dsAlCoda: 'D.S. al Coda',
  dsAlFine: 'D.S. al Fine',
  dcAlCoda: 'D.C. al Coda',
  dcAlFine: 'D.C. al Fine',
  fine: 'Fine',
}

/** Segno e Coda marcam o começo de um compasso; os outros, o fim. */
export const navMarkAtStart = (m: NavMark) => m === 'segno' || m === 'coda'

const NAV_RE = /(^|[\s|])(D\.\s?[SC]\.\s*al\s+(?:Coda|Fine)|D\.\s?[SC]\.|(?:Para\s+o|Ao|To)\s+Coda|Segno|Coda|Fine|𝄋|𝄌)(?=[\s|]|$)/giu

const NAV_KEYS: Record<string, NavMark> = {
  segno: 'segno',
  '𝄋': 'segno',
  coda: 'coda',
  '𝄌': 'coda',
  paraocoda: 'toCoda',
  aocoda: 'toCoda',
  tocoda: 'toCoda',
  ds: 'ds',
  dc: 'dc',
  dsalcoda: 'dsAlCoda',
  dsalfine: 'dsAlFine',
  dcalcoda: 'dcAlCoda',
  dcalfine: 'dcAlFine',
  fine: 'fine',
}

/** Tira os sinais de navegação do texto (de um compasso ou da linha) e diz quais eram. */
export function extractNavMarks(text: string): { text: string; marks: NavMark[] } {
  const marks: NavMark[] = []
  const rest = text.replace(NAV_RE, (_all, pre: string, mark: string) => {
    const key = mark.toLowerCase().replace(/[\s.]/g, '')
    if (NAV_KEYS[key]) marks.push(NAV_KEYS[key])
    return pre + ' '.repeat(mark.length)
  })
  return { text: rest, marks }
}

/**
 * Limpa o texto colado de sites, PDF e WhatsApp: tira os caracteres invisíveis (espaço de
 * largura zero, marcas de direção do texto, hífen oculto), troca os espaços "especiais"
 * (não separável, fino...) por espaço comum, ♯/♭ por #/b e padroniza as quebras de linha.
 * Sem isso, uma linha de acordes com um caractere invisível vira texto comum.
 */
export function cleanSheetText(text: string): string {
  return decodeUrlText(text)
    .replace(/\r\n?|[\u2028\u2029\u0085]/g, '\n')
    .replace(/[\u200B-\u200F\u202A-\u202E\u2060-\u2064\u2066-\u2069\uFEFF\u00AD\u180E]/g, '')
    .replace(/[\u00A0\u1680\u2000-\u200A\u202F\u205F\u3000]/g, ' ')
    .replace(/♯/g, '#')
    .replace(/♭/g, 'b')
}

export function isChordLine(line: string): boolean {
  if (isTabLine(line)) return false
  // A barra de compasso separa acordes como um espaço: "|C|F|" = "| C | F |".
  // Os sinais de navegação (Segno, Para o Coda, D.S. al Coda...) não contam.
  const tokens = extractNavMarks(line).text.trim().split(/[\s|]+/).filter(Boolean)
  if (tokens.length === 0) return false
  let chords = 0
  let other = 0
  for (const t of tokens) {
    // "(G7)" vira "G7", mas "C7(9)" já é um acorde e fica como está; "<C" é C antecipado.
    const clean = isChord(t) ? t : t.replace(/^<+/, '').replace(/^\(|\)$/g, '')
    if (isChord(clean)) chords++
    else if (!NOISE_RE.test(t) && !NOISE_RE.test(clean)) other++
  }
  return chords > 0 && other === 0
}

/**
 * Cifra que chega codificada como link ("tom:%20D%0A%0A%5BIntro%5D…"): acontece ao copiar
 * de alguns apps no celular. Só decodifica quando há quebras de linha codificadas (%0A) e
 * poucas quebras de verdade, para não mexer num "100%" escrito na letra.
 */
function decodeUrlText(text: string): string {
  const encodedBreaks = text.match(/%0[AD]/gi)?.length ?? 0
  if (encodedBreaks < 2 || encodedBreaks <= (text.match(/\n/g)?.length ?? 0)) return text
  // Codificação de formulário: espaço vira "+" (só quando não há %20 nem espaço de verdade).
  const t = !/%20| /i.test(text) ? text.replace(/\+/g, ' ') : text
  try {
    return decodeURIComponent(t)
  } catch {
    // "%" solto no meio: decodifica só as sequências válidas.
    return t.replace(/(%[0-9a-f]{2})+/gi, (m) => {
      try {
        return decodeURIComponent(m)
      } catch {
        return m
      }
    })
  }
}

/** Transpõe apenas os acordes de uma linha, preservando o alinhamento das colunas. */
export function transposeChordLine(line: string, semitones: number, useFlats: boolean): string {
  return mapChordsInLine(line, (c) => transposeChord(c, semitones, useFlats))
}

/** Compasso da música ("4/4", "6/8"): tempos por compasso e a figura que vale um tempo. */
export function parseTimeSignature(ts?: string | null): { beats: number; unit: number } {
  const m = ts?.match(/^\s*(\d{1,2})\s*\/\s*(\d{1,2})\s*$/)
  const beats = m ? Number(m[1]) : 4
  const unit = m ? Number(m[2]) : 4
  return beats > 0 && [1, 2, 4, 8, 16].includes(unit) ? { beats, unit } : { beats: 4, unit: 4 }
}

/** O que acontece dentro de um compasso, na ordem, com a duração em semínimas. */
export type BarEvent =
  /** `push`: antecipado ("<C"), entra uma colcheia antes do tempo, ligada. */
  | { kind: 'chord'; chord: string; beats: number; push?: boolean }
  /** "x": ataque marcado (convenção/parada): a banda toca junto e corta. */
  | { kind: 'hit'; beats: number }
  /** "N.C.": ninguém toca. */
  | { kind: 'rest'; beats: number }
  /** "%": repete o compasso anterior inteiro. */
  | { kind: 'repeat'; beats: number }

/**
 * Lê um compasso: acordes, ataques (x), pausa (N.C.) e "%". Cada "/" soma um tempo ao que
 * veio antes: "C7M / / Dm7" em 4/4 → C7M 3 tempos, Dm7 1. Sem barras, o compasso é dividido
 * por igual: "C G" em 4/4 → 2 + 2; "C x x x" → 4 semínimas.
 */
export function barEvents(bar: string, timeSignature?: string | null): BarEvent[] {
  const { beats, unit } = parseTimeSignature(timeSignature)
  const quarter = 4 / unit
  const out: BarEvent[] = []
  let slashes = false
  let push = false
  for (const raw of extractNavMarks(bar).text.trim().split(/\s+/).filter(Boolean)) {
    // "<B/D#" (ou "<" sozinho antes do acorde): antecipação.
    if (raw.startsWith('<')) push = true
    const t = raw.replace(/^<+/, '')
    if (!t) continue
    const core = t.replace(/^\(|\)$/g, '')
    const chord = isChord(t) ? t : isChord(core) ? core : null
    if (chord) {
      out.push(push ? { kind: 'chord', chord, beats: 1, push } : { kind: 'chord', chord, beats: 1 })
      push = false
    }
    else if (/^[x×]$/i.test(t)) out.push({ kind: 'hit', beats: 1 })
    else if (/^n\.?c\.?$/i.test(core)) out.push({ kind: 'rest', beats: 1 })
    else if (t === '%') out.push({ kind: 'repeat', beats: beats * quarter })
    else if (/^\/+$/.test(t)) {
      slashes = true
      if (out.length) out[out.length - 1].beats += t.length
    }
  }
  if (out.length === 1 && out[0].kind === 'repeat') return out
  if (!slashes) return out.map((e) => ({ ...e, beats: (beats / out.length) * quarter }))
  return out.map((e) => ({ ...e, beats: e.beats * quarter }))
}

/** Quanto dura cada acorde do compasso, em semínimas (veja barEvents). */
export function chordDurations(bar: string, timeSignature?: string | null): number[] {
  return barEvents(bar, timeSignature).flatMap((e) => (e.kind === 'chord' ? [e.beats] : []))
}

/** Linha de compassos ("| C | F G | Am |"): acordes separados por barras, sem letra. */
export function isBarLine(line: string): boolean {
  return (line.match(/\|/g)?.length ?? 0) >= 2 && isChordLine(line)
}

/**
 * O que fica entre dois tokens quando o anterior mudou de tamanho: as barras de compasso
 * ficam; se o acorde cresceu, saem só espaços (sobra pelo menos um entre dois tokens); se
 * encolheu, entram espaços, para o próximo continuar na mesma coluna.
 */
function fitGap(gap: string, room: number, first: boolean): string {
  if (room >= gap.length) return ' '.repeat(room - gap.length) + gap
  let excess = gap.length - room
  const keep = first || /\|/.test(gap) ? 0 : 1
  let g = gap
  while (excess > 0 && (g.match(/ /g)?.length ?? 0) > keep) {
    g = g.replace(' ', '')
    excess--
  }
  return g
}

/**
 * Reescreve os acordes de uma linha (os outros tokens ficam), mantendo a coluna de cada um;
 * se um acorde cresce, empurra só o necessário. `fn` recebe o acorde e a sua ordem na linha.
 */
function mapChordsInLine(line: string, fn: (chord: string, index: number) => string): string {
  let out = ''
  let k = 0
  let pos = 0
  const re = /[^\s|]+/g
  let m: RegExpExecArray | null
  while ((m = re.exec(line))) {
    const token = m[0]
    const lead = /^<?\(?/.exec(token)![0]
    const trail = token.endsWith(')') && !isChord(token) ? ')' : ''
    const core = token.slice(lead.length, token.length - trail.length)
    const next = isChord(core) ? lead + fn(core, k++) + trail : token
    out += fitGap(line.slice(pos, m.index), m.index - out.length, out.length === 0) + next
    pos = m.index + token.length
  }
  // Depois do último acorde só interessa a barra final ("| G |"), que acompanha a coluna.
  const tail = line.slice(pos)
  return /\|/.test(tail) ? out + fitGap(tail, line.length - out.length, true) : out
}

/** Aplica `fn` às linhas de acordes da cifra (inclusive os acordes ao lado do nome da seção). */
function mapChordLines(content: string, fn: (line: string, lineIndex: number) => string): string {
  return cleanSheetText(content)
    .split('\n')
    .map((line, i) => {
      const sec = matchSection(line)
      if (sec && sec.rest && isChordLine(sec.rest)) return line.slice(0, line.length - sec.rest.length) + fn(sec.rest, i)
      return isChordLine(line) ? fn(line, i) : line
    })
    .join('\n')
}

/** A nota que o baixo toca em cada acorde da linha (Am7/G → G, F7M → F), nas mesmas colunas. */
export function chordBassLine(line: string): string {
  return mapChordsInLine(line, (c) => {
    const p = parseChord(c)
    return p ? (p.bass ?? p.root) : c
  })
}

/** Mesmo acorde, em qualquer grafia (A#m7 = Bbm7). */
export function sameChord(a: string, b: string): boolean {
  const x = parseChord(a)
  const y = parseChord(b)
  if (!x || !y) return false
  const bass = (c: ParsedChord) => (c.bass ? NOTE_INDEX[c.bass] : null)
  return NOTE_INDEX[x.root] === NOTE_INDEX[y.root] && x.suffix === y.suffix && bass(x) === bass(y)
}

/** Troca um acorde num lugar só: linha `lineIndex`, o `occurrence`-ésimo acorde dela. */
export function replaceChordAt(content: string, lineIndex: number, occurrence: number, chord: string): string {
  return mapChordLines(content, (line, i) => (i === lineIndex ? mapChordsInLine(line, (c, k) => (k === occurrence ? chord : c)) : line))
}

/** Troca um acorde em toda a música (cada vez que ele aparece, em qualquer grafia). */
export function replaceChordEverywhere(content: string, from: string, to: string): { content: string; count: number } {
  let count = 0
  const next = mapChordLines(content, (line) =>
    mapChordsInLine(line, (c) => {
      if (!sameChord(c, from)) return c
      count++
      return to
    }),
  )
  return { content: next, count }
}

// ---------------------------------------------------------------------------
// Tablatura ("E|-7/9--9-9---|"): as casas sobem/descem junto com o tom.

// Nome da corda (E, B, G, D, A, e, opcional #/b) + "|" + o braço: traços, casas e técnicas
// (h p b r / \ ~ x), com pelo menos um trecho de traços.
const TAB_LINE_RE = /^\s*[A-Ga-g][#b]?\s*\|[-0-9|hpbrstvx/\\~()^.*=<> ]*$/

export function isTabLine(line: string): boolean {
  return TAB_LINE_RE.test(line) && /-{2,}/.test(line)
}

const MAX_FRET = 24

/**
 * Transpõe um bloco de tablatura (as linhas seguidas das cordas) coluna a coluna, junto: onde
 * uma casa ganha um dígito (9 → 10), TODAS as cordas ganham uma coluna ali — as notas seguem
 * separadas e as cordas, alinhadas. Se alguma casa ficaria abaixo de 0 (ou acima da 24), o
 * bloco inteiro sobe (ou desce) uma oitava: a mesma nota, num lugar tocável do braço.
 */
export function transposeTabBlock(lines: string[], semitones: number): string[] {
  if (!semitones) return lines
  const heads = lines.map((l) => l.slice(0, l.indexOf('|') + 1))
  const bodies = lines.map((l) => l.slice(l.indexOf('|') + 1))
  const frets = bodies.flatMap((b) => (b.match(/\d+/g) ?? []).map(Number))
  if (!frets.length) return lines
  const min = Math.min(...frets)
  const max = Math.max(...frets)
  let s = semitones
  if (min + s < 0 && max + s + 12 <= MAX_FRET) s += 12
  else if (max + s > MAX_FRET && min + s - 12 >= 0) s -= 12

  const width = Math.max(...bodies.map((b) => b.length))
  const padded = bodies.map((b) => b.padEnd(width, b.endsWith('|') ? ' ' : '-'))
  const isDigit = (c: string | undefined) => c !== undefined && c >= '0' && c <= '9'
  const out = padded.map(() => '')
  let pos = 0
  while (pos < width) {
    if (!padded.some((b) => isDigit(b[pos]))) {
      padded.forEach((b, i) => (out[i] += b[pos]))
      pos++
      continue
    }
    // Trecho de colunas em que alguma corda tem dígito: transpõe e iguala a largura.
    let end = pos
    while (end < width && padded.some((b) => isDigit(b[end]))) end++
    const segs = padded.map((b) => b.slice(pos, end).replace(/\d+/g, (n) => String(Number(n) + s)))
    const w = Math.max(...segs.map((x) => x.length))
    segs.forEach((x, i) => (out[i] += x.padEnd(w, '-')))
    pos = end
  }
  return out.map((b, i) => heads[i] + b.replace(/ +$/, ''))
}

/** Aplica a transposição em todos os blocos de tablatura do texto (linha a linha, no lugar). */
function transposeTabs(lines: string[], semitones: number): string[] {
  if (!semitones) return lines
  const out = [...lines]
  for (let i = 0; i < out.length; i++) {
    if (!isTabLine(out[i])) continue
    let j = i
    while (j < out.length && isTabLine(out[j])) j++
    out.splice(i, j - i, ...transposeTabBlock(out.slice(i, j), semitones))
    i = j - 1
  }
  return out
}

export type SheetLine =
  | { kind: 'section'; label: string; type: SectionType | null; chords?: string }
  | { kind: 'chords'; text: string }
  | { kind: 'lyrics'; text: string }
  | { kind: 'tab'; text: string }
  | { kind: 'blank' }

/** Converte o texto da cifra em linhas classificadas, já transpostas. */
export function parseSheet(content: string, semitones = 0, targetKey?: string | null, accidentals: Accidentals = 'auto'): SheetLine[] {
  const shift = (l: string) => shiftLine(l, semitones, targetKey, accidentals)
  return transposeTabs(cleanSheetText(content).split('\n'), semitones).map((raw): SheetLine => {
    const line = raw.replace(/\s+$/, '')
    if (line.trim() === '') return { kind: 'blank' }
    if (isTabLine(line)) return { kind: 'tab', text: line }
    const sec = matchSection(line)
    if (sec) {
      const rest = sec.rest
      return {
        kind: 'section',
        label: sec.label,
        type: sectionTypeFromLabel(sec.label),
        chords: rest && isChordLine(rest) ? shift(rest) : rest || undefined,
      }
    }
    if (isChordLine(line)) return { kind: 'chords', text: shift(line) }
    return { kind: 'lyrics', text: line }
  })
}

/** Transpõe o texto inteiro da cifra (para exportar ou salvar em outro tom). */
export function transposeSheet(content: string, semitones: number, targetKey?: string | null, accidentals: Accidentals = 'auto'): string {
  return transposeTabs(cleanSheetText(content).split('\n'), semitones)
    .map((line) => {
      if (isTabLine(line)) return line
      const sec = matchSection(line)
      if (sec && sec.rest && isChordLine(sec.rest)) {
        const head = line.slice(0, line.length - sec.rest.length)
        return head + shiftLine(sec.rest, semitones, targetKey, accidentals)
      }
      return isChordLine(line) ? shiftLine(line, semitones, targetKey, accidentals) : line
    })
    .join('\n')
}

/** Tenta descobrir o tom pelo primeiro acorde da cifra. */
export function guessKey(content: string): string | null {
  for (const line of parseSheet(content)) {
    const text = line.kind === 'chords' ? line.text : line.kind === 'section' ? line.chords : undefined
    if (!text) continue
    for (const t of text.split(/\s+/)) {
      const c = parseChord(t.replace(/^<?\(?|\)$/g, ''))
      if (c) {
        const minor = c.suffix.startsWith('m') && !c.suffix.startsWith('maj')
        return transposeKey(c.root + (minor ? 'm' : ''), 0)
      }
    }
  }
  return null
}

/**
 * Remove a letra, mantendo acordes, seções e a numeração das linhas
 * (as marcações apontam para o número da linha). Usado quando a letra
 * não tem autorização para ser exibida a outras pessoas.
 */
export function stripLyrics(content: string): string {
  return cleanSheetText(content)
    .split('\n')
    .map((line) => {
      if (!line.trim()) return ''
      if (SECTION_RE.test(line) || isChordLine(line) || isTabLine(line)) return line
      return ''
    })
    .join('\n')
}

export interface WrappedRow {
  chords: string | null
  lyrics: string | null
}

/**
 * Quebra um par "acordes em cima + letra embaixo" (ou uma linha só de acordes) para caber
 * em `cols` colunas, cortando os dois no MESMO ponto: cada acorde continua em cima da sua sílaba.
 * Corta de preferência num espaço da letra, nunca no meio de um acorde.
 */
export function wrapChordPair(chords: string | null, lyrics: string | null, cols: number): WrappedRow[] {
  let c = chords ?? ''
  let l = lyrics ?? ''
  const rows: WrappedRow[] = []
  const out = (a: string, b: string) =>
    rows.push({ chords: chords === null ? null : a.trimEnd(), lyrics: lyrics === null ? null : b.trimEnd() })
  if (cols < 8) cols = 8
  while (Math.max(c.length, l.length) > cols) {
    const insideChord = (b: number) => b > 0 && b < c.length && c[b - 1] !== ' ' && c[b] !== ' '
    const atSpace = (b: number) => b >= l.length || l[b - 1] === ' ' || l[b] === ' '
    let cut = -1
    for (let b = cols; b >= Math.ceil(cols / 3); b--) {
      if (!insideChord(b) && atSpace(b) && (b < c.length || b < l.length)) {
        cut = b
        break
      }
    }
    if (cut < 0) for (let b = cols; b >= 1; b--) if (!insideChord(b)) { cut = b; break }
    if (cut < 0) cut = cols
    out(c.slice(0, cut), l.slice(0, cut))
    c = c.slice(cut)
    l = l.slice(cut)
    // Tira o recuo comum que sobrou no começo da continuação.
    const lead = (s: string) => (s.trim() === '' ? Infinity : s.length - s.trimStart().length)
    const k = Math.min(lead(c), lead(l))
    if (Number.isFinite(k) && k > 0) {
      c = c.slice(k)
      l = l.slice(k)
    }
    if (c.trim() === '' && l.trim() === '') return rows
  }
  out(c, l)
  return rows
}

/**
 * Move o acorde que começa na coluna `from` para a coluna `to`, sem mexer nos outros.
 * Não deixa encostar nem pular por cima do vizinho (fica a 1 espaço dele).
 * Devolve a linha nova e a coluna onde o acorde ficou.
 */
export function moveChordInLine(line: string, from: number, to: number): { line: string; col: number } {
  const tokens = [...line.matchAll(/\S+/g)].map((m) => ({ text: m[0], start: m.index! }))
  const i = tokens.findIndex((t) => t.start === from)
  if (i < 0) return { line, col: from }
  const tok = tokens[i]
  const min = i > 0 ? tokens[i - 1].start + tokens[i - 1].text.length + 1 : 0
  const max = i < tokens.length - 1 ? tokens[i + 1].start - tok.text.length - 1 : Number.MAX_SAFE_INTEGER
  const col = Math.max(min, Math.min(max, Math.max(0, to)))
  tokens[i] = { ...tok, start: col }
  let out = ''
  for (const t of tokens) out = out.padEnd(t.start, ' ') + t.text
  return { line: out, col }
}
