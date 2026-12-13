import { tr } from './language.ts'
import { Chess } from 'chess.js'
import { XGame, notation, xMoves } from './xgame.ts'
import { makeUci, parseUci } from 'elephantops/util'
export type Score = {
  id: string
  title: string
  intro: string
  moves: string[]
  notes: Record<number, string>
  source?: string
}
export const western: Score[] = [
  {
    id: 'opera',
    title: '歌剧院之局',
    intro: '墨菲执白 · 巴黎，1858 年。留意谁先把最后一枚轻子送上战场。',
    source: 'https://chesstrapguide.com/learn/opera-game-morphy-1858/',
    moves:
      'e4 e5 Nf3 d6 d4 Bg4 dxe5 Bxf3 Qxf3 dxe5 Bc4 Nf6 Qb3 Qe7 Nc3 c6 Bg5 b5 Nxb5 cxb5 Bxb5+ Nbd7 O-O-O Rd8 Rxd7 Rxd7 Rd1 Qe6 Bxd7+ Nxd7 Qb8+ Nxb8 Rd8#'.split(
        ' ',
      ),
    notes: {
      5: '白方趁黑方还没出子，立刻打开中心。',
      9: '后出动时带着对 f7 的潜在威胁。',
      13: '白后和白象一起对准 f7，后还盯着 b7。',
      15: '墨菲没有急着吃 b7，先让另一匹马出动。',
      19: '拆开后翼兵墙，让象能从 b5 将军。',
      23: '长易位同时把车送到 d 线。白方所有剩余子力都能参加进攻。',
      27: '第二辆车接力，继续向 d7 施压。',
      31: '弃后把最后一匹黑马从 d7 引开。',
      33: '白车控制底线，g5 的象守着 d8。看看黑王自己的棋子挡住了哪些退路。',
    },
  },
  {
    id: 'evergreen',
    title: '长青之局',
    intro: '安德森执白对杜弗雷纳 · 1852 年。用伊文斯弃兵换取快速出子。',
    source: 'https://arcadematechess.com/videos/anderssen-vs-dufresne-1852-evergreen-game/',
    moves:
      'e4 e5 Nf3 Nc6 Bc4 Bc5 b4 Bxb4 c3 Ba5 d4 exd4 O-O d3 Qb3 Qf6 e5 Qg6 Re1 Nge7 Ba3 b5 Qxb5 Rb8 Qa4 Bb6 Nbd2 Bb7 Ne4 Qf5 Bxd3 Qh5 Nf6+ gxf6 exf6 Rg8 Rad1 Qxf3 Rxe7+ Nxe7 Qxd7+ Kxd7 Bf5+ Ke8 Bd7+ Kf8 Bxe7#'.split(
        ' ',
      ),
    notes: {
      7: '白方送出 b 兵，吸引黑象走到能被 c 兵攻击的位置。',
      11: '两步兵棋配合，白方抢到中心。',
      21: '象从侧翼对准 e7，压缩黑王易位的空间。',
      33: '马跳到 f6，将军并攻击黑后。',
      37: '后翼车来到 d 线，准备利用这条暂时被白象挡住的直线。',
      41: '白方把后送到 d7，引黑王走到车的攻击线上。',
      43: '象一走，d 线的车也在将军。这是双将，只能移王。',
      47: '白象封住最后的退路，黑王无处可逃。',
    },
  },
]
export const eastern: Score[] = [
  {
    id: 'orange',
    title: '橘中秘 · 弃马十三着',
    intro: '顺炮横车对直车。看看红方怎样用一匹马换来连续进攻的机会。',
    source: 'https://zh.wikipedia.org/wiki/弃马十三着',
    moves:
      'h3e3 h8e8 h1g3 h10g8 i1i2 i10h10 i2d2 h10h4 d2d9 b10a8 a1a2 b8b1 b3b8 g8h10 e3e7 f10e9 a2d2 e10f10 d9d10 e9d10 d2f2 e8f8 f2f8 f10e10 b8e8'.split(
        ' ',
      ),
    notes: {
      2: '双方都把炮摆到中路，形成顺手炮。',
      5: '右车先上一格，给它向左横移留路。',
      9: '车闯进黑方次底线，贴近九宫。',
      11: '红方不救左马，反而把第二辆车提起来。',
      12: '黑炮吃马，离开了防守区域。',
      13: '红炮直抵黑方后翼，瞄着中路。',
      17: '两车在同一路上接力，黑将的安全空间开始缩小。',
      19: '前车送到底线，诱使黑士离开九宫中心。',
      21: '剩下的车改从四路将军，黑炮只好拦住。',
      23: '吃掉挡路的炮，逼黑将回中。',
      25: '重炮杀！两门红炮排在同一线上，前炮正好是后炮的炮架。',
    },
  },
  {
    id: 'plum',
    title: '梅花谱 · 屏风马破当头炮',
    intro: '古谱主线。跟着黑方看，当一翼受压时，怎样用另一翼的马和卒反击。',
    source: 'https://wk.100ke.info/wiki/梅花譜',
    moves:
      'h3e3 h10g8 h1g3 b10c8 i1h1 i10h10 h1h7 g7g6 b1c3 g8f6 c4c5 g6g5 h7f7 f6h5 c3d5 g5g4 d5e7 c10e8 f7h7 h5g3 e7c8 a10c10 c8e7 h10h9 e7f5 h9g9 b3c3 g4f4 f5g7 h8g8 e4e5 f4e4 e3f3 g9f9 c3g3 f9f3 g3g8 b8g8 g7e6 c7c6 h7h8 g8g9 h8h9 c10c9 a1b1 f3g3 g1e3 e4e3 e6f8 c9f9 f8h7 g3f3 f1e2 f3i3 c1e3 i3i1 e3g1 i1g1 e2f1 f9f1 e1e2 g9e9'.split(
        ' ',
      ),
    notes: {
      4: '黑方两马上正，像屏风一样护住中卒。',
      7: '红车过河，深入黑方卒林。',
      10: '黑马来到河边，准备向红方右翼迂回。',
      16: '黑卒过河吃兵，逼近红马，双方都在抢速度。',
      20: '黑马吃掉红方正马，注意黑卒和马的相互配合。',
      26: '黑车横移，找到了可以继续进攻的路线。',
      32: '过河卒吃掉中兵，开始直接影响九宫。',
      38: '黑炮借中象作炮架，吃回红炮。对照双方车的位置，谁更靠近对方的将帅？',
      48: '黑卒逼近红帅，留意它能限制哪些仕相。',
      58: '黑车在底线吃相，进一步拆掉防线。',
      62: '原谱到这里结束。观察最后一手平中炮后，红帅的活动空间。古谱展示实战思路，双方仍有其他选择。',
    },
  },
]
const normalize = (s: string) =>
  s
    .normalize('NFKC')
    .replaceAll('馬', '马')
    .replaceAll('車', '车')
    .replaceAll('砲', '炮')
    .replaceAll('進', '进')
    .replaceAll('後', '后')
    .replaceAll('將', '将')
    .replaceAll('帥', '帅')
    .replaceAll('仕', '士')
    .replaceAll('相', '象')
    .replace(/[一二三四五六七八九]/g, (c) => String('一二三四五六七八九'.indexOf(c) + 1))
export class ScoreError extends Error {
  readonly describe: () => string
  constructor(describe: () => string) {
    super(describe())
    this.describe = describe
  }
}
export function readScore(text: string, x: boolean) {
  if (text.length > 32000) throw new ScoreError(() => tr('棋谱过长', 'Game record is too long'))
  if (!x) {
    const c = new Chess()
    c.loadPgn(text)
    const line = c.history()
    const start = new Chess()
    for (const s of line) start.move(s, { strict: true })
    if (!line.length || start.fen() !== c.fen())
      throw new ScoreError(() =>
        tr('请选择标准初始局面的棋谱', 'Choose a game that starts from the standard position'),
      )
    return line
  }
  const g = new XGame()
  const body = text
    .normalize('NFKC')
    .replace(/^(?:红方|黑方|结果)[ \t:：]+.*$/gm, '')
    .replace(/(^|[\s,。、])\d+[.、]/g, ' ')
  const s = normalize(body).replace(/[\s,，。、]+/g, '')
  let cursor = 0
  while (cursor < s.length) {
    const chunk = s.slice(cursor)
    // Keep older board exports readable without exposing their internal coordinates.
    const coord = chunk.match(/^[a-i](?:10|[1-9])[a-i](?:10|[1-9])/)?.[0]
    const candidates = xMoves(g.pos).filter((m) => normalize(notation(g.pos, m)) === chunk.slice(0, 4))
    if (!coord && candidates.length !== 1)
      throw new ScoreError(() => tr('请检查第 ', 'Check move ') + (1 + g.line.length) + tr(' 手', ''))
    g.move(coord || makeUci(candidates[0]))
    cursor += coord?.length || 4
  }
  if (!g.line.length) throw new ScoreError(() => tr('没有可读的着法', 'No readable moves found'))
  return g.line
}
