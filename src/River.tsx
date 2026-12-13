// Small-seal 楚河 and 漢界, redrawn from the Shuowen forms on a common 72 × 100 grid.
// The two pairs straddle the central file, halfway between ranks 5 and 6.
const centers = [-400, -262, 262, 400]
const seals = [
  // 楚
  'M18 4V42M5 9Q4 23 18 23T31 9M5 41Q4 28 18 28T31 41' +
    'M54 4V42M41 9Q40 23 54 23T67 9M41 41Q40 28 54 28T67 41' +
    'M16 62V55Q16 49 24 49H48Q56 49 56 55V56Q56 62 48 62Z' +
    'M36 62V88M36 75Q49 75 54 71M16 71V81Q16 88 36 88Q55 88 66 96',
  // 河
  'M14 4C27 28 6 54 20 96M4 17Q12 35 4 46M5 55Q0 67 6 86M27 12Q34 31 25 43M26 52Q22 68 30 79' +
    'M37 18H69M37 29Q45 32 52 29V43Q52 49 45 49T37 43Z' +
    'M62 26V45C62 61 43 58 43 72Q43 86 61 96',
  // 漢
  'M13 6C26 28 5 54 18 96M4 18Q10 34 4 46M5 54Q0 68 6 86M25 13Q32 31 24 43M24 52Q20 68 28 79' +
    'M33 18Q50 13 69 16M42 5V26Q42 32 50 32T58 26V4' +
    'M36 31V41Q36 48 50 48T64 41V31M36 38H64M50 32V56Q50 67 33 79M50 56Q50 67 67 79' +
    'M42 51Q42 57 34 63M58 51Q58 57 66 63M50 71V91M43 80H57M34 92Q50 89 66 92',
  // 界 (畍)
  'M4 43Q4 25 16 25T28 43V54Q28 71 16 71T4 54Z M16 25V71M4 48H28' +
    'M35 23C39 13 45 21 45 5C45 20 60 9 61 21C62 31 51 28 51 40V96' +
    'M39 35Q40 67 33 84M62 34Q62 68 69 84',
]

export function River() {
  return (
    <g
      fill="none"
      stroke="#82562e"
      strokeWidth="5.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      transform="translate(4.5 5) scale(.0062)"
    >
      <title>楚河汉界</title>
      {seals.map((d, i) => (
        <path key={i} d={d} transform={`translate(${centers[i] - 36} -50)`} />
      ))}
    </g>
  )
}
