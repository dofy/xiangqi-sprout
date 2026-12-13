import type { mates } from './mates.ts'
export const xmates: typeof mates = [
  {
    depth: 1,
    fen: 'R8/3k5/9/9/9/9/7R1/9/4K4/9 w - - 0 1',
    s: 'h4d4',
    answers: {},
  },
  {
    depth: 1,
    fen: '9/3k5/9/1N7/8R/9/9/9/4K4/9 w - - 0 1',
    s: 'i6d6',
    answers: {},
  },
  {
    depth: 1,
    fen: '9/9/5k3/3P5/9/9/1R7/9/4K4/9 w - - 0 1',
    s: 'b4f4',
    answers: {},
  },
  {
    depth: 1,
    fen: '9/9/1C1k5/9/9/2R6/9/9/4K4/9 w - - 0 1',
    s: 'c5d5',
    answers: {},
  },
  {
    depth: 1,
    fen: 'P8/9/3k1N3/9/9/5R3/9/9/4K4/9 w - - 0 1',
    s: 'f5d5',
    answers: {},
  },
  {
    depth: 1,
    fen: 'R8/9/5k3/7P1/9/C8/9/9/9/4K4 w - - 0 1',
    s: 'a10f10',
    answers: {},
  },
  {
    depth: 1,
    fen: '9/5k2r/9/1R7/9/9/7N1/9/4K4/9 w - - 0 1',
    s: 'b7f7',
    answers: {},
  },
  {
    depth: 1,
    fen: '7R1/9/3k4n/5C3/9/9/9/9/4K4/9 w - - 0 1',
    s: 'h10d10',
    answers: {},
  },
  {
    depth: 1,
    fen: '6R2/3k5/9/9/C8/9/9/7R1/9/4K4 w - - 0 1',
    s: 'h3d3',
    answers: {},
  },
  {
    depth: 1,
    fen: '9/5k2N/9/R8/2C6/9/9/9/4K4/9 w - - 0 1',
    s: 'a7f7',
    answers: {},
  },
  {
    depth: 1,
    fen: '9/9/3k5/2N6/1RN6/9/9/9/9/4K4 w - - 0 1',
    s: 'b6b8',
    answers: {},
  },
  {
    depth: 1,
    fen: '5k3/C8/9/9/7N1/5C3/9/9/9/4K4 w - - 0 1',
    s: 'h6f7',
    answers: {},
  },
  {
    depth: 2,
    fen: '4k4/9/9/R5R2/9/9/9/9/9/3K5 w - - 0 1',
    s: 'a7e7',
    answers: {
      e10f10: ['g7f7'],
    },
  },
  {
    depth: 2,
    fen: '3RN4/9/4k4/9/9/9/9/9/3K5/9 w - - 0 1',
    s: 'e10g9',
    answers: {
      e8f8: ['d10f10'],
      e8e9: ['d10d9'],
    },
  },
  {
    depth: 2,
    fen: '9/4k1P2/9/9/7R1/9/9/9/5K3/9 w - - 0 1',
    s: 'g9f9',
    answers: {
      e9e8: ['h6h8'],
      e9d9: ['h6d6'],
      e9e10: ['h6h10'],
    },
  },
  {
    depth: 2,
    fen: '9/5k3/9/9/1P7/5N3/2R6/9/3K5/9 w - - 0 1',
    s: 'f5g7',
    answers: {
      f9f8: ['c4f4', 'c4c8'],
      f9e9: ['c4e4'],
      f9f10: ['c4c10'],
    },
  },
  {
    depth: 2,
    fen: '4k4/9/9/4P4/6C2/9/R8/9/3K5/9 w - - 0 1',
    s: 'g6e6',
    answers: {
      e10f10: ['a4f4'],
    },
  },
  {
    depth: 2,
    fen: '5N2r/4k4/9/9/R8/9/9/9/3K5/9 w - - 0 1',
    s: 'f10g8',
    answers: {
      e9e8: ['a6a8'],
      e9f9: ['a6f6'],
      e9e10: ['a6e6', 'a6a10'],
    },
  },
  {
    depth: 2,
    fen: '3k5/9/2n6/7C1/9/5R3/9/9/4K4/9 w - - 0 1',
    s: 'f5d5',
    answers: {
      c8d6: ['d5d6'],
    },
  },
  {
    depth: 2,
    fen: '9/5k3/4C3R/9/1R7/9/9/9/3K5/9 w - - 0 1',
    s: 'b6b9',
    answers: {
      f9f10: ['i8i10'],
    },
  },
  {
    depth: 2,
    fen: '4k4/4C4/8N/9/9/9/9/5R3/9/4K4 w - - 0 1',
    s: 'i8g9',
    answers: {
      e10d10: ['f3d3'],
    },
  },
  {
    depth: 2,
    fen: '3k5/7R1/9/9/3N5/N8/9/9/5K3/9 w - - 0 1',
    s: 'd6c8',
    answers: {
      d10e10: ['h9e9', 'h9h10'],
    },
  },
  {
    depth: 2,
    fen: '9/9/5kC2/8N/8C/9/9/9/9/4K4 w - - 0 1',
    s: 'i7h9',
    answers: {
      f8f9: ['i6i9'],
    },
  },
]
