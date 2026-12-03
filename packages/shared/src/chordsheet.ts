// Cifras no formato do chordsheet.com (texto que o site exporta/copia), por exemplo:
//
//   =INTRO
//   (Bm%GMaj7%)
//   $
//   =A
//   Bm7A/C#F#4F#o
//
// Regras do formato:
//   =NOME           seção
//   Bm7A%           cada acorde (ou %) é um compasso; os compassos vêm colados ou separados por espaço
//   D4_D            "_" junta acordes no mesmo compasso
//   ( ... )         repetição (ritornello), pode abrir numa linha e fechar em outra
//   $               Segno (vale para o próximo compasso)
//   O no começo     Coda (a linha começa ali)
//   o no fim        Para o Coda
//   <               antecipação do acorde seguinte (colcheia ligada)
//   - texto         anotação (ex.: "Convenção a b a")
//
// Vira a notação do Ensaio Fácil: "||: Bm | % | G7M | % :||", "Segno", "Para o Coda", "<B/D#".
import { extractNavMarks, isChord, navMarkAtStart } from './chords'

/** Acorde do chordsheet → grafia brasileira (GMaj7 → G7M, G#m7b5 → G#m7(b5)). */
function normalizeChord(chord: string): string {
  const m = /^([A-G][#b]?)(.*?)(\/[A-G][#b]?)?$/.exec(chord)
  if (!m) return chord
  let suffix = m[2]
  suffix = suffix
    .replace(/^(?:maj|Maj|MAJ|ma|Ma|Δ)7?$/, '7M')
    .replace(/^(?:maj|Maj|MAJ|ma|Ma|Δ)(9|11|13)$/, '7M($1)')
    .replace(/^m(?:in)?7b5$/, 'm7(b5)')
    .replace(/^-(?=\d|$)/, 'm')
    .replace(/^dim7?$/, '°')
  return m[1] + suffix + (m[3] ?? '')
}

// Raiz, sufixo (sem outra raiz maiúscula no meio) e baixo opcional.
const CHORD_AT = /^[A-G][#b]?(?:\/(?:9|11|13)(?![0-9])|\([^)]*\)|[^A-G\s_%<$/()])*(?:\/[A-G][#b]?)?/

type CsBar = string[] | '%'

interface CsLine {
  bars: CsBar[]
  open: boolean
  close: boolean
  segno: boolean
  coda: boolean
  toCoda: boolean
}

/** Lê uma linha de compassos do chordsheet (ou null se não for uma). */
function parseBarLine(line: string): CsLine | null {
  let s = line.trim()
  if (!s) return null
  const res: CsLine = { bars: [], open: false, close: false, segno: false, coda: false, toCoda: false }
  if (s.startsWith('(')) {
    res.open = true
    s = s.slice(1).trimStart()
  }
  if (s.endsWith(')')) {
    res.close = true
    s = s.slice(0, -1).trimEnd()
  }
  if (/^O(?=[A-G%$<])/.test(s)) {
    res.coda = true
    s = s.slice(1)
  }
  if (/[A-G#b0-9%)]o$/.test(s)) {
    res.toCoda = true
    s = s.slice(0, -1)
  }
  let current: string[] | null = null
  let join = false
  let push = false
  let i = 0
  while (i < s.length) {
    const ch = s[i]
    if (ch === ' ') {
      join = false
      i++
    } else if (ch === '_') {
      join = true
      i++
    } else if (ch === '<') {
      push = true
      i++
    } else if (ch === '$') {
      res.segno ||= res.bars.length === 0
      i++
    } else if (ch === '%') {
      res.bars.push('%')
      current = null
      join = false
      i++
    } else {
      const m = CHORD_AT.exec(s.slice(i))
      if (!m) return null
      const chord = normalizeChord(m[0])
      if (!isChord(chord)) return null
      const token = (push ? '<' : '') + chord
      if (join && current) current.push(token)
      else {
        current = [token]
        res.bars.push(current)
      }
      join = false
      push = false
      i += m[0].length
    }
  }
  return res.bars.length ? res : null
}

function renderBarLine(l: CsLine, segno: boolean, coda: boolean): string {
  const bars = l.bars.map((b) => (b === '%' ? '%' : b.join(' ')))
  const marks = [segno && 'Segno', coda && 'Coda'].filter(Boolean).join(' ')
  return (
    (marks ? `${marks} ` : '') +
    (l.open ? '||: ' : '| ') +
    bars.join(' | ') +
    (l.close ? ' :||' : ' |') +
    (l.toCoda ? ' Para o Coda' : '')
  )
}

/** O texto parece ter vindo do chordsheet.com? (seções "=NOME" e compassos colados) */
export function isChordSheetComText(text: string): boolean {
  const lines = text.split(/\r?\n/).map((l) => l.trim())
  const sections = lines.filter((l) => /^=\S/.test(l)).length
  if (!sections) return false
  const content = lines.filter((l) => l && !/^=\S/.test(l) && l !== '$' && !l.startsWith('-'))
  const bars = content.filter((l) => parseBarLine(l)).length
  return bars >= 2 && bars >= content.length * 0.6
}

/** Converte o texto do chordsheet.com para a notação do Ensaio Fácil. */
export function fromChordSheetCom(text: string): string {
  const out: string[] = []
  let pendingSegno = false
  let pendingCoda = false
  let lastBar = -1 // índice em `out` da última linha de compassos
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim()
    if (!line) {
      out.push('')
      continue
    }
    const section = /^=\s*(.+)$/.exec(line)
    if (section) {
      if (out.length && out[out.length - 1] !== '') out.push('')
      out.push(`[${section[1].trim()}]`)
      continue
    }
    if (line === '$') {
      pendingSegno = true
      continue
    }
    // "-   Convenção a b a": anotação.
    if (/^-\s+\S/.test(line)) {
      out.push(line.replace(/^-\s+/, ''))
      continue
    }
    // Linha só de sinais ("D.S. al Coda"): fim vai para a linha de compassos anterior.
    const nav = extractNavMarks(line)
    if (nav.marks.length && !nav.text.trim()) {
      const start = nav.marks.filter(navMarkAtStart)
      if (start.includes('segno')) pendingSegno = true
      if (start.includes('coda')) pendingCoda = true
      if (start.length < nav.marks.length) {
        if (lastBar >= 0) out[lastBar] += ` ${line}`
        else out.push(line)
      }
      continue
    }
    const bar = parseBarLine(line)
    if (!bar) {
      out.push(raw.replace(/\s+$/, ''))
      continue
    }
    out.push(renderBarLine(bar, pendingSegno || bar.segno, pendingCoda || bar.coda))
    lastBar = out.length - 1
    pendingSegno = false
    pendingCoda = false
  }
  return out
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .replace(/^\n+|\n+$/g, '')
}
