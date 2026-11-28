import type { FieldReading } from '../types/organization'

export interface LocalFileHandle {
  readonly kind: 'file'
  readonly name: string
  getFile(): Promise<File>
}

export interface LocalDirectoryHandle {
  readonly kind: 'directory'
  readonly name: string
  getDirectoryHandle(name: string): Promise<LocalDirectoryHandle>
  values(): AsyncIterableIterator<LocalDirectoryHandle | LocalFileHandle>
  queryPermission(descriptor: { mode: 'read' }): Promise<PermissionState>
  requestPermission(descriptor: { mode: 'read' }): Promise<PermissionState>
}

type DirectoryPickerWindow = Window & {
  showDirectoryPicker?: () => Promise<LocalDirectoryHandle>
}

const DATABASE = 'metering-manager-photo-folder'
const STORE = 'settings'
const ROOT_HANDLE_KEY = 'photos-root'
const areaPhotoIndexes = new WeakMap<LocalDirectoryHandle, Map<string, Promise<Map<string, LocalFileHandle[]>>>>()

export function supportsDirectoryPicker() {
  return window.isSecureContext && typeof (window as DirectoryPickerWindow).showDirectoryPicker === 'function'
}

export function findConsumerPhotoInFiles(files: File[], reading: FieldReading) {
  const year = String(reading.workYear)
  const monthPattern = new RegExp(
    `^0?${reading.workMonth}\\s+(${monthName(reading.workMonth, 'short')}|${monthName(reading.workMonth, 'long')})\\s+${year}$`,
    'i',
  )
  const matches = files.filter((file) => {
    const pathParts = file.webkitRelativePath.split('/')
    if (pathParts.length < 4) return false
    const fileName = pathParts[pathParts.length - 1]
    const areaFolder = pathParts[pathParts.length - 2]
    const monthFolder = pathParts[pathParts.length - 3]
    const fileYear = pathParts[pathParts.length - 4]
    if (fileYear !== year || !monthPattern.test(monthFolder ?? '') || !isAreaFolder(areaFolder ?? '', reading)) {
      return false
    }
    const extensionIndex = fileName?.lastIndexOf('.') ?? -1
    const stem = extensionIndex < 0 ? fileName : fileName?.slice(0, extensionIndex)
    const extension = extensionIndex < 0 ? '' : fileName?.slice(extensionIndex).toLowerCase()
    return isConsumerPhotoName(stem ?? '', reading.consumerNo)
      && ['.jpg', '.jpeg', '.png', '.webp', '.avif'].includes(extension ?? '')
  })
  if (matches.length > 1) {
    throw new Error(`More than one photo matches consumer ${reading.consumerNo} in ${reading.areaCode}.`)
  }
  return matches[0] ?? null
}

export function getExpectedPhotoPath(rootName: string, reading: FieldReading) {
  const month = `${reading.workMonth} ${monthName(reading.workMonth, 'short')} ${reading.workYear}`
  const areaName = reading.areaName?.trim()
  const areaFolders = [...new Set([
    reading.areaCode.trim(),
    areaName && normalizeFolderName(areaName) !== normalizeFolderName(reading.areaCode)
      ? areaName
      : '<area-name>',
  ])]
  const paths = areaFolders.map((areaFolder) =>
    `${rootName}\\${reading.workYear}\\${month}\\${areaFolder}\\${getConsumerPhotoBaseName(reading.consumerNo)}.{jpg,jpeg,png,webp,avif}`,
  )
  return paths.join('\nOR\n')
}

function openDatabase() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(DATABASE, 1)
    request.onupgradeneeded = () => request.result.createObjectStore(STORE)
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error ?? new Error('Could not open local photo-folder settings'))
  })
}

async function storeRootHandle(handle?: LocalDirectoryHandle) {
  const database = await openDatabase()
  try {
    await new Promise<void>((resolve, reject) => {
      const transaction = database.transaction(STORE, 'readwrite')
      const request = handle
        ? transaction.objectStore(STORE).put(handle, ROOT_HANDLE_KEY)
        : transaction.objectStore(STORE).delete(ROOT_HANDLE_KEY)
      transaction.oncomplete = () => resolve()
      transaction.onerror = () => reject(transaction.error ?? new Error('Could not save local photo-folder settings'))
      transaction.onabort = () => reject(transaction.error ?? new Error('Could not save local photo-folder settings'))
      request.onerror = () => reject(request.error ?? new Error('Could not save local photo-folder settings'))
    })
  } finally {
    database.close()
  }
}

export async function choosePhotoRoot() {
  if (!window.isSecureContext) {
    throw new Error('Local folder access requires a secure page. Open the app using localhost or HTTPS.')
  }
  const pickerWindow = window as DirectoryPickerWindow
  if (!pickerWindow.showDirectoryPicker) {
    throw new Error('Local folder access requires a supported browser such as Chrome or Edge.')
  }
  const handle = await pickerWindow.showDirectoryPicker()
  await storeRootHandle(handle)
  return handle
}

export async function loadPhotoRoot(): Promise<LocalDirectoryHandle | null> {
  const database = await openDatabase()
  try {
    const stored = await new Promise<unknown>((resolve, reject) => {
      const request = database.transaction(STORE, 'readonly')
        .objectStore(STORE)
        .get(ROOT_HANDLE_KEY)
      request.onsuccess = () => resolve(request.result)
      request.onerror = () => reject(request.error ?? new Error('Could not load local photo-folder settings'))
    })
    if (stored === undefined) return null
    if (isDirectoryHandle(stored)) return stored
    throw new Error('The saved photo-folder permission is no longer available. Select the root folder again.')
  } finally {
    database.close()
  }
}

export async function ensurePhotoRootPermission(handle: LocalDirectoryHandle) {
  const permission = await handle.queryPermission({ mode: 'read' })
  if (permission === 'granted') return true
  return (await handle.requestPermission({ mode: 'read' })) === 'granted'
}

export async function findConsumerPhoto(root: LocalDirectoryHandle, reading: FieldReading) {
  let yearDirectory: LocalDirectoryHandle
  try {
    yearDirectory = await root.getDirectoryHandle(String(reading.workYear))
  } catch (error) {
    if (isNotFound(error)) return null
    throw error
  }

  const monthDirectory = await findMonthDirectory(yearDirectory, reading.workYear, reading.workMonth)
  if (!monthDirectory) return null
  const areaDirectories = await findAreaDirectories(monthDirectory, reading)
  if (!areaDirectories.length) return null

  const indexes = areaPhotoIndexes.get(root) ?? new Map<string, Promise<Map<string, LocalFileHandle[]>>>()
  areaPhotoIndexes.set(root, indexes)
  const indexKey = `${reading.workYear}/${reading.workMonth}/${reading.areaCode}/${reading.areaName ?? ''}`
  let indexPromise = indexes.get(indexKey)
  if (!indexPromise) {
    indexPromise = Promise.all(areaDirectories.map(indexAreaPhotos)).then((fileIndexes) => {
      const combinedIndex = new Map<string, LocalFileHandle[]>()
      for (const fileIndex of fileIndexes) {
        for (const [consumer, fileHandles] of fileIndex) {
          combinedIndex.set(consumer, [...(combinedIndex.get(consumer) ?? []), ...fileHandles])
        }
      }
      return combinedIndex
    })
    indexes.set(indexKey, indexPromise)
  }
  const filesByConsumer = await indexPromise
  const preferredPhotoName = getConsumerPhotoBaseName(reading.consumerNo).toLocaleLowerCase()
  const matchingFiles = filesByConsumer.get(preferredPhotoName)
    ?? filesByConsumer.get(reading.consumerNo.toLocaleLowerCase())
    ?? []
  if (matchingFiles.length > 1) {
    throw new Error(`More than one photo matches consumer ${reading.consumerNo} in ${reading.areaCode}.`)
  }
  return matchingFiles.length === 1 ? matchingFiles[0].getFile() : null
}

function isAreaFolder(folderName: string, reading: FieldReading) {
  const candidate = normalizeFolderName(folderName)
  return candidate === normalizeFolderName(reading.areaCode)
    || !!reading.areaName && candidate === normalizeFolderName(reading.areaName)
}

async function findAreaDirectories(monthDirectory: LocalDirectoryHandle, reading: FieldReading) {
  const areaNames = new Set(
    [reading.areaCode, reading.areaName]
      .filter((name): name is string => !!name)
      .map(normalizeFolderName),
  )
  const matches: LocalDirectoryHandle[] = []
  for await (const entry of monthDirectory.values()) {
    if (entry.kind === 'directory' && areaNames.has(normalizeFolderName(entry.name))) {
      matches.push(entry)
    }
  }
  return matches
}

function normalizeFolderName(value: string) {
  return value.normalize('NFKC').toLocaleLowerCase().replace(/[^a-z0-9]/g, '')
}

async function indexAreaPhotos(areaDirectory: LocalDirectoryHandle) {
  const filesByConsumer = new Map<string, LocalFileHandle[]>()
  const supportedExtensions = new Set(['.jpg', '.jpeg', '.png', '.webp', '.avif'])
  for await (const entry of areaDirectory.values()) {
    if (entry.kind !== 'file') continue
    const extensionIndex = entry.name.lastIndexOf('.')
    const extension = extensionIndex < 0 ? '' : entry.name.slice(extensionIndex).toLowerCase()
    if (!supportedExtensions.has(extension)) continue
    const stem = extensionIndex < 0 ? entry.name : entry.name.slice(0, extensionIndex)
    const consumerKey = stem.toLocaleLowerCase()
    const matchingFiles = filesByConsumer.get(consumerKey) ?? []
    matchingFiles.push(entry)
    filesByConsumer.set(consumerKey, matchingFiles)
  }
  return filesByConsumer
}

async function findMonthDirectory(parent: LocalDirectoryHandle, year: number, month: number) {
  const monthPattern = new RegExp(
    `^0?${month}\\s+(${monthName(month, 'short')}|${monthName(month, 'long')})\\s+${year}$`,
    'i',
  )
  for await (const entry of parent.values()) {
    if (entry.kind === 'directory' && monthPattern.test(entry.name.trim())) {
      return entry
    }
  }
  return null
}

function monthName(month: number, format: 'short' | 'long') {
  return new Intl.DateTimeFormat('en', { month: format }).format(new Date(2026, month - 1))
}

function isNotFound(error: unknown) {
  return error instanceof DOMException && error.name === 'NotFoundError'
}

function isConsumerPhotoName(fileStem: string, consumerNo: string) {
  const normalizedStem = fileStem.toLocaleLowerCase()
  const normalizedConsumer = consumerNo.toLocaleLowerCase()
  if (normalizedStem === getConsumerPhotoBaseName(normalizedConsumer).toLocaleLowerCase()) return true
  if (!normalizedStem.startsWith(normalizedConsumer)) return false
  const suffix = normalizedStem.slice(normalizedConsumer.length)
  return suffix === '' || !/^\d/.test(suffix)
}

function getConsumerPhotoBaseName(consumerNo: string) {
  const numericPrefix = consumerNo.trim().match(/^\d+/)?.[0]
  return numericPrefix || consumerNo.trim()
}

function isDirectoryHandle(value: unknown): value is LocalDirectoryHandle {
  return typeof value === 'object'
    && value !== null
    && 'kind' in value
    && value.kind === 'directory'
    && 'getDirectoryHandle' in value
    && typeof value.getDirectoryHandle === 'function'
    && 'values' in value
    && typeof value.values === 'function'
    && 'queryPermission' in value
    && typeof value.queryPermission === 'function'
    && 'requestPermission' in value
    && typeof value.requestPermission === 'function'
}
