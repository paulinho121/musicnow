import { ChevronDown, Music2 } from 'lucide-react'
import { NoteFigure } from './ChordSheet'

/** Uma linha do guia: a figura desenhada (igual à da cifra), o nome, quanto vale e como escrever. */
function Row({ quarters, rest, name, value, code }: { quarters: number; rest?: boolean; name: string; value: string; code: string }) {
  return (
    <li className="flex items-center gap-3 py-2">
      <span className="grid w-6 shrink-0 place-items-center text-[18px] text-text">
        <NoteFigure quarters={quarters} rest={rest} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-semibold text-text">
          {name} <span className="font-normal text-muted">· {value}</span>
        </span>
        <code className="font-mono break-all text-chord">{code}</code>
      </span>
    </li>
  )
}

const C = ({ children }: { children: string }) => <code className="rounded bg-surface-2 px-1 font-mono text-text">{children}</code>

/**
 * Guia de notação do editor: como sai cada figura (semibreve, mínima, semínima, colcheia,
 * semicolcheia) e cada pausa. O app calcula a figura pelo que cabe no compasso (barEvents):
 * sem "/" divide o compasso por igual; cada "/" soma um tempo ao que veio antes.
 */
export function NotationGuide() {
  return (
    <details className="group mt-3 rounded-xl border border-border text-xs text-muted">
      <summary className="flex cursor-pointer list-none items-center gap-2 p-3 font-semibold text-text [&::-webkit-details-marker]:hidden">
        <Music2 className="size-4 shrink-0 text-accent" />
        <span className="flex-1">Como escrever o ritmo: mínima, colcheia, semicolcheia e pausas</span>
        <ChevronDown className="size-4 shrink-0 transition group-open:rotate-180" />
      </summary>

      <div className="space-y-4 border-t border-border p-3 leading-relaxed">
        <p>
          Numa linha só de acordes entre barras (<C>| C | F | G |</C>), cada espaço entre barras é um compasso e o app{' '}
          <b className="text-text">desenha a figura sozinho</b> em cima de cada acorde. Não existe símbolo para digitar a figura: ela sai de
          duas regras.
        </p>

        <div className="space-y-1">
          <p className="font-semibold text-text">1. Sem barras /, o compasso é dividido por igual</p>
          <p>
            Quanto mais acordes no compasso, mais curto cada um. Repetir o mesmo acorde também conta. Exemplos em 4/4 (o padrão; troque no
            campo <b className="text-text">Compasso</b> acima):
          </p>
          <ul className="divide-y divide-border">
            <Row quarters={4} name="Semibreve" value="4 tempos (o compasso inteiro)" code="| C |" />
            <Row quarters={2} name="Mínima" value="2 tempos" code="| C G |" />
            <Row quarters={1} name="Semínima" value="1 tempo" code="| C G Am F |" />
            <Row quarters={0.5} name="Colcheia" value="½ tempo · 8 no compasso" code="| C C G G Am Am F F |" />
            <Row quarters={0.25} name="Semicolcheia" value="¼ de tempo · 16 no compasso (ou 8 em 2/4)" code="| x x x x x x x x | (em 2/4)" />
          </ul>
        </div>

        <div className="space-y-1">
          <p className="font-semibold text-text">2. Cada / soma um tempo ao que veio antes</p>
          <p>Use para durações diferentes no mesmo compasso. A soma deve fechar o compasso (4 tempos em 4/4).</p>
          <ul className="divide-y divide-border">
            <Row quarters={2} name="Mínima + mínima" value="2 + 2" code="| C / G / |" />
            <Row quarters={3} name="Mínima pontuada + semínima" value="3 + 1" code="| C7M / / Dm7 |" />
            <Row quarters={1.5} name="Semínima pontuada" value="em 6/8: 3 colcheias" code="| D / / A / / | (em 6/8)" />
          </ul>
          <p>
            O ponto ao lado da figura soma metade do valor dela (mínima pontuada = 2 + 1 = 3 tempos). Em <b className="text-text">6/8</b> e{' '}
            <b className="text-text">12/8</b>, cada tempo (e cada <C>/</C>) vale uma <b className="text-text">colcheia</b>: <C>| C / G |</C> dá
            semínima + colcheia.
          </p>
        </div>

        <div className="space-y-1">
          <p className="font-semibold text-text">Pausas: escreva N.C. (ninguém toca)</p>
          <p>
            <C>N.C.</C> funciona como um acorde: segue as mesmas regras e aparece com o desenho da pausa.
          </p>
          <ul className="divide-y divide-border">
            <Row quarters={4} rest name="Pausa de semibreve" value="o compasso inteiro" code="| N.C. |" />
            <Row quarters={2} rest name="Pausa de mínima" value="2 tempos" code="| C / N.C. / |" />
            <Row quarters={1} rest name="Pausa de semínima" value="1 tempo" code="| C G N.C. F |" />
            <Row quarters={0.5} rest name="Pausa de colcheia" value="½ tempo" code="| C C G G N.C. N.C. F F |" />
          </ul>
        </div>

        <div className="space-y-1">
          <p className="font-semibold text-text">Outros sinais</p>
          <ul className="list-disc space-y-1 pl-4">
            <li>
              <C>x</C> ataque (convenção): a banda toca junto e corta. Conta como um acorde: <C>| C x x x |</C>.
            </li>
            <li>
              <C>%</C> repete o compasso anterior: <C>| C G | % |</C>.
            </li>
            <li>
              <C>||: … :|| x2</C> repete o trecho (o número depois da última barra diz quantas vezes).
            </li>
            <li>
              Casas 1 e 2: <C>||: C | F |1. G :||2. G7 |</C>. Na 1ª vez toca a casa 1 e volta; na 2ª pula para a casa 2.
            </li>
            <li>
              <C>||</C> no começo marca o início de uma parte; <C>| C ||</C> no fim fecha a parte.
            </li>
            <li>
              <C>{'<'}</C> antes do acorde: <b className="text-text">antecipação</b> (entra uma colcheia antes, ligada). Ex.:{' '}
              <C>{'| B <B/D# |'}</C>.
            </li>
          </ul>
        </div>

        <div className="space-y-1">
          <p className="font-semibold text-text">Saltos: Segno, Coda, D.S. e D.C.</p>
          <p>Escreva por extenso na própria linha de compassos; o app desenha o sinal em cima do compasso.</p>
          <ul className="list-disc space-y-1 pl-4">
            <li>
              <C>Segno</C> ou <C>Coda</C> antes do compasso: <C>Segno | Bm7 | A |</C>, <C>Coda | D | A |</C>.
            </li>
            <li>
              Depois do compasso: <C>Para o Coda</C>, <C>D.S. al Coda</C>, <C>D.S. al Fine</C>, <C>D.C. al Coda</C>,{' '}
              <C>D.C. al Fine</C>, <C>D.S.</C>, <C>D.C.</C> e <C>Fine</C>. Ex.: <C>| Bm7 | F# | Para o Coda</C>.
            </li>
            <li>
              D.S. volta ao Segno; D.C. volta ao começo. "al Coda": na volta, ao chegar no "Para o Coda", pula para o Coda; "al Fine":
              termina no Fine.
            </li>
          </ul>
        </div>

        <p>
          Copiou do <b className="text-text">chordsheet.com</b>? Cole aqui que o app converte sozinho para compassos (ou use Importar).
        </p>

        <p>
          Se a divisão não der uma figura exata (ex.: 3 acordes em 4/4), o acorde aparece sem figura, e a cifra continua certa. Veja o resultado
          na aba <b className="text-text">Ver</b>.
        </p>
      </div>
    </details>
  )
}
