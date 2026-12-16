import type { RouteLocationRaw } from 'vue-router'
import { isModuleEnabled, type ModuleKey } from '@/config/modules'

export interface AppTab {
  label: string
  /** The module this tab is the door to. Hidden with it by `VITE_HIDDEN_MODULES`. */
  module: ModuleKey
  to?: RouteLocationRaw
  /**
   * A path prefix this tab owns, for a section whose **list** is not built but
   * whose detail screens are. Jobs is the one: block C records a job, block E
   * lists them and does not exist yet, so the tab has nowhere to send him and
   * still has to light up while he is on `/jobs/0098`.
   *
   * A tab with a `to` needs none of this — it owns whatever its own path
   * prefixes.
   */
  owns?: string
}

const ALL_TABS: AppTab[] = [
  { label: 'Catalogue', module: 'catalogue', to: { name: 'catalogue' } },
  { label: 'Quotes', module: 'quotes', to: { name: 'quotes' } },
  // No list to send him to — block E — so the label is inert and simply says
  // which section he is in when a quote's acceptance has led him here.
  { label: 'Jobs', module: 'jobs', owns: '/jobs' },
  { label: 'Customers', module: 'customers', to: { name: 'customers' } },
  { label: 'Shipments', module: 'shipments', to: { name: 'shipments' } },
  { label: 'Groups & markup', module: 'groups', to: { name: 'groups' } },
]

/** The tabs this build shows: a module that is not ready has no door. */
export const APP_TABS: AppTab[] = ALL_TABS.filter((tab) => isModuleEnabled(tab.module))
