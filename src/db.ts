export type PricingMode = 'area' | 'fixed'

export type EstimateItem = {
  id: string
  description: string
  pricingMode: PricingMode
  widthInches: number | null
  lengthInches: number | null
  quantity: number
  rate: number
  manualArea: number | null
}

export type EstimateRoom = {
  id: string
  name: string
  items: EstimateItem[]
}

export type Estimate = {
  id: string
  customer: string
  project: string
  date: string
  notes: string
  rooms: EstimateRoom[]
  updatedAt: number
}

const DB_NAME = 'interior-studio-db'
const STORE = 'estimates'

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1)
    request.onupgradeneeded = () => {
      const db = request.result
      if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE, { keyPath: 'id' })
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

export async function getEstimates(): Promise<Estimate[]> {
  const db = await openDb()
  return new Promise((resolve, reject) => {
    const request = db.transaction(STORE, 'readonly').objectStore(STORE).getAll()
    request.onsuccess = () => resolve((request.result as Estimate[]).sort((a, b) => b.updatedAt - a.updatedAt))
    request.onerror = () => reject(request.error)
  })
}

export async function saveEstimate(estimate: Estimate): Promise<void> {
  const db = await openDb()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite')
    tx.objectStore(STORE).put({ ...estimate, updatedAt: Date.now() })
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error)
  })
}

export async function deleteEstimate(id: string): Promise<void> {
  const db = await openDb()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite')
    tx.objectStore(STORE).delete(id)
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error)
  })
}
