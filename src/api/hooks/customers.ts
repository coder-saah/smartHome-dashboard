import { computed, toValue, type MaybeRefOrGetter } from 'vue'
import { useQuery } from '@tanstack/vue-query'
import {
  fetchContactLogs,
  fetchCustomer,
  fetchCustomers,
  fetchDormancySettings,
  fetchHouses,
  fetchPoorInternetHouses,
  fetchSources,
} from '@/api/customers'
import { FILTER_QUERY, type CustomerFilterKey } from '@/types/customers'

export const customerKeys = {
  all: ['customers'] as const,
  list: (filter: CustomerFilterKey) => [...customerKeys.all, 'list', filter] as const,
  lists: () => [...customerKeys.all, 'list'] as const,
  detail: (id: number) => [...customerKeys.all, 'detail', id] as const,
  contactLogs: (id: number) => [...customerKeys.all, 'contact-logs', id] as const,
  houses: (id: number) => [...customerKeys.all, 'houses', id] as const,
  sources: () => [...customerKeys.all, 'sources'] as const,
  poorInternet: () => ['houses', 'poor-internet'] as const,
}

export const settingsKeys = {
  dormancy: () => ['settings', 'dormancy'] as const,
}

/** One filter's list, as the server orders it. */
export function useCustomers(filter: MaybeRefOrGetter<CustomerFilterKey> = 'everyone') {
  const key = computed(() => toValue(filter))
  return useQuery({
    queryKey: computed(() => customerKeys.list(key.value)),
    queryFn: ({ signal }) => fetchCustomers(FILTER_QUERY[key.value], signal),
  })
}

/** One customer. Idle until there is an id: ids are never 0. */
export function useCustomer(id: MaybeRefOrGetter<number>) {
  const customerId = computed(() => toValue(id))

  return useQuery({
    queryKey: computed(() => customerKeys.detail(customerId.value)),
    queryFn: ({ signal }) => fetchCustomer(customerId.value, signal),
    enabled: computed(() => customerId.value > 0),
  })
}

export function useContactLogs(id: MaybeRefOrGetter<number>) {
  const customerId = computed(() => toValue(id))

  return useQuery({
    queryKey: computed(() => customerKeys.contactLogs(customerId.value)),
    queryFn: ({ signal }) => fetchContactLogs(customerId.value, signal),
  })
}

export function useCustomerHouses(id: MaybeRefOrGetter<number>) {
  const customerId = computed(() => toValue(id))

  return useQuery({
    queryKey: computed(() => customerKeys.houses(customerId.value)),
    queryFn: ({ signal }) => fetchHouses(customerId.value, signal),
  })
}

export function useDormancySettings() {
  return useQuery({
    queryKey: settingsKeys.dormancy(),
    queryFn: ({ signal }) => fetchDormancySettings(signal),
  })
}

/** How people heard about the business, most-used first. */
export function useSources() {
  return useQuery({
    queryKey: customerKeys.sources(),
    queryFn: ({ signal }) => fetchSources(signal),
  })
}

/** Every house marked weak or no internet. */
export function usePoorInternetHouses() {
  return useQuery({
    queryKey: customerKeys.poorInternet(),
    queryFn: ({ signal }) => fetchPoorInternetHouses(signal),
  })
}
