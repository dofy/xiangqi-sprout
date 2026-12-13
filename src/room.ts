import type { Save } from './model.ts'

export type Portrait = Pick<Save, 'name' | 'avatar' | 'avatarColor'>
export type SeatedPlayer = {
  profile?: Portrait & { member: boolean }
  online: boolean
  offlineAt?: number
}
// Version 3 supports position starts and explicitly distinguishes creation from an invite.
export const roomVersion = 3
export type RoomSetup = { fen: string; side: 'w' | 'b' }
export type RoomUpdate = {
  fen?: string
  start: number
  moves: string[]
  winner: string
  side: 'w' | 'b' | null
  control: boolean
  joined: boolean
  players: (SeatedPlayer | null)[]
  spectators: number
  watchId: string
}
