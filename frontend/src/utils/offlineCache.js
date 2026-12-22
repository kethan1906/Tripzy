/** Last successful API responses, kept in IndexedDB so saved plans can be read without a connection. */

const DB_NAME = 'tripzy-offline'
const STORE = 'responses'
let database

const open = () => {
  database ||= new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 2)
    request.onupgradeneeded = () => {
      const db = request.result
      ;[...db.objectStoreNames].forEach((name) => db.deleteObjectStore(name))
      db.createObjectStore(STORE)
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
  return database
}

const run = async (mode, action) => {
  const db = await open()
  return new Promise((resolve, reject) => {
    const request = action(db.transaction(STORE, mode).objectStore(STORE))
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

export const clearOfflineCache = () => run('readwrite', (store) => store.clear()).catch(() => {})

/** Run a request; save its data on success, and fall back to the saved copy when the server is unreachable. */
export const withOfflineCopy = async (key, request) => {
  try {
    const response = await request()
    run('readwrite', (store) => store.put({ data: response.data, savedAt: Date.now() }, key)).catch(() => {})
    return response
  } catch (error) {
    if (error.response) throw error
    const saved = await run('readonly', (store) => store.get(key)).catch(() => null)
    if (!saved) throw error
    return { data: saved.data, savedAt: saved.savedAt }
  }
}
