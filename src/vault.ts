// A browser-local key protects the stored snapshot, including the upload queue.
// It never enters the sync protocol. An active script on this origin can still use it.
const dbName = 'sprout-local'
const store = 'vault'
const algorithm = 'AES-GCM'
const context = new TextEncoder().encode('sprout-local/v1')

export const createKey = () =>
  crypto.subtle.generateKey({ name: algorithm, length: 256 }, false, ['encrypt', 'decrypt'])
export async function encrypt(key: CryptoKey, text: string) {
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const ciphertext = await crypto.subtle.encrypt(
    { name: algorithm, iv, additionalData: context },
    key,
    new TextEncoder().encode(text),
  )
  return { iv, ciphertext }
}
export async function decrypt(key: CryptoKey, record: Awaited<ReturnType<typeof encrypt>>) {
  const value = await crypto.subtle.decrypt(
    { name: algorithm, iv: record.iv, additionalData: context },
    key,
    record.ciphertext,
  )
  return new TextDecoder().decode(value)
}
export interface Vault {
  read(): Promise<string | undefined>
  write(text: string): Promise<void>
  subscribe(listener: () => void): void
}
function completed(tx: IDBTransaction) {
  return new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve()
    tx.onabort = () => reject(tx.error ?? Error('Local write aborted'))
  })
}
export async function openVault(): Promise<Vault> {
  const db = await new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(dbName, 1)
    request.onupgradeneeded = () => request.result.createObjectStore(store)
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
  db.onversionchange = () => db.close()
  // Read and initialize the non-extractable key in one transaction. Two
  // tabs opening an empty database concurrently must use the same key.
  const candidate = await createKey()
  const tx = db.transaction(store, 'readwrite')
  const keys = tx.objectStore(store)
  const existing = keys.get('key')
  existing.onsuccess = () => {
    if (!existing.result) keys.add(candidate, 'key')
  }
  await completed(tx)
  const key: CryptoKey = existing.result ?? candidate
  const channel = typeof BroadcastChannel === 'undefined' ? undefined : new BroadcastChannel(dbName)
  let last = Promise.resolve()
  return {
    async read() {
      await last
      const tx = db.transaction(store, 'readonly')
      const row = tx.objectStore(store).get('snapshot')
      await completed(tx)
      return row.result ? decrypt(key, row.result) : undefined
    },
    write(text) {
      // Serialize encryption as well as writes so older work cannot overtake newer edits.
      const job = last.then(async () => {
        const sealed = await encrypt(key, text)
        const tx = db.transaction(store, 'readwrite')
        tx.objectStore(store).put(sealed, 'snapshot')
        await completed(tx)
        channel?.postMessage('changed')
      })
      last = job.catch(() => {})
      return job
    },
    subscribe(listener) {
      channel?.addEventListener('message', listener)
    },
  }
}
