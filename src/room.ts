import type { Save } from './model.ts'

export type Portrait = Pick<Save, 'name' | 'avatar' | 'avatarColor'>
export type SeatedPlayer = {
  profile?: Portrait & { member: boolean }
  online: boolean
  offlineAt?: number
}
export type RoomUpdate = {
  start: number
  moves: string[]
  winner: string
  side: 'w' | 'b' | null
  control: boolean
  joined: boolean
  players: SeatedPlayer[]
  spectators: number
  watchId: string
}
