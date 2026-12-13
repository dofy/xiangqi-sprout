import { XGame, xMoves } from '../src/xgame.ts'
import { makeUci } from 'elephantops/util'
import { writeFileSync } from 'node:fs'
let seed = 479804
const rand = (n) => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) % n
function random(pieces) {
  const squares = Array(90).fill(1)
  const put = (p, range) => {
    let s
    do {
      s = range[rand(range.length)]
    } while (squares[s] !== 1)
    squares[s] = p
  }
  put('k', [3, 4, 5, 12, 13, 14, 21, 22, 23])
  put('K', [84, 85, 86, 75, 76, 77])
  for (const p of pieces)
    put(
      p,
      Array.from({ length: p === 'P' ? 43 : 71 }, (_, i) => i),
    )
  return (
    Array.from({ length: 10 }, (_, i) =>
      squares
        .slice(9 * i, 9 * i + 9)
        .join('')
        .replace(/1+/g, (s) => s.length),
    ).join('/') + ' w - - 0 1'
  )
}
function apply(p, m) {
  let q = p.clone()
  q.play(m)
  return q
}
const mates = (p) =>
  xMoves(p)
    .filter((m) => apply(p, m).isCheckmate())
    .map(makeUci)
let out = []
for (let depth of [1, 2])
  for (let set of ['RR', 'RN', 'RP', 'RC', 'RNP', 'RCP', 'RNr', 'RCn', 'RCR', 'RNC', 'RNN', 'CCN']) {
    let ok = false
    for (let n = 0; n < 1200 && !ok; n++) {
      let fen = random(set),
        p
      try {
        p = new XGame(fen).pos
      } catch {
        continue
      }
      if (p.isCheck()) continue
      const win = mates(p)
      if (depth === 1 && win.length === 1) {
        out.push({ depth, fen, s: win[0], answers: {} })
        ok = true
      }
      if (depth === 2 && !win.length) {
        let results = []
        for (const m of xMoves(p)) {
          let q = apply(p, m)
          if (!q.isCheck()) continue
          const replies = xMoves(q)
          if (!replies.length || replies.length > 4) continue
          const answers = {}
          for (const r of replies) {
            const mm = mates(apply(q, r))
            if (!mm.length) break
            answers[makeUci(r)] = mm
          }
          if (Object.keys(answers).length === replies.length)
            results.push({ depth, fen, s: makeUci(m), answers })
        }
        if (results.length === 1) {
          out.push(results[0])
          ok = true
        }
      }
    }
    console.log(depth, set, ok)
    writeFileSync(
      'src/xmates.ts',
      'import type {mates} from "./mates.ts"\nexport const xmates: typeof mates=' +
        JSON.stringify(out, null, 2),
    )
  }
