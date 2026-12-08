interface ZonedDateTimeParts {
  year: number
  month: number
  day: number
  hour: number
  minute: number
  second: number
}

/** Reads the date and time parts shown in a specific IANA timezone. */
function getZonedParts(date: Date, timeZone: string): ZonedDateTimeParts {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(date)
  const values = Object.fromEntries(
    parts.map((part) => [part.type, Number(part.value)]),
  )

  return {
    year: values.year,
    month: values.month,
    day: values.day,
    hour: values.hour,
    minute: values.minute,
    second: values.second,
  }
}

/** Formats an instant as the value expected by a local datetime input. */
export function formatDateTimeInput(date: Date, timeZone: string): string {
  const parts = getZonedParts(date, timeZone)
  /** Adds a leading zero to month, day, hour, and minute values. */
  const pad = (value: number) => String(value).padStart(2, '0')
  return `${parts.year}-${pad(parts.month)}-${pad(parts.day)}T${pad(parts.hour)}:${pad(parts.minute)}`
}

/** Converts a local datetime input value into the corresponding absolute instant. */
export function zonedDateTimeToDate(value: string, timeZone: string): Date {
  const [datePart, timePart] = value.split('T')
  if (!datePart || !timePart) {
    throw new Error('Enter a valid date and time.')
  }

  const [year, month, day] = datePart.split('-').map(Number)
  const [hour, minute] = timePart.split(':').map(Number)
  const expected = Date.UTC(year, month - 1, day, hour, minute)
  let timestamp = expected

  for (let attempt = 0; attempt < 4; attempt += 1) {
    const parts = getZonedParts(new Date(timestamp), timeZone)
    const represented = Date.UTC(
      parts.year,
      parts.month - 1,
      parts.day,
      parts.hour,
      parts.minute,
      parts.second,
    )
    const difference = expected - represented
    if (difference === 0) return new Date(timestamp)
    timestamp += difference
  }

  const result = new Date(timestamp)
  if (formatDateTimeInput(result, timeZone) !== value) {
    throw new Error('That local time does not exist in the selected timezone.')
  }
  return result
}

/** Returns the Saturday date that begins the week containing an instant. */
export function getSaturdayWeekStart(date: Date, timeZone: string): string {
  const { year, month, day } = getZonedParts(date, timeZone)
  const localDate = new Date(Date.UTC(year, month - 1, day))
  const daysSinceSaturday = (localDate.getUTCDay() + 1) % 7
  localDate.setUTCDate(localDate.getUTCDate() - daysSinceSaturday)
  return formatDateOnly(localDate)
}

/** Moves a YYYY-MM-DD calendar date by whole days without local DST effects. */
export function addCalendarDays(date: string, days: number): string {
  const [year, month, day] = date.split('-').map(Number)
  const result = new Date(Date.UTC(year, month - 1, day + days))
  return formatDateOnly(result)
}

/** Returns the absolute start and end instants for a Saturday-Friday week. */
export function getSaturdayWeekBounds(
  weekStart: string,
  timeZone: string,
): { start: Date; end: Date } {
  return {
    start: zonedDateTimeToDate(`${weekStart}T00:00`, timeZone),
    end: zonedDateTimeToDate(
      `${addCalendarDays(weekStart, 7)}T00:00`,
      timeZone,
    ),
  }
}

/** Formats the selected Saturday-Friday week for the page heading. */
export function formatSaturdayWeekLabel(
  weekStart: string,
  timeZone: string,
): string {
  const start = zonedDateTimeToDate(`${weekStart}T12:00`, timeZone)
  const friday = zonedDateTimeToDate(
    `${addCalendarDays(weekStart, 6)}T12:00`,
    timeZone,
  )
  const formatter = new Intl.DateTimeFormat('en', {
    month: 'short',
    day: 'numeric',
    timeZone,
  })
  return `${formatter.format(start)} – ${formatter.format(friday)}`
}

/** Formats a UTC date as a stable YYYY-MM-DD calendar date. */
function formatDateOnly(date: Date): string {
  const year = date.getUTCFullYear()
  const month = String(date.getUTCMonth() + 1).padStart(2, '0')
  const day = String(date.getUTCDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

/** Parses API timestamps consistently when SQLite omits their UTC suffix. */
export function parseApiDate(value: string): Date {
  return new Date(/(?:Z|[+-]\d{2}:\d{2})$/i.test(value) ? value : `${value}Z`)
}
