/**
 * Cached Intl formatters. Building an Intl.NumberFormat / DateTimeFormat costs
 * ~50× more than calling .format(), and pages format thousands of cells, so
 * every formatter is created once per (locale, options) and reused.
 * Same arguments as the Intl constructors.
 */
const numberFormats = new Map<string, Intl.NumberFormat>();
const dateTimeFormats = new Map<string, Intl.DateTimeFormat>();

const cacheKey = (locales: unknown, options: unknown) =>
  `${JSON.stringify(locales ?? null)}|${JSON.stringify(options ?? null)}`;

export function numberFormat(
  locales?: Intl.LocalesArgument,
  options?: Intl.NumberFormatOptions,
): Intl.NumberFormat {
  const key = cacheKey(locales, options);
  let fmt = numberFormats.get(key);
  if (!fmt) {
    fmt = new Intl.NumberFormat(locales, options);
    numberFormats.set(key, fmt);
  }
  return fmt;
}

export function dateTimeFormat(
  locales?: Intl.LocalesArgument,
  options?: Intl.DateTimeFormatOptions,
): Intl.DateTimeFormat {
  const key = cacheKey(locales, options);
  let fmt = dateTimeFormats.get(key);
  if (!fmt) {
    fmt = new Intl.DateTimeFormat(locales, options);
    dateTimeFormats.set(key, fmt);
  }
  return fmt;
}
