interface UploadDraft { inspectionId: number; source: string; files: File[]; savedAt: string }
const databaseName = 'infrascan-field-drafts'

function openDrafts(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(databaseName, 1)
    request.onupgradeneeded = () => request.result.createObjectStore('drafts')
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

export async function saveUploadDraft(inspectionId: number, source: string, files: File[]) {
  const db = await openDrafts()
  await new Promise<void>((resolve, reject) => {
    const transaction = db.transaction('drafts', 'readwrite')
    transaction.objectStore('drafts').put({ inspectionId, source, files, savedAt: new Date().toISOString() } satisfies UploadDraft, 'failed-upload')
    transaction.oncomplete = () => resolve()
    transaction.onerror = () => reject(transaction.error)
  })
  db.close()
}

export async function loadUploadDraft(): Promise<UploadDraft | undefined> {
  const db = await openDrafts()
  const draft = await new Promise<UploadDraft | undefined>((resolve, reject) => {
    const request = db.transaction('drafts').objectStore('drafts').get('failed-upload')
    request.onsuccess = () => resolve(request.result as UploadDraft | undefined)
    request.onerror = () => reject(request.error)
  })
  db.close()
  return draft
}

export async function clearUploadDraft() {
  const db = await openDrafts()
  await new Promise<void>((resolve, reject) => {
    const transaction = db.transaction('drafts', 'readwrite')
    transaction.objectStore('drafts').delete('failed-upload')
    transaction.oncomplete = () => resolve()
    transaction.onerror = () => reject(transaction.error)
  })
  db.close()
}
