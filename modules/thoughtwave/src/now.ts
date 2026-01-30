export function now(): string {
  return new Date().toISOString()
}

const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

function formatTime(date: Date): string {
  const hours = date.getHours().toString().padStart(2, '0')
  const minutes = date.getMinutes().toString().padStart(2, '0')
  return `${hours}:${minutes}`
}

function formatDate(date: Date): string {
  const year = date.getFullYear()
  const month = (date.getMonth() + 1).toString().padStart(2, '0')
  const day = date.getDate().toString().padStart(2, '0')
  return `${year}-${month}-${day}`
}

/**
 * Returns a short timestamp for input prompts (e.g., "Thu. 14:59")
 */
export function inputTimestamp(): string {
  const date = new Date()
  const dayName = dayNames[date.getDay()]
  return `${dayName}. ${formatTime(date)}`
}

/**
 * Returns a full timestamp for session start (e.g., "Thu. 13:02 2026-01-29")
 */
export function startTimestamp(): string {
  const date = new Date()
  const dayName = dayNames[date.getDay()]
  return `${dayName}. ${formatTime(date)} ${formatDate(date)}`
}
