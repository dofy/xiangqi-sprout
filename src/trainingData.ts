import type { Decision, Ending, Reference } from './training.ts'
import { xmates } from './xmates.ts'

const cannon: Reference = {
  name: ['Xiangqi Arena · 中炮', 'Xiangqi Arena · Central Cannon'],
  url: 'https://www.xqarena.com/zh-hans/guides/central-cannon',
}
const start = 'h3e3'
const screen = start + ' h10g8 h1g3 i10h10 i1h1'
const river = screen + ' b10c8 c4c5 g7g6 h1h7'
const counter = start + ' b10c8 h1g3'
const same = start + ' h8e8'
export const decisions: Decision[] = [
  {
    id: 'xo-response',
    source: cannon,
    title: ['中炮 · 先守还是对攻', 'Central Cannon · Defend or counter?'],
    setup: start,
    question: [
      '中卒正被红炮瞄准。可以用正马保护，也可以用同侧的炮反击中兵。试一种应法。',
      'Red targets your central pawn. Defend with either central horse or counter with the cannon on the same wing.',
    ],
    hint: [
      '两匹马向内跳都能护卒。也可以把 8 路炮平到中线。',
      'Both horses can jump inward. The cannon on file 8 can also take the center.',
    ],
    options: [
      {
        line: 'h10g8 h1g3 i10h10',
        why: [
          '左马守中卒，也给角上的车腾出位置，下一步就能出直车。',
          'This horse protects the center and vacates the corner chariot’s route to the open file.',
        ],
      },
      {
        line: 'b10c8 h1g3 h8f8',
        why: [
          '右马先守中卒，另一侧的炮有机会放在两马之间，转入反宫马。',
          'The right horse guards the pawn. The other cannon can develop between the horses in the Counter Palace formation.',
        ],
      },
      {
        line: 'h8e8 h1g3 h10g8',
        why: [
          '顺炮也把压力放到对方的中兵上。随后双方跳马，才各自照顾到中路。',
          'Same Direction Cannons counterattack the central pawn. Both sides can now bring out a horse to guard the center.',
        ],
      },
    ],
  },
  {
    id: 'xo-screen',
    source: cannon,
    title: ['屏风马 · 补上另一翼', 'Screen Horses · The other wing'],
    setup: screen,
    question: [
      '双方各出一车。黑方怎样再用一匹马保护中卒，让两翼都参与防守？',
      'Each side has developed a chariot. Bring out a second horse to give the central pawn a second guard.',
    ],
    hint: [
      '看黑方 2 路马向中间跳能控制哪些点。',
      'Look at the squares controlled by an inward jump of the horse on file 2.',
    ],
    options: [
      {
        line: 'b10c8 c4c5 g7g6',
        why: [
          '两匹马都能跳回中卒所在的位置。接下来双方挺兵卒，给马打开向前的通道。',
          'Both horses can now recapture on the central pawn. The flank pawns advance next to clear the horses’ paths.',
        ],
      },
    ],
  },
  {
    id: 'xo-trade',
    source: cannon,
    title: ['屏风马 · 邀兑过河车', 'Screen Horses · Offer a trade'],
    setup: river,
    question: [
      '红车过河压住黑炮。怎样移开炮，让后面的车直接面对红车？',
      'Red’s chariot has crossed the river. Move the cannon to the edge so your chariot faces it directly.',
    ],
    hint: ['让炮向边线平移一格，给同一路的车让路。', 'Slide the cannon one file toward the edge.'],
    options: [
      {
        line: 'h8i8 h7g7 i8i9',
        why: [
          '炮一让，黑车就能沿直线兑车。红车若向中间避兑，黑炮可退一步调整位置。',
          'Moving the cannon uncovers the chariot. If Red sidesteps the exchange, the cannon can retreat one step.',
        ],
      },
    ],
  },
  {
    id: 'xo-crossed',
    source: cannon,
    title: ['过河车 · 保持压力', 'River crossing · Keep the pressure'],
    setup: river + ' h8i8',
    question: [
      '黑方刚刚邀兑。把这辆车向中间平一格，留在黑方阵地，继续牵制马。',
      'Black offers a trade. Move one file inward to keep your chariot deep in enemy territory and attack a horse.',
    ],
    hint: [
      '先看看黑方刚挺过的卒，原来的位置已经空了。',
      'The pawn Black just pushed left an empty point behind it.',
    ],
    options: [
      {
        line: 'h7g7 i8i9',
        why: [
          '车平到黑卒身后，直接盯住上面的马。黑炮可以退一步，准备沿横线活动。',
          'The chariot slips behind the pawn and attacks the horse. The cannon can drop back to work along a rank.',
        ],
      },
    ],
  },
  {
    id: 'xo-palace',
    source: cannon,
    title: ['反宫马 · 给炮找位置', 'Counter Palace · Place the cannon'],
    setup: counter,
    question: [
      '黑方已出右马，想摆反宫马。把另一侧的炮调到士角，留在两匹正马之间。',
      'Your right horse is out. In the Counter Palace formation, place a cannon by the palace between the two future horse posts.',
    ],
    hint: ['把 8 路炮往中路平移两路。', 'Move the cannon from file 8 two files toward the center.'],
    options: [
      {
        line: 'h8f8 i1h1 h10g8',
        why: [
          '先平炮再跳马，炮就落在两马之间。观察与屏风马相比，左炮的位置有什么不同。',
          'Move the cannon first, then develop the other horse. Compare that cannon’s position with the Screen Horses.',
        ],
      },
    ],
  },
  {
    id: 'xo-pair',
    source: cannon,
    title: ['五六炮 · 调动第二门炮', 'Twin cannons on files five and six'],
    setup: counter + ' h8f8 i1h1 h10g8',
    question: [
      '黑方反宫马成形。红方怎样把第二门炮放到中炮旁边，组成五六炮？',
      'Black has the Counter Palace formation. Put the other red cannon beside the central one on file six.',
    ],
    hint: [
      '从八路横移，停在红帅九宫的左上角。',
      'Slide the cannon on file eight to the upper left corner of your palace.',
    ],
    options: [
      {
        line: 'b3d3 a10b10',
        why: [
          '两门炮占住相邻的五、六路。黑方出右车，顺手护住自己尚在原位的炮。',
          'The cannons now occupy adjacent files. Black activates the right chariot, protecting the undeveloped cannon.',
        ],
      },
    ],
  },
  {
    id: 'xo-greed',
    source: cannon,
    title: ['顺炮 · 中卒能吃吗', 'Same Direction · A free pawn?'],
    setup: same,
    question: [
      '黑方也架起中炮。先护中兵，又给右车让出直路，该走哪一匹马？',
      'Black mirrors your cannon. Guard the center while clearing the right chariot’s route. Which horse should move?',
    ],
    hint: [
      '右车要去二路，先把挡路的马跳到能护兵的位置。',
      'The right chariot needs file two. Move the horse there toward the center.',
    ],
    options: [
      {
        line: 'h1g3 h10g8 i1h1',
        why: [
          '一手解决两件事。马守中兵，车能马上到炮刚刚让开的二路。',
          'One move does two jobs. The horse guards the pawn and the chariot takes the file the cannon cleared.',
        ],
      },
      {
        line: 'e3e7 f10e9',
        caution: true,
        why: [
          '黑方上士解将，接着可跳马赶炮。红方为吃一卒已动炮两次，马和车仍在原地。吃到卒也会付出出子时间。',
          'The advisor meets the check. A horse can chase your cannon next. You have moved it twice while your horse and chariot are still at home.',
        ],
      },
    ],
  },
  {
    id: 'xo-lift',
    source: cannon,
    title: ['顺炮 · 横车出动', 'Same Direction · Lift the chariot'],
    setup: same + ' h1g3 h10g8 i1h1',
    question: [
      '红方出直车。黑方准备把左车调到另一翼，第一步怎样让它越过底线的棋子？',
      'Red has a direct chariot. How can Black lift the left chariot so it can cross behind the cannons?',
    ],
    hint: ['只前进一步，就能沿第二条横线调车。', 'A single step forward opens a clear rank.'],
    options: [
      {
        line: 'i10i9 b1c3 i9d9',
        why: [
          '车先离开底线，再横移到另一翼，对准红仕。与红车沿直路前进的路线对照一下。',
          'Lift the chariot, then swing it across to face a red advisor. Compare this with Red’s direct route.',
        ],
      },
    ],
  },
]
const basics: Reference = {
  name: ['Xiangqi Arena · 残局基础', 'Xiangqi Arena · Endgame basics'],
  url: 'https://www.xqarena.com/zh-hans/guides/endgame-basics',
}
const adapted: Reference = {
  ...basics,
  name: ['据 Xiangqi Arena 残局原理改编', 'Practice setup based on Xiangqi Arena principles'],
}
function classic(slug: string): Reference {
  const { source: s } = xmates.find((m) => m.slug === slug)!
  return { name: [s.label, s.en!], url: s.url }
}
// These four studies start at the original XQF diagram, before the short mate exercises.
export const endings: Ending[] = [
  {
    id: 'xe-chariot',
    title: ['单车困帅 · 有将可借', 'Lone chariot · Seal the palace'],
    source: adapted,
    goal: 'win',
    fen: '9/3k5/9/9/9/9/9/9/4K4/1r7 b - - 0 1',
    plan: [
      '执黑。将已经把守一条直路，让车同时管住另一路和一条横线。红帅即使没被将军，也可能无路可走。',
      'Play Black. Your general seals one file. Use the chariot to close another file and a rank. Winning can mean leaving Red no move.',
    ],
    trap: [
      '车若贴着帅又没有保护，可能反被吃掉。落子前数清帅还有几个出口。',
      'Avoid leaving the chariot undefended beside the general. Count the exits after each move.',
    ],
    demo: 'b1f1 e2e3 f1f2',
    notes: {
      1: [
        '将封一侧，车封另一侧和底线，帅只能向前。',
        'Your general closes one side, the chariot closes the other and the back rank. Red must step forward.',
      ],
      3: [
        '车向后收一格，封住退路。帅未被将军，却已困毙。',
        'The chariot steps back to cut off the retreat. No check, but Red loses by stalemate.',
      ],
    },
  },
  {
    id: 'xe-soldier',
    title: ['单兵借帅 · 迫将让路', 'General and soldier · Force a concession'],
    source: basics,
    goal: 'win',
    fen: '9/4k1P2/9/9/9/9/9/9/3K5/9 w - - 0 1',
    plan: [
      '把兵留在黑方次底线，沿横线赶将。帅先等一步，再抓住机会抢中线。',
      'Keep the soldier one rank short of the back edge. Slide it sideways and time the general’s move to the center.',
    ],
    trap: [
      '兵一旦到底就永远不能回头。保留它向前攻击的能力。',
      'A soldier on the last rank cannot turn back. Preserve its forward attack.',
    ],
    demo: 'd2d1 e9e8 g9f9 e8f8 f9e9 f8e8 e9d9 e8f8 d1e1 f8f9 d9e9 f9f10 e1e2',
    notes: {
      1: ['帅仍封着六路，等黑将先动。', 'Keep file six sealed and make Black move.'],
      7: ['兵横过中路，给帅腾出中线。', 'The soldier passes the center and clears the central file.'],
      9: ['帅占中线，黑将不能平回去。', 'The generals cannot face. Black cannot return to the center.'],
      13: [
        '兵控制将的两个出口，帅走等着，黑方困毙。',
        'The soldier covers both exits. The general waits and Black has no move.',
      ],
    },
  },
  {
    id: 'xe-screen-mate',
    title: ['炮仕巧胜 · 运仕搭架', 'Cannon and advisor · Build a screen'],
    source: adapted,
    goal: 'win',
    fen: '9/5k3/9/9/9/9/9/9/9/3AK1C2 w - - 0 1',
    plan: [
      '先让帅守住中路。把炮调到黑将所在的直线，最后才上仕做炮架。',
      'Seal the center with your general. Line the cannon up with the enemy general before bringing in the advisor as its screen.',
    ],
    trap: [
      '炮隔一子才能攻击。别让仕在中路停得太久，挡住帅的视线。',
      'A cannon needs exactly one intervening piece. Do not let the advisor obstruct your own general for too long.',
    ],
    demo: 'e1e2 f9f8 g1f1 f8f9 e2e3 f9f8 d1e2 f8f9 e2f3',
    notes: {
      1: [
        '帅先进到九宫中心，继续守住中路，黑将只能沿肋道进退。',
        'Step into the center of the palace. Your general still bars the central file, so Black can only move up or down.',
      ],
      3: ['炮与将同路，暂时没有炮架。', 'The cannon is aligned, but has no screen yet.'],
      5: [
        '帅继续向前，把九宫中心留给仕。',
        'Advance the general and clear the center of the palace for the advisor.',
      ],
      9: [
        '仕移到炮前，炮将军，帅封住中路。',
        'The advisor becomes the screen. The cannon checks and the general closes the center.',
      ],
    },
  },
  {
    id: 'xe-relay',
    title: ['双鹭窥鱼 · 双马接力', 'Twin herons · A horse relay'],
    source: classic('relay'),
    goal: 'win',
    fen: '3ak3N/4aP3/8R/1rr5N/9/9/9/9/5p3/4K4 w - - 0 1',
    plan: [
      '先用兵把将引到一侧，再用车引开中士，给边线的两匹马创造连续将军的机会。',
      'Lure the general sideways with the soldier. Deflect the central advisor with the chariot and let the two horses take turns checking.',
    ],
    trap: [
      '别忘记黑方也有双车和过河卒。每次弃子都要提前看到下一次将军。',
      'Black has two chariots and an advanced soldier. Find your next check before sacrificing.',
    ],
    demo: 'f9f10 e10f10 i8f8 e9f8 i7h9 f10f9 i10h8',
    notes: {
      1: [
        '兵到底将军，把黑将引到四路。',
        'The soldier checks to draw the general onto Red’s fourth file.',
      ],
      3: [
        '车把士吸引到将的前方，堵住一个出口。',
        'The chariot lures an advisor into the general’s path.',
      ],
      5: [
        '先用后马将军，逼将离开底线。',
        'The rear horse checks first and forces the general off the back rank.',
      ],
      7: [
        '另一匹马退回来将死，前一匹马封住退路。',
        'The second horse retreats with mate. The first covers the way back.',
      ],
    },
  },
  {
    id: 'xe-decoy',
    title: ['兔游月窟 · 弃兵引将', 'Moon cavern · A soldier decoy'],
    source: classic('decoy'),
    goal: 'win',
    fen: '6R2/3P1k3/3a1a3/9/9/6B2/9/B1r6/5p3/4K4 w - - 0 1',
    plan: [
      '红车先退后进。先把黑将逼回底线，再让兵从侧面引将，最后用车横扫底线。',
      'Retreat the chariot to force the general back. The soldier draws it across before the chariot returns to the back rank.',
    ],
    trap: [
      '车先占住次底线，才能限制黑将。不要急着单独送兵。',
      'Control the penultimate rank with the chariot before sacrificing the soldier.',
    ],
    demo: 'g10g9 f9f10 d9d10 f8e9 d10e10 f10e10 g9g10',
    notes: {
      1: [
        '车退一步带将，黑将被迫退到底线。',
        'Retreat with check to drive the general to the back rank.',
      ],
      3: [
        '兵离开次底线，让车继续控制这条横线。',
        'The soldier vacates the rank so the chariot can work along it.',
      ],
      5: ['送兵引将，黑士恰好挡住中路。', 'Offer the soldier. Black’s advisor now blocks the center.'],
      7: ['车回到底线完成横杀。', 'The chariot returns for a back-rank mate.'],
    },
  },
  {
    id: 'xe-horses',
    title: ['双马饮泉 · 辗转腾挪', 'Two horses at the spring'],
    source: classic('twin-horses'),
    goal: 'win',
    fen: '4kab2/3Pa4/4b4/1N1N5/9/9/5p3/4B3n/3p4p/5K2c w - - 0 1',
    plan: [
      '观察两匹马的马腿。先调马占位，再利用兵和另一匹马接力，把将锁在底线。',
      'Watch the horses’ legs. Reposition first, then involve the soldier and the second horse to pin down the general.',
    ],
    trap: [
      '两匹马靠得很近时会互相挡路。每次跳马都看一下另一匹马多控制了哪些点。',
      'Adjacent horses can block one another. After each jump, check which squares the other horse now controls.',
    ],
    demo: 'b7d8 d2e2 d9d10 e10d10 d8b9 d10e10 d7c9 e10d10 c9e8 d10e10 e8g9',
    notes: {
      1: [
        '这一步没有将军。两匹马来到同一路，为兵进底线后的接力做准备。',
        'This quiet jump puts both horses on one file, ready to follow the soldier’s advance.',
      ],
      3: ['兵到底，将黑将引向侧面。', 'The soldier lures the general to the side.'],
      7: [
        '双马都到了次底线，留意接下来哪匹马需要让路。',
        'Both horses reach the penultimate rank. Look for the one that needs to make room.',
      ],
      11: [
        '转马封住最后的出口，两马合力将死。',
        'The final jump closes the net with both horses working together.',
      ],
    },
  },
  {
    id: 'xe-pin',
    title: ['直穷到底 · 双车换攻势', 'Press to the end · A double sacrifice'],
    source: classic('pinned-chariot'),
    goal: 'win',
    fen: '9/4ak3/5a3/6P2/7r1/1r7/9/C2RR4/5p3/4K4 w - - 0 1',
    plan: [
      '双车打开九宫，让兵靠近黑将，再平炮牵住黑车。留意黑车垫将后还能不能吃兵。',
      'Use both chariots to open the palace. Bring the soldier close and pin a defending chariot with the cannon. Can it take the soldier?',
    ],
    trap: [
      '炮、黑车、兵和将在同一直线上时，先数清炮和将之间有几枚子。',
      'When cannon, enemy chariot, soldier and general align, count the pieces between cannon and general.',
    ],
    demo: 'e3e9 f8e9 d3f3 e9f8 f3f8 f9f8 g7f7 f8f9 a3f3 b5f5 f7f8 f9f10 f8f9',
    notes: {
      1: [
        '先弃一车引士，腾出另一辆车的横线。',
        'Sacrifice the first chariot to clear a rank for the other.',
      ],
      5: [
        '再吃士引将，红兵终于能贴近将。',
        'Remove the advisor to draw the general toward the soldier.',
      ],
      9: ['平炮借兵作架，逼黑车垫将。', 'The soldier screens a cannon check. A chariot interposes.'],
      11: [
        '黑车若吃兵，反而独自充当炮架，不能解将。',
        'Capturing the soldier would leave the chariot as the only screen. It would still be check.',
      ],
      13: [
        '牵住黑车后，兵连进两步完成绝杀。',
        'With the chariot pinned, two soldier advances deliver mate.',
      ],
    },
  },
]
