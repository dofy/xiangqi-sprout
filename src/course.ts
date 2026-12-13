import { translate } from './content.ts'
import { currentNotation, moveText } from './notation.ts'
import { inEnglish, tr } from './language.ts'
import { xiang } from './variant.ts'
import { XGame, INITIAL_FEN } from './xgame.ts'
import { xchapters } from './xcourse.ts'
import { Chess, DEFAULT_POSITION } from 'chess.js'
import { openings } from './openings.ts'
import { mateLessons } from './mateLessons.ts'
import { mates } from './mates.ts'

export type Lesson = {
  id: string
  legacyId?: string
  title: string
  text: string
  fen: string
  line: string[]
  hint: string
  why: string
  quiz?: string[]
  correct?: number
  targets?: string[]
  notes?: string[]
  side?: 'w' | 'b'
  mate?: (typeof mates)[number]
  alts?: string[]
}
const F = (pos: string) => (pos.includes(' ') ? pos : pos + ' w - - 0 1')
const move = (
  id: string,
  title: string,
  text: string,
  pos: string,
  moves: string,
  hint: string,
  why: string,
  alts?: string[],
): Lesson => ({
  id,
  title,
  text,
  fen: F(pos),
  line: moves.split(' '),
  hint,
  why,
  alts,
})
const quiz = (
  id: string,
  title: string,
  text: string,
  quiz: string[],
  correct: number,
  why: string,
  fen = DEFAULT_POSITION,
): Lesson => ({ id, title, text, fen: F(fen), quiz, correct, line: [], hint: why, why })
const coords = (id: string, title: string, text: string, targets: string[], why: string): Lesson => ({
  id,
  title,
  text,
  targets,
  why,
  fen: DEFAULT_POSITION,
  line: [],
  hint: '先沿底边找字母，再顺着这一列找到对应的数字。',
})
const basic = [
  coords(
    'board',
    '认识棋盘',
    '棋盘有 8 列、8 行，共 64 格。面向白方，底边从左到右是 a 到 h，左边从下到上是 1 到 8。右下角是浅色格。',
    ['h1', 'a8', 'e4'],
    '字母定列，数字定行。无论哪方在下面，每个格子的名字都不变。',
  ),
  coords(
    'center',
    '找到中心四格',
    '在中心，马能跳向最多 8 个格子，在角落却只有 2 个。用兵占领中心，或用马和象控制它，能让自己的棋子更容易调动。',
    ['d4', 'e4', 'd5', 'e5'],
    '开局要优先考虑这四格。控制一个格子也可以靠远处的棋子。',
  ),
  coords(
    'setup',
    '摆好你的棋子',
    '双方各有 16 枚棋子。第二排摆 8 个兵，底线从两端向中间是车、马、象。后占同色格，王站在旁边。找出白后、白王、黑后和黑王。',
    ['d1', 'e1', 'd8', 'e8'],
    '记住白后在浅格 d1，黑后在深格 d8，两王都在 e 列。',
  ),
  move(
    'first',
    '白方先走',
    '白方先行，双方轮流走，每次走一步。敌子可以被吃掉，己方棋子不能重叠。试着把白王前的兵向前推两格。',
    DEFAULT_POSITION,
    'e4',
    '先选 e2 兵，再点 e4。',
    '兵从起点出发时可以走两格。现在轮到黑方。',
  ),
  quiz(
    'goal',
    '怎样才算赢',
    '王受到攻击叫将军。被将军的一方必须立即解除威胁。无论怎样走都不能解除将军，就叫将死。国际象棋的获胜目标是什么？',
    ['吃掉所有的兵', '将死对方的王', '先把兵送到底线'],
    1,
    '将死时棋局立即结束，双方不会实际吃掉王。对方认输也能获胜。',
  ),
  quiz(
    'value',
    '交换划算吗',
    '估算子力时，兵约 1 分，马和象各 3 分，车 5 分，后 9 分。王不能交换。只看子力，用一匹马换到什么赚得最多？',
    ['两个兵', '一只象', '一辆车'],
    2,
    '车比马约多 2 分。实战还要看王是否安全、棋子是否活跃。',
  ),
  move(
    'notation',
    '看懂棋谱',
    'K 是王，Q 是后，R 是车，B 是象，N 是马，兵省略字母。x 表示吃子，+ 是将军，# 是将死。请照谱走 Nf3。',
    DEFAULT_POSITION,
    'Nf3',
    'N 代表马，f3 是终点。',
    '棋谱通常只写终点。两枚同类棋子都能到达时，会补充起始列或行。',
  ),
]
const pieces = [
  move(
    'pawn',
    '兵的直行',
    '白兵向第 8 行前进。第一步可以走一格，也可以连续走两格，中间不能有子。之后每次只能前进一步，不能后退。把 d 兵送入中心。',
    DEFAULT_POSITION,
    'd4',
    '选 d2 兵，向前两格。',
    '兵无法跳过挡路的棋子。黑兵则往第 1 行前进。',
  ),
  move(
    'take',
    '兵的斜吃',
    '兵前面的格子被挡住时，仍可斜向前吃一格。请吃掉黑马。',
    '7k/8/8/3np3/4P3/8/8/6K1',
    'exd5',
    'e4 兵正前方被挡住，看看左前方。',
    'exd5 表示从 e 列斜着吃到 d5。',
  ),
  move(
    'rook',
    '车走直线',
    '车可以水平或竖直走任意格，不能转弯或跳子。请用车吃掉黑象。',
    '7k/8/2b5/8/8/8/2R5/6K1',
    'Rxc6',
    '沿 c 列向上看。',
    '没有兵阻挡的开放线很适合车。',
  ),
  move(
    'bishop',
    '象走斜线',
    '象可以沿对角线走任意格，不能跳子。每只象一生都在同一种颜色的格子上。用象吃掉远处的黑车。',
    '6k1/8/5r2/8/8/8/1B6/6K1',
    'Bxf6',
    '从 b2 沿深色斜线走到 f6。',
    '两只象各控制一种颜色，配合起来能覆盖整个棋盘。',
  ),
  move(
    'knight',
    '马走日字',
    '马沿一个方向走两格，再垂直转一格。它可以跳过棋子，落点必须为空格或有对方棋子。把王翼马跳到 f3。',
    DEFAULT_POSITION,
    'Nf3',
    '从 g1 向前两格，再向左一格。',
    '马每次都会从深格跳到浅格，或从浅格跳到深格。',
  ),
  move(
    'queen',
    '后的威力',
    '后可以像车一样走横线和竖线，也可以像象一样走斜线。一次只能沿一条直线走。吃掉黑车并将军。',
    '7k/8/7r/8/8/8/3Q4/6K1',
    'Qxh6+',
    '沿 d2 到 h6 的斜线。',
    '后在 h6 沿 h 列攻击黑王。后不能像马那样跳跃。',
  ),
  move(
    'king',
    '王的安全',
    '王可以向八个方向走一格，但不可以走进对方的攻击范围。两个王不能相邻。请吃掉没有保护的黑车。',
    '7k/8/8/8/8/4r3/3K4/8',
    'Kxe3',
    '从 d2 向右前方走一步。',
    '王在残局中也能亲自参与进攻，吃子之前始终要检查目标格是否安全。',
  ),
]
const rules = [
  move(
    'check',
    '解除将军',
    '被将军时有三种解法，移王、吃掉攻击者、垫子挡住攻击。请用象挡住黑车，保留王的位置。',
    '4r1k1/8/8/8/8/8/8/3BK3',
    'Be2',
    '把象放到王和车之间。',
    '马的将军无法用垫子阻挡，因为马会跳跃。',
  ),
  move(
    'castle',
    '短易位',
    '王和这侧的车都没动过，中间没有棋子，王当前、经过和到达的格子都没被攻击，才能易位。向右移动白王两格。',
    'r3k2r/ppp2ppp/8/8/8/8/PPP2PPP/R3K2R w KQkq - 0 1',
    'O-O',
    '点 e1，再点 g1。车会自动移动。',
    '王落在 g1，车落在 f1。易位是一步棋。',
  ),
  move(
    'long',
    '长易位',
    '长易位同样让王走两格，后翼车跨过王停在旁边。王和车之间三格都要空，但 b1 被攻击不妨碍白方长易位。向后翼易位。',
    'r3k2r/ppp2ppp/8/8/8/8/PPP2PPP/R3K2R w KQkq - 0 1',
    'O-O-O',
    '将 e1 的王移动到 c1。',
    '长易位后王在 c1，车在 d1，留意 a 兵是否安全。',
  ),
  quiz(
    'through',
    '能穿过将军吗',
    '黑车控制 f1，白王和右侧的车都从没走过。白方现在可以短易位吗？',
    ['可以，终点安全就行', '不行，王会经过被攻击的 f1'],
    1,
    '王不能借易位躲避将军，也不能穿过被攻击的格子。',
    'k4r2/8/8/8/8/8/8/4K2R w K - 0 1',
  ),
  move(
    'ep',
    '吃过路兵',
    '黑兵刚从 d7 一次走到 d5，经过了白兵可以攻击的 d6。只有紧接着的这一步，你可以假装它只走了一格来吃它。',
    '7k/8/8/3pP3/8/8/8/6K1 w - d6 0 2',
    'exd6',
    '移动 e5 的兵到空格 d6。',
    '你的兵落到 d6，d5 的黑兵离开棋盘。错过这一回合就不能再吃过路兵。',
  ),
  move(
    'promotion',
    '兵的升变',
    '兵走到最后一行，必须立刻变为同色的后、车、象或马。即使原来的后还在也能再得到一个后。把兵升变成后。',
    '7k/2P5/8/8/8/8/8/6K1',
    'c8=Q+',
    '走到 c8 后点选后。',
    '通常选后，但有时升变为马能制造特殊的将军机会。',
  ),
  quiz(
    'stalemate',
    '逼和与将死',
    '轮到黑方。黑王没被将军，却没有任何合法着法，黑方也没有别的棋子能走。结果如何？',
    ['白方将死', '黑方可以跳过回合', '逼和，双方和棋'],
    2,
    '无合法着法时先看王是否被攻击。被攻击是将死，没有被攻击则是逼和。',
    '7k/5K2/6Q1/8/8/8/8/8 b - - 0 1',
  ),
  quiz(
    'draw',
    '其他和棋方式',
    '双方可协议和棋。相同局面出现三次，或连续 50 回合双方都没有动兵和吃子，通常可申请和棋。相同局面需要连续出现吗？',
    ['不必连续', '必须连续'],
    0,
    '还要求轮到同一方且走棋权利相同。五次重复或 75 回合则自动和棋，最后一步将死优先。本站对战在三次或 50 回合时自动按和棋处理。',
  ),
]
const tactics = [
  move(
    'fork',
    '马的双攻',
    '双攻是用一枚棋子同时威胁两个目标。先用马将军，再拿下皇后。',
    'r1bqr2k/ppp2ppp/2np1n2/2b1p1N1/2B1P3/2PP4/PP1N1PPP/R1BQ1RK1 w - - 5 9',
    'Nxf7+ Kg8 Nxd8+',
    '找出能同时攻击 h8 和 d8 的马位。',
    '黑王必须应将。白马离开 f7 时又让 c4 的象将军，这也是一次闪将。',
  ),
  move(
    'discovery',
    '闪将',
    '移开前面的棋子，露出后面的攻击叫闪击。试着让没移动的棋子将军，趁机赢后。',
    'q3k3/pp3ppp/8/8/4B3/8/PP3PPP/4R1K1',
    'Bxb7+ Kd7 Bxa8',
    '白车和黑王在同一列，挡路的象移开后能攻击哪里？',
    '白车将军时，黑后没时间吃掉 b7 的象。',
  ),
  move(
    'pin',
    '绝对牵制',
    '一枚棋子如果移动就会让己方王被将军，这种移动不合法。看看黑马身后是谁，试着安全吃车。',
    '4k3/p4ppp/1prp4/4n3/8/6P1/PPP2PBP/4R1K1',
    'Bxc6+',
    '黑马一旦离开 e5，白车就会攻击黑王。',
    '黑马不能回吃。王一旦离开 e 列，别忘记重新检查马的攻击。',
  ),
  move(
    'unpin',
    '牵制消失之后',
    '黑王刚走到 f8，黑马重新获得了自由。沿原来的斜线把白象撤回安全的格子，同时保持对中心的控制。',
    '5k2/p4ppp/1pBp4/4n3/8/6P1/PPP2P1P/4R1K1',
    'Bd5',
    '在 d5、e4、g2 中任选一格。',
    'd5 瞄准 f7，e4 靠近中心，g2 能护王。对方走完后，重新判断威胁。',
    ['Be4', 'Bg2'],
  ),
  move(
    'skewer',
    '串击',
    '当价值更高的棋子在前面时，可以先攻击它，迫使它让路。用将军赢得黑后。',
    '4q3/p4ppp/1p1p4/4k3/8/6P1/PPP2PBP/2R3K1',
    'Re1+ Kf6 Rxe8',
    '黑王与黑后在同一条竖线上。',
    '牵制让前面的棋子动不了，串击让前面的棋子不得不走。',
  ),
  move(
    'pawnfork',
    '小兵捉双',
    '兵也能双攻！用兵同时攻击两枚轻子，黑方撤象后吃掉马。',
    '6k1/8/2n1b3/8/3P4/8/8/6K1',
    'd5 Bf5 dxc6',
    '让白兵同时瞄准 c6 和 e6。',
    '双攻前要确认兵本身安全，尤其要看对方能否直接吃掉它。',
  ),
  move(
    'under',
    '升变双攻',
    '白兵即将升变。找到一种既能将军又能攻击黑后的升变方式，再吃掉后。',
    '8/4P3/3k1q2/8/8/8/8/6K1',
    'e8=N+ Kc5 Nxf6',
    'd6 和 f6 都在马的攻击范围内。',
    '升变为马能产生后无法制造的双攻。',
  ),
]
const endings = [
  move(
    'oppose',
    '王的对峙',
    '两王沿直线中间隔一格，轮到走棋的一方必须让路。让白王走到黑王正前方，帮兵争取空间。',
    '8/4k3/8/8/4K3/4P3/8/8',
    'Ke5',
    '在 e 列向前一步，和黑王之间隔一格。',
    '轮到黑王走。它不能向前靠近白王，只能退后或走向一侧。',
  ),
  move(
    'square',
    '方形法则',
    '黑兵向第 1 行冲刺。以它到升变格的距离为边长画正方形，白王一步进入这个范围才追得上。沿斜线靠近并追上它。',
    '7k/8/8/p4K2/8/8/8/8',
    'Ke4 a4 Kd3 a3 Kc2 a2 Kb2',
    '往 e4、d3、c2 走，最后在 b2 守住升变格。',
    '即使黑兵升变，白王也能立刻吃掉它。',
  ),
  move(
    'escort',
    '护送兵升变',
    '兵自己走会被王吃掉时，用自己的王护送。白王已经控制升变格，推进并升后。',
    '8/1KP1k3/8/8/8/8/8/8',
    'c8=Q',
    '白王在 b7，守住了 c8。',
    '后能控制大片空间。接下来限制对方王的活动，避免逼和。',
  ),
  move(
    'ladder',
    '双车阶梯杀',
    '一辆车封住逃跑路线，另一辆车将军。交替前进，直到黑王退到底线。',
    '8/7k/R7/1R6/8/8/8/K7',
    'Rb7+ Kg8 Ra8#',
    '先让 b 线的车去第 7 行。',
    '两车分工，b7 车封住第 7 行，a8 车完成将死。',
  ),
  move(
    'rookmate',
    '单车杀王',
    '把王限制在底线，自己的王隔一格对峙。找出车的最后一步。',
    '4k3/8/4K3/8/8/8/R7/8',
    'Ra8#',
    '白王已经控制 d7、e7、f7。',
    '单车需要王配合，车负责底线，王挡住逃跑方向。',
  ),
  move(
    'queenmate',
    '单后杀王',
    '后贴近对方王时需要保护。让白后在白王保护下贴脸将死。',
    '7k/8/5K2/8/8/8/6Q1/8',
    'Qg7#',
    '找一个白王保护、又紧挨黑王的格子。',
    '黑王不能吃后，也没有安全的逃跑格。',
  ),
]
const strategy = [
  move(
    'develop',
    '带着威胁出子',
    '黑方过早出后。出动后翼马，攻击皇后，争取多一个发展回合。',
    'rnb1kbnr/ppp2ppp/8/3q4/8/8/PPPP1PPP/RNBQKBNR w KQkq - 0 3',
    'Nc3',
    '用 b1 的马攻击 d5。',
    '同一步兼顾出子与攻击。对方花时间撤后，你就能抢先完成部署。',
  ),
  move(
    'prepare',
    '中心突破的准备',
    '回到意大利开局。推进 c 兵一格，支援将来的 d4，同时给白象留一条撤退路线。',
    'r1bqk2r/ppp2ppp/2np1n2/2b1p3/2B1P3/3P1N2/PPP2PPP/RNBQ1RK1 w kq - 0 6',
    'c3',
    'c 兵的落点要能保护 d4。',
    'c3 暂时占用了后翼马的常用格，因此之后常考虑 Nbd2。',
  ),
  move(
    'openfile',
    '抢占开放线',
    '没有任何兵的列叫开放线。把白车放到中央唯一不被双方兵挡住的列上。',
    'r5k1/ppp2ppp/3p4/8/8/3P4/PPP2PPP/R5K1',
    'Re1',
    '横向调车，找 d 列旁边的空列。',
    '开放线是车进入敌阵的通道，尤其可以考虑入侵第 7 行。',
  ),
  quiz(
    'safety',
    '将军前先算一手',
    '白象瞄准 f7。白方若立刻 Bxf7+，黑王能安全吃回这只象吗？',
    ['能，白象没有同伴保护', '不能，被将军只能逃跑'],
    0,
    '先列出对方最强的回应。即使让黑王丧失易位权，这里用象换兵也不划算。',
    'r1bqk2r/ppp2ppp/2np1n2/2b1p3/2B1P3/3P1N2/PPP2PPP/RNBQ1RK1 w kq - 0 6',
  ),
  move(
    'escape',
    '给王留扇窗',
    '白王被自己的三个兵堵在底线。黑方威胁下一步 Ra1#。请用 h 兵给白王打开一个逃跑格。',
    'r5k1/5ppp/8/8/8/8/5PPP/6K1',
    'h3',
    '向前移动 h2 兵，让出 h2 格。',
    '小小的一步就能预防底线将死，若黑车将军，王可以去 h2。',
    ['h4'],
  ),
]
const source = xiang
  ? xchapters
  : [
      { title: '初识国际象棋', desc: '棋盘、摆法与胜负目标', lessons: basic },
      { title: '棋子走法', desc: '认识六种棋子的本领', lessons: pieces },
      { title: '规则与特殊走法', desc: '将军、易位、升变与和棋', lessons: rules },
      {
        title: '常见开局',
        desc: '执白执黑，读懂每一步',
        lessons: openings.map(([id, title, side, text, steps]): Lesson => ({
          id,
          title,
          side,
          text,
          line: steps.flatMap(([pair]) => pair.split(' ')),
          notes: steps.map((s) => s[1]),
          fen: DEFAULT_POSITION,
          hint: '这是常见的一条示范路线，实战中对手还有其他应法。',
          why: steps.at(-1)![1],
        })),
      },
      { title: '基础战术', desc: '双攻、牵制、闪击与串击', lessons: tactics },
      { title: '一步杀', desc: '看准机会，一击将死', lessons: mateLessons(mates, 1) },
      { title: '两步杀', desc: '预判防守，算出下一手', lessons: mateLessons(mates, 2) },
      { title: '残局入门', desc: '兵的升变与基础杀王法', lessons: endings },
      { title: '实战策略', desc: '主动出子，保护自己的王', lessons: strategy },
    ]
function localizedChapters() {
  const translated = !inEnglish()
    ? source
    : source.map((chapter) => ({
        title: translate(chapter.title),
        desc: translate(chapter.desc),
        lessons: chapter.lessons.map((l): Lesson => ({
          ...l,
          title: l.mate?.en.title ?? translate(l.title),
          text: l.mate?.en.text ?? translate(l.text),
          hint: l.mate?.en.hint ?? translate(l.hint),
          why: l.mate?.en.why ?? translate(l.why),
          quiz: l.quiz?.map(translate),
          notes: l.notes?.map(translate),
        })),
      }))
  if (!xiang || currentNotation() === 'zh') return translated
  return translated.map((c) => ({
    ...c,
    lessons: c.lessons.map((l): Lesson => ({
      ...l,
      text:
        l.id === 'x-read'
          ? tr(
              '试走 C2=5。C 是炮，2 是起始路，= 表示平移，5 是目标路。这里红方用大写，黑方用小写，例如 h8+7 表示黑马从 8 路进到 7 路。',
              'Try C2=5. C stands for cannon, 2 is the starting file, = means sideways and 5 is the destination file. We show Red in uppercase and Black in lowercase. Black can reply h8+7 to develop a horse.',
            )
          : moveText(l.text),
      hint: moveText(l.hint),
      why:
        l.id === 'x-read'
          ? tr(
              '从走棋方的右手边数路。+ 表示进，− 表示退。直进直退时末位记步数，如 R1+1。斜走时末位记目标路，如 H2+3。',
              'Count files from the mover’s right. Use + to advance and − to retreat. The last digit gives the distance for a straight move such as R1+1, or the destination file for a move such as H2+3.',
            )
          : moveText(l.why),
      notes: l.notes?.map(moveText),
      quiz: l.quiz?.map(moveText),
    })),
  }))
}
export let chapters = localizedChapters()
export let lessons = chapters.flatMap((c) => c.lessons)
if (typeof window !== 'undefined')
  window.addEventListener('yahaha-preferences', () => {
    chapters = localizedChapters()
    lessons = chapters.flatMap((c) => c.lessons)
  })

export const chapterOf = (l: Lesson) => chapters.findIndex((c) => c.lessons.includes(l))
export const startFen = xiang ? INITIAL_FEN : DEFAULT_POSITION
export function replay(fen: string, line: string[]) {
  if (fen.split(' ')[0].split('/').length === 10) {
    const game = new XGame(fen)
    for (const m of line) game.move(m)
    return game
  }
  const game = new Chess(fen)
  for (const m of line) game.move(m, { strict: true })
  return game
}
export function choices(l: Lesson, line: string[]) {
  if (l.mate) return line.length === 0 ? [l.mate.s] : l.mate.answers[line[1]] || []
  return [l.line[line.length], ...(l.alts || [])].filter(Boolean)
}
