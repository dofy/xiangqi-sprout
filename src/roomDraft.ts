import { uid } from './model'
import type { RoomSetup } from './room'

// Keep the creator's draft off the invite URL. Only the server's acknowledgement
// becomes a saved game. A reconnect before that acknowledgement can retry.
let pending: { id: string; setup?: RoomSetup } | undefined
export function createRoom(setup?: RoomSetup) {
  pending = { id: uid(), setup }
  location.hash = 'room/' + pending.id
}
export function pendingRoom(id: string) {
  return pending?.id === id ? pending : undefined
}
export function roomCreated(id: string) {
  if (pending?.id === id) pending = undefined
}
