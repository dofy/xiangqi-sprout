import { useState } from 'react'
import { Bot, Swords, Users } from 'lucide-react'
import { ActionDialog } from './ui/Actions'
import { color, type Props as BoardProps } from './Board'
import { XGame } from './xgame'
import { tr } from './language'
import { computerGame, firstSide } from './computer'
import { useStore, edit } from './store'
import { createRoom } from './roomDraft'
import { xiang } from './variant'

export const levels = () => [
  tr('启蒙', 'Starter'),
  tr('简单', 'Easy'),
  tr('进阶', 'Medium'),
  tr('困难', 'Hard'),
  tr('大师', 'Master'),
]

export function GameSetup({ fen, friend = false }: { fen?: string; friend?: boolean }) {
  const { profile } = useStore()
  const turn = firstSide(fen)
  const [side, pick] = useState<'w' | 'b' | '?'>(turn)
  const [level, set] = useState(0)
  function start() {
    const human = side === '?' ? (Math.random() > 0.5 ? 'w' : 'b') : side
    if (friend && fen) return createRoom({ fen, side: human })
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
          {friend ? <Users aria-hidden="true" /> : <Bot aria-hidden="true" />}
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
                : friend
                  ? tr('由好友先走', 'Your friend plays first')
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
      {!friend && (
        <>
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
        </>
      )}
      {fen && (
        <small>
          {friend
            ? tr(
                '创建独立房间后，复制邀请链接发给好友。只分享当前局面，原谱保留。',
                'Create a new room and copy the invite for your friend. Only the current position is shared. Your record stays intact.',
              )
            : tr(
                '另存为新棋局，原谱和研习进度不变。',
                'A new game will be saved separately. Your original game and study progress stay intact.',
              )}
        </small>
      )}
      <button className="primary" onClick={start}>
        {friend ? <Users /> : <Swords />}
        {friend ? tr('创建好友房间', 'Create room') : tr('开始对战', 'Start game')}
      </button>
    </>
  )
}

export function PlayFromHere({
  game,
  pause,
  friendOnly = false,
}: {
  game: BoardProps['game']
  pause?: () => void
  friendOnly?: boolean
}) {
  const [snapshot, setSnapshot] = useState<{ fen: string; friend: boolean }>()
  function open(friend: boolean) {
    pause?.()
    const fen = game instanceof XGame ? game.fen() : game.fen({ forceEnpassantSquare: true })
    setSnapshot({ fen, friend })
  }
  if (game.isGameOver())
    return (
      <button className="secondary play-here" disabled>
        {tr('局面已结束，无法续弈', 'Game over · Cannot continue')}
      </button>
    )
  return (
    <div className="continuation-actions">
      {!friendOnly && (
        <button className="primary play-here" aria-haspopup="dialog" onClick={() => open(false)}>
          <Bot />
          {tr('从这里对战电脑', 'Play from here')}
        </button>
      )}
      <button className="secondary invite-here" aria-haspopup="dialog" onClick={() => open(true)}>
        <Users />
        {tr('邀请好友续弈', 'Invite a friend')}
      </button>
      {snapshot && (
        <ActionDialog
          title={
            snapshot.friend
              ? tr('邀请好友续弈', 'Invite a friend')
              : tr('从当前局面续弈', 'Play from this position')
          }
          close={() => setSnapshot(undefined)}
        >
          <GameSetup fen={snapshot.fen} friend={snapshot.friend} />
        </ActionDialog>
      )}
    </div>
  )
}
