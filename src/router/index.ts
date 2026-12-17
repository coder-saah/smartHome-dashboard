import { createRouter, createWebHistory } from 'vue-router'
import { fallbackRouteName, isModuleEnabled } from '@/config/modules'
import AllocationPreviewView from '@/views/AllocationPreviewView.vue'
import CatalogueListView from '@/views/CatalogueListView.vue'
import CustomerDetailView from '@/views/CustomerDetailView.vue'
import CustomerListView from '@/views/CustomerListView.vue'
import CustomerNewView from '@/views/CustomerNewView.vue'
import CustomerPlaceholderView from '@/views/CustomerPlaceholderView.vue'
import DesignSystemView from '@/views/DesignSystemView.vue'
import GroupsMarkupView from '@/views/GroupsMarkupView.vue'
import HouseInstalledCorrectView from '@/views/HouseInstalledCorrectView.vue'
import HouseInstalledView from '@/views/HouseInstalledView.vue'
import HouseNewView from '@/views/HouseNewView.vue'
import HouseRoomsView from '@/views/HouseRoomsView.vue'
import HouseVisitView from '@/views/HouseVisitView.vue'
import ItemDetailView from '@/views/ItemDetailView.vue'
import ItemEditView from '@/views/ItemEditView.vue'
import ItemNewView from '@/views/ItemNewView.vue'
import JobRecordingView from '@/views/JobRecordingView.vue'
import QuoteBuilderView from '@/views/QuoteBuilderView.vue'
import QuotesListView from '@/views/QuotesListView.vue'
import ShipmentBuilderView from '@/views/ShipmentBuilderView.vue'
import ShipmentsListView from '@/views/ShipmentsListView.vue'

export const router = createRouter({
  history: createWebHistory(),
  routes: [
    {
      path: '/',
      name: 'catalogue',
      meta: { module: 'catalogue' },
      component: CatalogueListView,
    },
    {
      // An item he has just started has no id: `POST /items` gives it a number
      // when he creates it, not the click that opened a blank form. Declared
      // above `:id` so it wins.
      path: '/items/new',
      name: 'item-new',
      meta: { module: 'catalogue' },
      component: ItemNewView,
      // The name he could not find is the name he is about to enter.
      props: (route) => ({
        initialName: typeof route.query.name === 'string' ? route.query.name : '',
      }),
    },
    {
      // One catalogue item. `/items` rather than `/catalogue` because that is
      // the resource the API names, and the list at `/` is a view of it.
      path: '/items/:id(\\d+)',
      name: 'item-detail',
      meta: { module: 'catalogue' },
      component: ItemDetailView,
      props: (route) => ({ itemId: Number(route.params.id) }),
    },
    {
      // The phone's Edit form. Its own address, so the back gesture closes the
      // form rather than leaving the item.
      path: '/items/:id(\\d+)/edit',
      name: 'item-edit',
      meta: { module: 'catalogue' },
      component: ItemEditView,
      props: (route) => ({ itemId: Number(route.params.id) }),
    },
    {
      path: '/shipments',
      name: 'shipments',
      meta: { module: 'shipments' },
      component: ShipmentsListView,
    },
    {
      // A shipment he has just started is not addressed by an id, because it
      // does not have one: `POST /shipments` gives it a number when he saves,
      // not the click that opened a blank form. Declared above `:id` so it wins.
      path: '/shipments/new',
      name: 'shipment-new',
      meta: { module: 'shipments' },
      component: ShipmentBuilderView,
      props: { shipmentId: null },
    },
    {
      // A saved shipment is addressed by the id the backend gave it. `SH-016` is
      // how he says that id out loud, and the screens render it that way.
      path: '/shipments/:id(\\d+)',
      name: 'shipment-builder',
      meta: { module: 'shipments' },
      component: ShipmentBuilderView,
      props: (route) => ({ shipmentId: Number(route.params.id) }),
    },
    {
      path: '/shipments/:id(\\d+)/preview',
      name: 'shipment-preview',
      meta: { module: 'shipments' },
      component: AllocationPreviewView,
      props: (route) => ({ shipmentId: Number(route.params.id) }),
    },
    {
      path: '/customers',
      name: 'customers',
      meta: { module: 'customers' },
      component: CustomerListView,
    },
    {
      // A customer he has just started has no id: `POST /customers` gives her a
      // number when he saves, not the click that opened a blank form. Declared
      // above `:id` so it wins.
      path: '/customers/new',
      name: 'customer-new',
      meta: { module: 'customers' },
      component: CustomerNewView,
      // The name he could not find is the name he is about to enter.
      props: (route) => ({
        initialName: typeof route.query.name === 'string' ? route.query.name : '',
      }),
    },
    {
      // Her customer page — module 5, block F.
      path: '/customers/:id(\\d+)',
      name: 'customer-detail',
      meta: { module: 'customers' },
      component: CustomerDetailView,
      props: (route) => ({ customerId: Number(route.params.id) }),
    },
    {
      // Her house, which is where a phone row lands, and where "Start her house"
      // goes when she has none to name yet. Out of scope here.
      path: '/customers/:id(\\d+)/house',
      name: 'customer-house',
      meta: { module: 'customers' },
      component: CustomerPlaceholderView,
      props: (route) => ({ customerId: Number(route.params.id), destination: 'house' }),
    },
    {
      // A house she is about to have. It has no id yet — `POST
      // /customers/{id}/houses` mints one when the form is saved, not when the
      // button is pressed. Declared above `:houseId` for the same reason
      // `/items/new` is, though the `\d+` there would not match it anyway.
      path: '/customers/:id(\\d+)/houses/new',
      name: 'house-new',
      meta: { module: 'customers' },
      component: HouseNewView,
      props: (route) => ({ customerId: Number(route.params.id) }),
    },
    {
      // One named house of hers, on its Visit notes tab — module 5, block A. A
      // customer may have several, so a row in her house list has to address
      // the one it names rather than "her house", even though that is what the
      // screen is called once he is on it.
      path: '/customers/:id(\\d+)/houses/:houseId(\\d+)',
      name: 'house-detail',
      meta: { module: 'customers' },
      component: HouseVisitView,
      props: (route) => ({
        customerId: Number(route.params.id),
        houseId: Number(route.params.houseId),
      }),
    },
    {
      // The house's second tab — module 5, block B. Where `Walk the rooms →`
      // and `Edit rooms` both land.
      path: '/customers/:id(\\d+)/houses/:houseId(\\d+)/rooms',
      name: 'house-rooms',
      meta: { module: 'customers' },
      component: HouseRoomsView,
      props: (route) => ({
        customerId: Number(route.params.id),
        houseId: Number(route.params.houseId),
      }),
    },
    {
      // The third — module 5, block C.
      path: '/customers/:id(\\d+)/houses/:houseId(\\d+)/installed',
      name: 'house-installed',
      meta: { module: 'customers' },
      component: HouseInstalledView,
      props: (route) => ({
        customerId: Number(route.params.id),
        houseId: Number(route.params.houseId),
      }),
    },
    {
      // C2, correcting one room's counts by hand. Its own address, so the back
      // gesture closes the correction rather than leaving the house — the same
      // reason the phone's item form has one. The laptop has no such screen:
      // correcting there is a mode of C3's table, and the view redirects.
      path: '/customers/:id(\\d+)/houses/:houseId(\\d+)/installed/:roomId(\\d+)/correct',
      name: 'house-installed-correct',
      meta: { module: 'customers' },
      component: HouseInstalledCorrectView,
      props: (route) => ({
        customerId: Number(route.params.id),
        houseId: Number(route.params.houseId),
        roomId: Number(route.params.roomId),
      }),
    },
    {
      // The quote list — modules 3+4, block D.
      path: '/quotes',
      name: 'quotes',
      meta: { module: 'quotes' },
      component: QuotesListView,
    },
    {
      // Starting a quote is **not an address**. It picks a customer and a house
      // first — block G — and until a house is picked there is no record and
      // nothing to point a URL at; G is a sheet over the list on the phone and
      // a dialog over it on the laptop. The path stays as a redirect only
      // because it was one for a while and a bookmark should land somewhere.
      path: '/quotes/new',
      redirect: { name: 'quotes' },
    },
    {
      // One quote. **Every row on the list lands here**, whatever its state —
      // one address per quote, and one screen. The same rooms, lines and money
      // either way; a quote that is no longer a draft simply opens with none of
      // it live. Recording her answer is a sheet over this route, not a second
      // address: it is something he does to the quote while looking at it, and
      // a URL of its own would make the back gesture mean "leave the quote".
      path: '/quotes/:id(\\d+)',
      name: 'quote-detail',
      meta: { module: 'quotes' },
      component: QuoteBuilderView,
      props: (route) => ({ quoteId: Number(route.params.id) }),
    },
    {
      // Block C, the job — the primary action on an accepted quote's page.
      // Addressed by the job's own number rather than the quote's: by this
      // point the job is the record, and the quote is what it came from.
      path: '/jobs/:id(\\d+)',
      name: 'job-detail',
      meta: { module: 'jobs' },
      component: JobRecordingView,
      props: (route) => ({ jobId: Number(route.params.id) }),
    },
    {
      path: '/groups',
      name: 'groups',
      meta: { module: 'groups' },
      component: GroupsMarkupView,
    },
    {
      path: '/design-system',
      name: 'design-system',
      component: DesignSystemView,
    },
  ],
})

// A module switched off by `VITE_HIDDEN_MODULES` has no reachable address: a
// bookmark, a typed URL or a link from a screen that is shown all land on the
// first module that is.
router.beforeEach((to) => {
  if (isModuleEnabled(to.meta.module)) return true
  const fallback = fallbackRouteName()
  return fallback ? { name: fallback, replace: true } : false
})

export default router
