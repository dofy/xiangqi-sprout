import { xiang } from './variant.ts'
import type { PieceSymbol } from 'chess.js'
const paths = {
  p: 'M27 51Q28 44 32 39A14 14 0 1 1 48 39Q52 44 53 51L59 59H21Z',
  r: 'M23 57L28 35L21 29V12H30V21H36V12H44V21H50V12H59V29L52 35L57 57Z',
  b: 'M23 57L32 46Q11 33 37 16A5 5 0 1 1 43 16Q69 33 48 46L57 57Z',
  n: 'M23 58Q25 48 38 37L25 42Q19 45 15 39L13 32L29 14L29 6L40 11L50 9L49 15Q66 23 60 58Z',
  q: 'M24 56L14 24L30 36L40 15L50 36L66 24L56 56Z',
  k: 'M24 57L15 38Q9 19 33 27L40 32L47 27Q71 19 65 38L56 57Z',
}
export function Shape({
  kind,
  fill = '#fffdf4',
  ink = '#244149',
  cute = true,
  accent = '#ffb94c',
}: {
  kind: PieceSymbol
  fill?: string
  ink?: string
  cute?: boolean
  accent?: string
}) {
  const y = kind === 'p' ? 29 : kind === 'b' ? 34 : kind === 'n' ? 25 : 42
  return (
    <g stroke={ink} strokeWidth="4" strokeLinejoin="round" strokeLinecap="round" fill={fill}>
      {kind === 'k' && <path d="M40 8V29M32 15H48" strokeWidth="6" />}
      <path d={paths[kind]} />
      {kind === 'q' &&
        [
          [14, 23],
          [40, 15],
          [66, 23],
        ].map(([x, y]) => <circle key={x} cx={x} cy={y} r="5" fill={cute ? accent : fill} />)}
      {kind === 'n' && (
        <path d="M47 16Q57 21 55 47L60 42Q65 19 48 15" fill={cute ? accent : fill} strokeWidth="3" />
      )}
      {kind === 'r' && <path d="M27 32H52" strokeWidth="3" />}
      {kind === 'b' && <path d={cute ? 'M46 20l-5 6' : 'M49 22L38 35'} strokeWidth="4" />}
      {kind === 'n' ? (
        <>
          <circle cx="32" cy="25" r="3" fill={ink} stroke="none" />
          <path d="M19 34h1" strokeWidth="3" />
        </>
      ) : cute ? (
        <g strokeWidth="3">
          <path d={'M34 ' + (y - 2) + 'v3m12-3v3'} />
          <path d={'M38 ' + (y + 2) + 'q2 3 4 0'} fill="none" strokeWidth="2" />
        </g>
      ) : kind === 'k' ? (
        <path d="M26 45Q40 40 54 45M40 33V43" />
      ) : null}
      <path d="M24 55H56Q62 55 62 61L65 66Q66 70 62 70H18Q14 70 15 66L18 61Q18 55 24 55Z" />
      <path d="M22 63H57" stroke={cute ? accent : ink} strokeWidth="3" />
    </g>
  )
}
export function Piece({ kind, black, skin = 0 }: { kind: PieceSymbol; black: boolean; skin?: number }) {
  const dark = skin === 2 ? '#784326' : skin === 1 ? '#1e2637' : '#254353'
  const light = skin === 2 ? '#ffe4af' : '#fffdf5'
  return (
    <svg aria-hidden="true" viewBox="0 0 80 80" className="piece">
      <Shape
        kind={kind}
        fill={black ? dark : light}
        ink={black ? light : dark}
        cute={!skin}
        accent={black ? '#7bdabc' : '#f4ac46'}
      />
    </svg>
  )
}
function Spark({ x, y, s = 1, c = '#ffd65d' }: { x: number; y: number; s?: number; c?: string }) {
  return (
    <path
      transform={'translate(' + x + ' ' + y + ') scale(' + s + ')'}
      d="M0 -11Q1 -2 9 0Q1 2 0 11Q-2 2 -9 0Q-1 -2 0 -11"
      fill={c}
      stroke={c}
      strokeWidth="2.5"
      strokeLinejoin="round"
    />
  )
}
function Tree({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <g transform={'translate(' + x + ' ' + y + ') scale(' + s + ')'}>
      <path d="M-4 0V-39H4V0" fill="#579370" />
      <path d="M-23 -23Q-30 -41 -10 -79Q0 -99 10 -79Q31 -40 23 -23Q0 -8 -23 -23" fill="#5db589" />
      <path d="M3 -85Q27 -46 23 -23Q12 -15 0 -16Q14 -36 3 -85" fill="#409c80" />
      <path d="M-12 -49l3 -9" stroke="#abe4a2" strokeWidth="5" strokeLinecap="round" />
    </g>
  )
}
export function HeroArt() {
  return (
    <svg className="land" aria-hidden="true" viewBox="0 0 800 270" preserveAspectRatio="xMaxYMax meet">
      <defs>
        <pattern id="tiles" width="80" height="80" patternUnits="userSpaceOnUse">
          <rect width="80" height="80" fill="#fff5ce" />
          {xiang ? (
            <path d="M1 1H80V80H1ZM40 1V80M1 40H80" fill="none" stroke="#c08a46" strokeWidth="3" />
          ) : (
            <path fill="#64bba2" d="M0 0H40V40H0ZM40 40H80V80H40Z" />
          )}
        </pattern>
        <linearGradient id="hill" x2="0" y2="1">
          <stop stopColor="#cdea91" />
          <stop offset="1" stopColor="#8bd8a2" />
        </linearGradient>
      </defs>
      <g fill="#fff" opacity=".88">
        <path d="M84 88q-10 -13 15 -15a23 23 0 0 1 44 -7q17 -7 24 8q20 -4 20 14Z" />
        <path d="M612 47q0 -15 22 -12q14 -36 41 -8q19 -3 21 9q16 0 20 11Z" />
        <path d="M332 39q1 -11 16 -9q8 -22 27 -4q16 -1 20 13Z" />
        <path d="M749 82q-1 -21 25 -18q10 -30 43 -26v44Z" />
      </g>
      <circle cx="572" cy="76" r="37" fill="#ffdf78" />
      <path fill="#b1e6da" d="M2 260Q180 105 234 128T386 116T563 129Q754 24 830 117V270Z" />
      <path d="M30 263Q257 83 393 169T607 155T820 131V275H0" fill="#98d99f" />
      <g transform="translate(639 62)" strokeLinejoin="round">
        <path fill="#c6e2d4" d="M-16 52h99v63h-99Z" />
        <path fill="#fffcdf" d="M9 16h9v8h8v-8h9v8h8v-8h9v21l-6 6v47H15V43l-6-6Z" />
        <path d="M32 16v-39" stroke="#598b88" strokeWidth="3" />
        <path d="M33-22Q53-31 66-18Q50-20 33-5" fill="#fc8b52" />
        <path d="M26 60v-9a5 5 0 0 1 10 0v9Z" fill="#659d9d" />
        <path stroke="#8fc4bd" d="M14 39h32" strokeWidth="4" />
        {[-22, 52].map((x) => (
          <g key={x} transform={'translate(' + x + ' 47)'}>
            <path d="M0 0h8v7h6v-7h8v7h6v-7h8v17l-5 4v43H5V21l-5-4Z" fill="#fcf4d6" />
            <path d="M14 39v-9a4 4 0 0 1 8 0v9Z" fill="#87b6af" />
          </g>
        ))}
      </g>
      <path d="M0 276Q278 155 409 191Q666 112 810 177L820 277" fill="url(#hill)" />
      <path d="M620 157Q502 182 659 209T702 278H797Q810 218 685 204T620 157" fill="#fff0bd" />
      <Tree x={741} y={179} s={0.86} />
      <Tree x={774} y={200} s={1.25} />
      <Tree x={268} y={202} s={0.68} />
      <Tree x={301} y={190} s={0.95} />
      <Tree x={593} y={170} s={0.51} />
      <path fill="#6ec599" d="M0 270Q230 208 399 224Q682 270 810 195V275Z" />
      <g fill="#369579">
        <path d="M686 272q-20 -33 16 -29q-7 -39 36 -22q12 -56 57 -30q11 -30 34 -21v102" />
        <path d="M120 272q12 -28 34 -19q9 -41 39 -13q32 -39 55 32" />
      </g>
      <g transform="matrix(1 .13 -.80 .35 400 146)" strokeLinejoin="round">
        <rect
          x="0"
          y="20"
          rx="22"
          width="308"
          height="230"
          fill="#256b69"
          stroke="#244655"
          strokeWidth="8"
        />
        <rect
          x="0"
          y="0"
          rx="16"
          width="308"
          height="230"
          fill="url(#tiles)"
          stroke="#244655"
          strokeWidth="7"
        />
      </g>
      <ellipse cx="467" cy="218" rx="141" ry="16" fill="#1a544f" opacity=".16" />
      {xiang ? (
        <>
          <Token x={348} y={180} t="車" />
          <Token x={606} y={171} t="炮" red />
        </>
      ) : (
        <>
          <g transform="translate(294 134) scale(1.12) rotate(-9 40 70)">
            <Shape kind="p" fill="#314d64" ink="#17374a" accent="#7094af" />
            <g stroke="#fff" strokeWidth="3" strokeLinecap="round">
              <path d="M34 27v3m12-3v3m-8 1q2 4 4 0" fill="none" />
            </g>
          </g>
          <g transform="translate(543 114) scale(1.47) rotate(8 40 70)">
            <Shape kind="r" fill="#fffef1" ink="#274655" accent="#a3cacf" />
          </g>
        </>
      )}
      <g
        transform="translate(374 12) rotate(-5 100 120)"
        stroke="#1f4150"
        strokeWidth="5.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M55 179Q66 154 74 122L144 113Q155 152 166 180Z" fill="#fffcf0" />
        <path d="M125 139Q128 154 145 174H166L144 113Z" fill="#c9e8e8" stroke="none" />
        <path
          fill="#3db590"
          d="M66 49Q96 12 139 36Q169 44 166 62Q197 78 177 95Q202 123 173 129Q174 158 139 151Z"
        />
        <path d="M137 131Q172 123 183 140L169 151L179 171Q151 178 133 150" fill="#ff9c40" />
        <path
          fill="#fffdf3"
          d="M59 54Q50 21 61 21Q78 21 92 38L111 37Q130 11 138 24Q145 37 137 54Q163 83 143 136Q111 156 70 133L73 110Q55 137 24 119Q-1 100 29 79Z"
        />
        <path d="M124 57Q142 95 114 133L143 131Q159 92 139 59Z" fill="#c6e8e3" stroke="none" />
        <path d="M86 41Q58 32 49 57Q72 67 94 50Q119 80 138 58Q141 34 107 30Z" fill="#56cf9d" />
        <path
          d="M92 36Q87 9 62 8Q67 33 92 36Q99 10 123 12Q119 35 92 36"
          fill="#9bdf68"
          strokeWidth="4.5"
        />
        <path d="M76 132Q110 145 145 125Q153 129 151 143Q111 166 69 146Q64 134 76 132" fill="#ffbb40" />
        <path d="M72 134Q51 128 45 152Q58 157 67 148Q60 169 78 174L84 148Z" fill="#ff9e37" />
        <ellipse cx="79" cy="81" rx="6.8" ry="9" fill="#203c4a" stroke="none" />
        <circle cx="81" cy="78" r="2.3" fill="white" stroke="none" />
        <path d="M28 96l1-3M49 105Q56 111 63 102" fill="none" strokeWidth="4" />
        <ellipse cx="96" cy="97" rx="10" ry="5.5" fill="#ffb59e" stroke="none" />
        <path
          d="M51 179Q56 173 69 173H157Q172 172 174 184L180 194Q183 205 172 205H45Q35 205 38 195Z"
          fill="#fffbea"
        />
        <path d="M47 195H172" stroke="#aad6cf" strokeWidth="7" />
      </g>
      {[
        [325, 94, 1],
        [557, 43, 0.7],
        [630, 102, 0.8],
        [383, 62, 0.6],
        [273, 124, 0.7],
        [710, 234, 0.55],
        [228, 243, 0.6],
        [760, 225, 0.7],
      ].map(([x, y, s], i) => (
        <Spark key={x} x={x} y={y} s={s} c={i % 3 === 1 ? '#fff' : '#ffca40'} />
      ))}
      {[
        [278, 228],
        [745, 253],
        [682, 257],
        [204, 251],
        [628, 240],
        [789, 209],
        [317, 243],
      ].map(([x, y]) => (
        <g key={x} transform={'translate(' + x + ' ' + y + ')'} fill="white">
          <circle r="6" />
          <circle r="3" fill="#ffb94a" />
        </g>
      ))}
    </svg>
  )
}
function Token({
  x,
  y,
  t,
  red = false,
  tilt = red ? 9 : -9,
}: {
  x: number
  y: number
  t: string
  red?: boolean
  tilt?: number
}) {
  const c = red ? '#b94832' : '#26464c'
  return (
    <g transform={'translate(' + x + ' ' + y + ') rotate(' + tilt + ')'}>
      <circle cy="6" r="36" fill="#d59850" stroke="#674631" strokeWidth="4" />
      <circle r="36" fill="#ffe4ab" stroke="#674631" strokeWidth="4" />
      <circle r="29" fill="none" stroke={c} strokeWidth="2" />
      <text fill={c} textAnchor="middle" fontFamily="serif" fontWeight="bold" fontSize="43" y="15">
        {t}
      </text>
    </g>
  )
}
export function ProfileArt() {
  return (
    <svg className="profile-art" viewBox="0 0 152 96" aria-hidden="true">
      <defs>
        <pattern id="profile-tiles" width="40" height="40" patternUnits="userSpaceOnUse">
          <rect width="40" height="40" fill="#fff5ce" />
          {xiang ? (
            <path d="M1 1H40V40H1ZM20 1V40M1 20H40" fill="none" stroke="#c08a46" strokeWidth="2" />
          ) : (
            <path fill="#64bba2" d="M0 0H20V20H0ZM20 20H40V40H20Z" />
          )}
        </pattern>
      </defs>
      <path d="M0 96Q25 85 42 61T105 46T166 19V100Z" fill={xiang ? '#ffdf78' : '#98d99f'} opacity=".2" />
      <path d="M12 101Q46 79 78 79T163 38V102Z" fill={xiang ? '#ffb94c' : '#64bba2'} opacity=".26" />
      <rect
        transform="matrix(1 .15 -1 .44 92 48)"
        rx="6"
        width="122"
        height="80"
        fill="url(#profile-tiles)"
        stroke={xiang ? '#c08a46' : '#369579'}
        strokeWidth="3"
        opacity=".63"
      />
      <ellipse cx="91" cy="75" rx="42" ry="6" fill="#1a544f" opacity=".12" />
      {xiang ? (
        <>
          <g transform="translate(108 44) scale(.59)">
            <Token x={0} y={0} t="将" tilt={11} />
          </g>
          <g transform="translate(73 51) scale(.74)">
            <Token x={0} y={0} t="帅" red tilt={-9} />
          </g>
        </>
      ) : (
        <>
          <g transform="translate(85 22) scale(.66) rotate(10 40 70)">
            <Shape kind="r" ink="#17374a" fill="#314d64" accent="#7bdabc" />
            <path
              d="M34 40v3m12-3v3m-8 1q2 4 4 0"
              stroke="white"
              strokeWidth="3"
              strokeLinecap="round"
              fill="none"
            />
          </g>
          <g transform="translate(33 12) scale(.93) rotate(-6 40 70)">
            <Shape kind="n" />
          </g>
        </>
      )}
      <Spark x={37} y={34} s={0.65} c="#ffb94c" />
      <Spark x={96} y={17} s={0.55} c="#ffb94c" />
      <Spark x={133} y={24} s={0.55} c="#fff" />
      <Spark x={36} y={65} s={0.45} c="#fff" />
    </svg>
  )
}

export const colors = [
  '#249f73',
  '#498ad7',
  '#db8e31',
  '#9864ce',
  '#e47155',
  '#348fa2',
  '#637ada',
  '#c48c40',
  '#359267',
]
export function Sticker({ i }: { i: number }) {
  const a = colors[i],
    kind = (['p', 'n', 'r', 'b', 'n', 'q', 'k', 'p', 'r'] as const)[i]
  return (
    <svg className="sticker" aria-hidden="true" viewBox="0 0 132 108">
      <path
        d="M10 79Q-4 53 28 30Q45 9 71 13Q107 2 120 42Q137 93 91 95Q33 111 10 79"
        fill={a}
        opacity=".12"
      />
      <ellipse cx="66" cy="92" rx="43" ry="6" fill={a} opacity=".2" />
      <Spark x={18} y={38} s={0.62} c={a} />
      <Spark x={113} y={64} s={0.5} c={a} />
      {i === 0 && (
        <g transform="translate(7 51) rotate(-14)" stroke="#274852" strokeWidth="3">
          <rect width="51" height="45" fill="#fffcdf" rx="5" />
          <path d="M0 14h51m-51 16h51M17 0v45M34 0v45" />
          <path
            d="M2 2h13v10H2ZM19 16h13v12H19ZM36 2h13v10H36ZM2 32h13v11H2ZM36 32h13v11H36"
            fill={a}
            stroke="none"
          />
        </g>
      )}
      {i === 1 && (
        <path
          d="M18 75V52H37M94 21H117V39"
          stroke={a}
          strokeWidth="5"
          strokeLinecap="round"
          strokeDasharray="6 8"
          fill="none"
        />
      )}
      {(i === 2 || i === 6) && (
        <g transform="translate(17 35) rotate(-12)">
          <rect width="42" height="54" rx="5" fill="#fff6c6" stroke="#254854" strokeWidth="3.5" />
          <path d="M9 13h24M9 24h16M9 34h21" stroke={a} strokeWidth="4" strokeLinecap="round" />
        </g>
      )}
      {(i === 3 || i === 7 || i === 8) && (
        <g transform="translate(1 31) scale(.88) rotate(-10 40 70)">
          <Shape kind={i === 3 ? 'p' : i === 7 ? 'k' : 'n'} ink="#233f50" fill={a} accent="#ffe598" />
        </g>
      )}
      {xiang ? (
        <Token x={69} y={56} t={'兵马象炮車帅将卒仕'[i]} red={i % 3 !== 2} />
      ) : (
        <g
          transform={
            'translate(' +
            ([1, 4, 5].includes(i) ? 20 : 40) +
            ' 7) scale(1.2) rotate(' +
            (i % 2 === 0 ? 6 : -6) +
            ' 40 67)'
          }
        >
          <Shape kind={kind} fill={i === 5 ? '#ffda67' : '#fffdf2'} accent={a} />
        </g>
      )}
      {i === 0 && (
        <path
          d="M88 23Q72 24 70 10Q82 8 88 23Q90 8 104 9Q105 20 88 23"
          fill="#8cd96f"
          stroke="#224942"
          strokeWidth="3"
        />
      )}
      {i === 4 && (
        <path
          d="M100 12L83 44H97L93 62L118 32H105L116 12Z"
          stroke="#824730"
          strokeWidth="3"
          strokeLinejoin="round"
          fill="#ffcf45"
        />
      )}
      {i === 1 && (
        <g transform="translate(86 58) scale(.55)">
          <Shape kind="p" fill="#9fcaff" />
        </g>
      )}
      <Spark x={i === 0 ? 50 : 24} y={i === 0 ? 18 : 66} s={0.51} />
    </svg>
  )
}
