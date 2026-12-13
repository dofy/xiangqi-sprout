// Keep redirects local to the initiating tab. Never forward a room link to the identity provider.
const returnKey = 'sprout-return-room'
export function rememberRoom() {
  try {
    const id = /^#(?:room|resume)\/([a-f0-9-]{36})$/.exec(location.hash)?.[1]
    if (id) sessionStorage.setItem(returnKey, id)
    else sessionStorage.removeItem(returnKey)
  } catch {
    // Sign-in still works if session storage is disabled.
  }
}

export function returnToRoom() {
  try {
    const id = sessionStorage.getItem(returnKey)
    sessionStorage.removeItem(returnKey)
    if (location.hash === '#account' && id && /^[a-f0-9-]{36}$/.test(id))
      history.replaceState(null, '', '#resume/' + id)
  } catch {
    // Saved rooms can always be reopened from My games.
  }
}
