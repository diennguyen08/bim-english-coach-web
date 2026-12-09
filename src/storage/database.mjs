import { storeNames } from '../domain/contracts.mjs'

export const emptyState = () => Object.fromEntries(storeNames.map(name => [name, []]))
export const canonical = value => JSON.stringify(value, (_key, entry) => {
  if (entry && typeof entry === 'object' && !Array.isArray(entry)) {
    return Object.fromEntries(Object.keys(entry).sort().map(key => [key, entry[key]]))
  }
  return entry
})

export function openDatabase(name = 'bim-english-coach') {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(name, 1)
    request.onupgradeneeded = () => {
      for (const store of storeNames) request.result.createObjectStore(store, { keyPath: 'id' })
    }
    request.onerror = () => reject(request.error)
    request.onblocked = () => reject(new Error('Close other tabs of this app to update local storage'))
    request.onsuccess = () => {
      request.result.onversionchange = () => request.result.close()
      resolve(request.result)
    }
  })
}

// Queue writes inside the final request callback while the IDB transaction is active.
export function transact(db, update) {
  return new Promise((resolve, reject) => {
    const txn = db.transaction(storeNames, update ? 'readwrite' : 'readonly')
    const state = emptyState()
    let pending = storeNames.length
    let result
    let failure
    txn.oncomplete = () => resolve(result)
    txn.onabort = () => reject(failure ?? txn.error ?? new Error('Transaction aborted'))
    for (const name of storeNames) {
      const request = txn.objectStore(name).getAll()
      request.onsuccess = () => {
        state[name] = request.result
        if (--pending !== 0) return
        if (!update) { result = state; return }
        try {
          const previous = Object.fromEntries(storeNames.map(key => [
            key, new Map(state[key].map(record => [record.id, canonical(record)])),
          ]))
          result = update(state)
          for (const key of storeNames) {
            const store = txn.objectStore(key)
            const present = new Set(state[key].map(record => record.id))
            for (const id of previous[key].keys()) {
              if (!present.has(id)) store.delete(id)
            }
            for (const record of state[key]) {
              if (previous[key].get(record.id) !== canonical(record)) store.put(record)
            }
          }
        } catch (error) {
          failure = error
          txn.abort()
        }
      }
    }
  })
}
