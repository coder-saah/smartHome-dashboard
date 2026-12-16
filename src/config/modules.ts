/**
 * Which sections of the app this build shows.
 *
 * A module that is not ready is listed in `VITE_HIDDEN_MODULES`, comma-separated:
 *
 *   VITE_HIDDEN_MODULES=quotes,jobs
 *
 * Unset or empty shows everything, so a dev checkout needs nothing. A hidden
 * module loses its tab, and every address under it redirects to the first
 * module still shown — a bookmark or a link from another screen cannot reach it.
 *
 * The value is read at build time (every `VITE_*` is), so a deployed bundle has
 * to be rebuilt to change it.
 */

export const MODULES = ['catalogue', 'quotes', 'jobs', 'customers', 'shipments', 'groups'] as const

export type ModuleKey = (typeof MODULES)[number]

declare module 'vue-router' {
  interface RouteMeta {
    /** The module a route belongs to. A route with none is never hidden. */
    module?: ModuleKey
  }
}

const isModuleKey = (value: string): value is ModuleKey =>
  (MODULES as readonly string[]).includes(value)

function parseHidden(raw: string | undefined): ReadonlySet<ModuleKey> {
  const hidden = new Set<ModuleKey>()
  for (const entry of (raw ?? '').split(',')) {
    const key = entry.trim().toLowerCase()
    if (!key) continue
    if (isModuleKey(key)) hidden.add(key)
    else console.warn(`VITE_HIDDEN_MODULES: unknown module "${key}" — expected one of ${MODULES.join(', ')}`)
  }
  return hidden
}

const hidden = parseHidden(import.meta.env.VITE_HIDDEN_MODULES as string | undefined)

export const isModuleEnabled = (module: ModuleKey | undefined): boolean =>
  module === undefined || !hidden.has(module)

/**
 * Where a module's tab lands. Jobs has no list yet, so it has no home and is
 * never a redirect target.
 */
const MODULE_HOME: Partial<Record<ModuleKey, string>> = {
  catalogue: 'catalogue',
  quotes: 'quotes',
  customers: 'customers',
  shipments: 'shipments',
  groups: 'groups',
}

/** The route a hidden module's address sends him to: the first module still shown. */
export function fallbackRouteName(): string | undefined {
  const module = MODULES.find((m) => isModuleEnabled(m) && MODULE_HOME[m])
  return module && MODULE_HOME[module]
}
