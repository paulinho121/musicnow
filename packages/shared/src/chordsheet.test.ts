import { describe, expect, it } from 'vitest'
import { fromChordSheetCom, isChordSheetComText } from './chordsheet'
import { barEvents, extractNavMarks, isBarLine, isChordLine, parseSheet, transposeSheet } from './chords'
import { parseSongFile } from './import'

const KYRIE = `=INTRO
(Bm%GMaj7%)
$
=A
Bm7AG7%
Bm7A/C#F#4F#o
=REFRÃO
(DD4_DA/C# F#/A#_F#
Bm7E4_EA%)
=Intermeso banda
Bm7 F#m7 GMaj7%
D.S. al Coda
=REFRÃO 2
ODD4_DA/C# F#/A#_F#
-    Convenção a b a
Bm7E4_EA %
=Intermeso 2
G#m7b5_C#7 F#m7_A/B D%E%
=Refrão 3
(B_<B/D#E_B/D#C#m7<_C#m7/BA#m_D#7
G#m7_<_G#m7C#4_C#7F#%)`

describe('chordsheet.com', () => {
  it('reconhece o formato e não confunde com cifra comum', () => {
    expect(isChordSheetComText(KYRIE)).toBe(true)
    expect(isChordSheetComText('[Intro]\n| C | G |\n\nC        G\nletra da música')).toBe(false)
  })

  it('converte para a notação do Ensaio Fácil', () => {
    expect(fromChordSheetCom(KYRIE).split('\n')).toEqual([
      '[INTRO]',
      '||: Bm | % | G7M | % :||',
      '',
      '[A]',
      'Segno | Bm7 | A | G7 | % |',
      '| Bm7 | A/C# | F#4 | F# | Para o Coda',
      '',
      '[REFRÃO]',
      '||: D | D4 D | A/C# | F#/A# F# |',
      '| Bm7 | E4 E | A | % :||',
      '',
      '[Intermeso banda]',
      '| Bm7 | F#m7 | G7M | % | D.S. al Coda',
      '',
      '[REFRÃO 2]',
      'Coda | D | D4 D | A/C# | F#/A# F# |',
      'Convenção a b a',
      '| Bm7 | E4 E | A | % |',
      '',
      '[Intermeso 2]',
      '| G#m7(b5) C#7 | F#m7 A/B | D | % | E | % |',
      '',
      '[Refrão 3]',
      '||: B <B/D# | E B/D# | C#m7 <C#m7/B | A#m D#7 |',
      '| G#m7 <G#m7 | C#4 C#7 | F# | % :||',
    ])
  })

  it('a importação usa o conversor', () => {
    const song = parseSongFile(KYRIE, 'kyrie.txt')
    expect(song.format).toBe('chordsheet')
    expect(song.originalKey).toBe('Bm')
  })
})

describe('sinais de navegação e antecipação', () => {
  it('a linha de compassos continua sendo de compassos com os sinais', () => {
    expect(isBarLine('Segno | Bm7 | A | G7 | % |')).toBe(true)
    expect(isBarLine('| Bm7 | A/C# | F#4 | F# | Para o Coda')).toBe(true)
    expect(isBarLine('| Bm7 | F#m7 | G7M | % || D.S. al Coda')).toBe(true)
    expect(isBarLine('||: B <B/D# | E :||')).toBe(true)
    // Só o sinal, sem acordes: é texto.
    expect(isChordLine('D.S. al Coda')).toBe(false)
    // Letra com palavras parecidas continua letra.
    expect(isChordLine('Fine, obrigado')).toBe(false)
  })

  it('identifica cada sinal', () => {
    expect(extractNavMarks('Segno Coda Para o Coda D.S. al Coda D.C. al Fine Fine D.S. D.C.').marks).toEqual([
      'segno',
      'coda',
      'toCoda',
      'dsAlCoda',
      'dcAlFine',
      'fine',
      'ds',
      'dc',
    ])
  })

  it('a antecipação não muda a duração e fica marcada', () => {
    expect(barEvents('B <B/D#')).toEqual([
      { kind: 'chord', chord: 'B', beats: 2 },
      { kind: 'chord', chord: 'B/D#', beats: 2, push: true },
    ])
    expect(barEvents('Segno C / / G')).toEqual([
      { kind: 'chord', chord: 'C', beats: 3 },
      { kind: 'chord', chord: 'G', beats: 1 },
    ])
  })

  it('transpõe os acordes antecipados e mantém os sinais', () => {
    expect(transposeSheet('Segno | B <B/D# | E | Para o Coda', 2)).toBe('Segno | C# <C#/F| F#| Para o Coda')
    const [line] = parseSheet('| C <G |')
    expect(line).toEqual({ kind: 'chords', text: '| C <G |' })
  })
})
