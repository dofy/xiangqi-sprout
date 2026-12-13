// Shared with Chess Sprout and Xiangqi Sprout. IDs are persisted in profiles and URLs.
// Keep the order stable and append new designs at the end.
const emoji = [
  ['狐狸', 'Fox', '#ffe5ac', '🦊'],
  ['青蛙', 'Frog', '#ccedd6', '🐸'],
  ['企鹅', 'Penguin', '#d8e9fa', '🐧'],
  ['小熊', 'Bear', '#f6d6c0', '🐻'],
  ['老虎', 'Tiger', '#ffe6ab', '🐯'],
  ['熊猫', 'Panda', '#d2eced', '🐼'],

  ['小猫', 'Cat', '#f9dfd1', '🐱'],
  ['小狗', 'Dog', '#ffedb9', '🐶'],
  ['兔子', 'Rabbit', '#eedfff', '🐰'],
  ['考拉', 'Koala', '#c9eedf', '🐨'],
  ['狮子', 'Lion', '#ffdbb3', '🦁'],
  ['猫头鹰', 'Owl', '#e2e4ff', '🦉'],

  ['鲸鱼', 'Whale', '#c4eff3', '🐳'],
  ['章鱼', 'Octopus', '#ffdbd7', '🐙'],
  ['海龟', 'Sea turtle', '#d5f0c9', '🐢'],
  ['海豚', 'Dolphin', '#d7e5ff', '🐬'],
  ['螃蟹', 'Crab', '#ffebbd', '🦀'],
  ['热带鱼', 'Tropical fish', '#c6f2e5', '🐠'],

  ['机器人', 'Robot', '#d8e6ff', '🤖'],
  ['火箭', 'Rocket', '#e3dcff', '🚀'],
  ['行星', 'Planet', '#d3eaff', '🪐'],
  ['独角兽', 'Unicorn', '#ffdfeb', '🦄'],
  ['小龙', 'Dragon', '#cdf1dc', '🐲'],
  ['帆船', 'Sailboat', '#caecf8', '⛵'],
]

const extra = [
  ['猴子', 'Monkey', '#ffe2b5', '🐵'],
  ['小狼', 'Wolf', '#d5e7ff', '🐺'],
  ['仓鼠', 'Hamster', '#ffe1cb', '🐹'],
  ['浣熊', 'Raccoon', '#e7deff', '🦝'],
  ['霸王龙', 'T. rex', '#d5efca', '🦖'],
  ['新芽', 'Sprout', '#c9f1ed', '🌱'],
]

const emojiArt = ([zh, en, bg, glyph]: string[]) => [
  zh,
  en,
  bg,
  `<text x="40" y="57" text-anchor="middle" font-size="48" font-family="Apple Color Emoji,Segoe UI Emoji,Noto Color Emoji,sans-serif">${glyph}</text>`,
]

// A small set of board pieces drawn on the same grid for every device.
const chess = [
  [
    '白马',
    'White knight',
    '#b9ead8',
    '#fffdf5',
    '#254353',
    '#ffb53e',
    '<path d="M24 56Q25 48 39 36L25 42Q18 45 15 38L14 32L29 16V9L41 14L50 11L49 17Q65 24 59 56Z"/><circle cx="32" cy="26" r="1.5"/><path d="M20 34h1"/>',
  ],
  [
    '金后',
    'Golden queen',
    '#ffe9b2',
    '#ffc458',
    '#703d25',
    '#fffbdd',
    '<path d="M24 56L15 24L30 34L40 15L50 34L65 24L56 56Z"/><circle cx="15" cy="23" r="4"/><circle cx="40" cy="15" r="4"/><circle cx="65" cy="23" r="4"/>',
  ],
  [
    '黑车',
    'Black rook',
    '#c6def9',
    '#254353',
    '#fffdf5',
    '#84e3c5',
    '<path d="M22 56L27 34L20 28V13H30V22H36V13H44V22H50V13H60V28L53 34L58 56Z"/><path d="M27 34H53"/>',
  ],
].map(([zh, en, bg, fill, ink, accent, shape], i) => [
  zh,
  en,
  bg,
  `<g stroke="${ink}" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round" fill="${fill}">
    ${shape}
    ${i === 0 ? '' : '<path d="M33 41v2m14-2v2m-10 2q3 4 6 0" stroke-width="3" fill="none"/>'}
    <rect x="17" y="55" width="46" height="13" rx="5"/>
    <path d="M24 61.5h32" stroke="${accent}"/>
  </g>`,
])

// Use strokes for the inscriptions so they also work without a Chinese font.
const xiangqi = [
  [
    '红帅',
    'Red marshal',
    '#ffe3a4',
    '#bc3b24',
    'M19 29V45M29 19V40Q29 54 21 60M37 52V29H60V49Q60 53 55 52M48 18V62',
  ],
  [
    '黑将',
    'Black general',
    '#f7dfb8',
    '#234257',
    'M18 25L24 34M17 51L29 41M29 19V61M39 25L56 19M37 29L42 35M55 26L47 36M35 41H62M54 34V57Q54 62 47 59M38 47L43 53',
  ],
  [
    '红马',
    'Red horse',
    '#ffddaf',
    '#ae3022',
    'M23 21H54L50 39M29 29L26 39H60L57 55Q56 63 46 59M18 50H48',
  ],
].map(([zh, en, bg, ink, path]) => [
  zh,
  en,
  bg,
  `<g stroke="${ink}" fill="none">
    <circle cx="40" cy="40" r="34" stroke-width="3"/>
    <path d="${path}" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/>
  </g>`,
])

// Zero follows each design's original palette, including pre-color profiles.
export const avatarColors = [
  ['原色', 'Original', ''],
  ['柠檬黄', 'Lemon', '#ffea8a'],
  ['蜜橙', 'Apricot', '#ffc38b'],
  ['珊瑚红', 'Coral', '#ffada0'],
  ['樱花粉', 'Blossom', '#ffc4e0'],
  ['丁香紫', 'Lilac', '#dbbcff'],
  ['雾灰', 'Mist', '#e2e8ef'],
  ['青柠绿', 'Lime', '#cfed91'],
  ['薄荷绿', 'Mint', '#94e7bd'],
  ['湖水青', 'Lagoon', '#84e2e4'],
  ['天蓝', 'Sky', '#99d1ff'],
  ['鸢尾蓝', 'Iris', '#b6beff'],
].map(([zh, en, fill]) => ({
  zh,
  en,
  fill,
  svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" aria-hidden="true">${
    fill
      ? `<circle cx="16" cy="16" r="16" fill="${fill}"/>`
      : '<path d="M16 16V0A16 16 0 0 1 32 16Z" fill="#ffc38b"/><path d="M16 16H32A16 16 0 0 1 16 32Z" fill="#ffada0"/><path d="M16 16V32A16 16 0 0 1 0 16Z" fill="#99d1ff"/><path d="M16 16H0A16 16 0 0 1 16 0Z" fill="#94e7bd"/>'
  }</svg>`,
}))

export const avatars = [...emoji.map(emojiArt), ...chess, ...xiangqi, ...extra.map(emojiArt)].map(
  ([zh, en, bg, art]) => ({ zh, en, bg, art }),
)

// Keep the pieces last in the picker without changing profile IDs or image URLs.
export const avatarOptions = Array.from(avatars.entries())
const pieces = avatarOptions.splice(emoji.length, chess.length + xiangqi.length)
avatarOptions.push(...pieces)

export function portrait(index = 0, color = 0) {
  const item = avatars[index]
  const choice = avatarColors[color]
  if (!item || !choice) return undefined
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 80" aria-hidden="true"><circle cx="40" cy="40" r="40" fill="${choice.fill || item.bg}"/>${item.art}</svg>`
}
