import { useState } from 'react'
import { Bot, Swords } from 'lucide-react'
import { ActionDialog } from './ui/Actions'
import { color, type Props as BoardProps } from './Board'
import { XGame } from './xgame'
import { tr } from './language'
import { computerGame, firstSide } from './computer'
import { useStore, edit } from './store'
import { xiang } from './variant'

export const levels = () => [
  tr('启蒙', 'Starter'),
  tr('简单', 'Easy'),
  tr('进阶', 'Medium'),
  tr('困难', 'Hard'),
  tr('大师', 'Master'),
]

export function ComputerSetup({ fen }: { fen?: string }) {
  const { profile } = useStore()
  const turn = firstSide(fen)
  const [side, pick] = useState<'w' | 'b' | '?'>(turn)
  const [level, set] = useState(0)
  function start() {
    const human = side === '?' ? (Math.random() > 0.5 ? 'w' : 'b') : side
    const game = computerGame(human, level, fen)
    edit({ games: [game, ...profile.data.games] })
    location.hash = 'play/' + game.id
  }
  const sides = [
    ['w', xiang ? tr('执红', 'Red') : tr('执白', 'White')],
    ['b', tr('执黑', 'Black')],
    ['?', tr('随机', 'Random')],
  ] as const
  return (
    <>
      {fen && (
        <div className="turn-preview" role="status">
          <Bot aria-hidden="true" />
          <div>
            <b>
              {tr('第 ', 'Move ')}
              {Number(fen.split(' ')[5]) || 1}
              {tr(' 回合 · ', ' · ')}
              {color(turn)}
              {tr('方走棋', ' to move')}
            </b>
            <small>
              {side === turn
                ? tr('由你先走', 'You play first')
                : tr('电脑将先走一步', 'The computer plays first')}
            </small>
          </div>
        </div>
      )}
      <b>{tr('选择执子', 'Choose a side')}</b>
      <div className="row choices">
        {sides.map(
          ([value, label]) =>
            (!fen || value !== '?') && (
              <button
                key={value}
                aria-pressed={side === value}
                className={side === value ? 'selected' : ''}
                onClick={() => pick(value)}
              >
                {label}
              </button>
            ),
        )}
      </div>
      <b>{tr('对手难度', 'Difficulty')}</b>
      <div className="row choices game-levels">
        {levels().map((l, i) => (
          <button
            aria-pressed={level === i}
            className={level === i ? 'selected' : ''}
            key={i}
            onClick={() => set(i)}
          >
            {l}
          </button>
        ))}
      </div>
      {fen && (
        <small>
          {tr(
            '另存为新棋局，原谱和研习进度不变。',
            'A new game will be saved separately. Your original game and study progress stay intact.',
          )}
        </small>
      )}
      <button className="primary" onClick={start}>
        <Swords />
        {tr('开始对战', 'Start game')}
      </button>
    </>
  )
}

export function PlayFromHere({ game, pause }: { game: BoardProps['game']; pause?: () => void }) {
  const [snapshot, setSnapshot] = useState<string>()
  const ended = game.isGameOver()
  return (
    <>
      <button
        className="primary play-here"
        aria-haspopup="dialog"
        disabled={ended}
        onClick={() => {
          pause?.()
          setSnapshot(game instanceof XGame ? game.fen() : game.fen({ forceEnpassantSquare: true }))
        }}
      >
        <Bot />
        {ended
          ? tr('局面已结束，无法续弈', 'Game over · Cannot continue')
          : tr('从这里对战电脑', 'Play from here')}
      </button>
      {snapshot && (
        <ActionDialog
          title={tr('从当前局面续弈', 'Play from this position')}
          close={() => setSnapshot(undefined)}
        >
          <ComputerSetup fen={snapshot} />
        </ActionDialog>
      )}
    </>
  )
}
