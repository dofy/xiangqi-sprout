// Keep each adjective paired across languages. Display names never identify accounts.
export const adjectives = [
  ['机智', 'Clever'],
  ['悠闲', 'Chill'],
  ['勇敢', 'Brave'],
  ['温柔', 'Gentle'],
  ['快乐', 'Happy'],
  ['好奇', 'Curious'],
  ['聪明', 'Smart'],
  ['活泼', 'Lively'],
  ['冷静', 'Calm'],
  ['敏捷', 'Swift'],
  ['幸运', 'Lucky'],
  ['可爱', 'Cute'],
  ['神秘', 'Mystic'],
  ['热心', 'Kind'],
  ['俏皮', 'Playful'],
  ['闪亮', 'Shiny'],
  ['无畏', 'Fearless'],
  ['骄傲', 'Proud'],
  ['沉着', 'Steady'],
  ['灵巧', 'Nimble'],
  ['自在', 'Free'],
  ['勤奋', 'Diligent'],
  ['乐观', 'Upbeat'],
  ['大胆', 'Bold'],
  ['飞快', 'Speedy'],
  ['专注', 'Focused'],
  ['安静', 'Quiet'],
  ['灵动', 'Agile'],
  ['害羞', 'Shy'],
  ['爱笑', 'Smiling'],
  ['友善', 'Friendly'],
  ['调皮', 'Cheeky'],
  ['贪睡', 'Sleepy'],
  ['愉快', 'Merry'],
  ['自信', 'Confident'],
  ['勇猛', 'Fierce'],
  ['优雅', 'Elegant'],
  ['酷酷', 'Cool'],
  ['耐心', 'Patient'],
  ['随和', 'Easygoing'],
  ['可靠', 'Reliable'],
  ['机灵', 'Witty'],
  ['谨慎', 'Careful'],
  ['顽强', 'Tough'],
  ['悠哉', 'Relaxed'],
  ['暖心', 'Caring'],
  ['阳光', 'Sunny'],
  ['机敏', 'Alert'],
  ['迷你', 'Tiny'],
  ['奇妙', 'Magic'],
]

// A new avatar keeps the adjective. The dice choose a different one.
export function nickname(label: string, english: boolean, previous = '', keepAdjective = false) {
  const current = adjectives.findIndex(
    ([zh, en]) => previous.startsWith(zh + '的') || previous.startsWith(en + ' '),
  )
  let index = current
  if (!keepAdjective || current < 0) {
    const count = adjectives.length - (current < 0 ? 0 : 1)
    index = Math.floor(Math.random() * count)
    if (current >= 0 && index >= current) index++
  }
  const [zh, en] = adjectives[index]
  return english ? en + ' ' + label : zh + '的' + label
}
