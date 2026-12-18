import type { ApiItem, ApiShipmentPreview } from '@/types/api'

type Cell = string | number

export type SheetItem = Pick<ApiItem, 'name' | 'group' | 'selling_price_override_pesewas'>

export interface ShipmentSheetEntry {
  ref: string
  preview: Pick<ApiShipmentPreview, 'cost_lines' | 'lines'>
}

// Remainder goes to the largest weight, as the API's allocation does.
function splitByWeight(total: number, weights: number[]): number[] {
  const weightSum = weights.reduce((sum, weight) => sum + weight, 0)
  if (weights.length === 0) return []
  if (weightSum === 0) return weights.map(() => 0)

  const parts = weights.map((weight) => Math.floor((total * weight) / weightSum))
  const largest = weights.reduce((best, weight, index) => (weight > weights[best] ? index : best), 0)
  parts[largest] += total - parts.reduce((sum, part) => sum + part, 0)
  return parts
}

function cedis(pesewas: number): string {
  const whole = Math.floor(Math.abs(pesewas) / 100)
  const fraction = String(Math.abs(pesewas) % 100).padStart(2, '0')
  return `${pesewas < 0 ? '-' : ''}${whole}.${fraction}`
}

const money = (pesewas: number | null) => (pesewas === null ? '' : cedis(pesewas))

const costKey = (label: string) => label.trim().toLowerCase()

export function shipmentCostSheet(
  entries: ShipmentSheetEntry[],
  itemOf: (itemId: number) => SheetItem | undefined,
): Cell[][] {
  const several = entries.length > 1

  const columns = new Map<string, string>()
  for (const { preview } of entries) {
    for (const cost of preview.cost_lines) {
      const key = costKey(cost.label)
      if (!columns.has(key)) columns.set(key, cost.label.trim())
    }
  }
  const columnKeys = [...columns.keys()]

  const header: Cell[] = [
    ...(several ? ['Shipment'] : []),
    'Product',
    'Price of product',
    'Number of products',
    ...columns.values(),
    'Total Shared Costs',
    'Total Cost',
    'Cost of single Item',
    'Potential Selling Price',
    'Profit / Loss',
    'Total Profit',
  ]

  const rows = entries.flatMap(({ ref, preview }) => {
    const amounts = new Map<string, number>()
    for (const cost of preview.cost_lines) {
      const key = costKey(cost.label)
      amounts.set(key, (amounts.get(key) ?? 0) + cost.amount_pesewas)
    }
    const ownKeys = [...amounts.keys()]
    const ownAmounts = [...amounts.values()]

    return preview.lines.map((line) => {
      const productValue = line.line_product_value_pesewas ?? line.quantity * line.unit_price_pesewas
      const shared = line.allocated_shared_cost_pesewas
      const totalCost = shared === null ? null : productValue + shared
      const unitCost = line.landed_unit_cost_pesewas

      // With no group the API prices at cost, which is not a real price.
      const item = itemOf(line.item_id)
      const overridden = item !== undefined && item.selling_price_override_pesewas !== null
      const marked = item !== undefined && item.group !== null && unitCost !== null
      const selling = overridden || marked ? line.selling_price_pesewas : null

      const share =
        shared === null
          ? new Map<string, number>()
          : new Map(splitByWeight(shared, ownAmounts).map((part, index) => [ownKeys[index], part]))

      return [
        ...(several ? [ref] : []),
        item?.name ?? `Item ${line.item_id}`,
        cedis(productValue),
        line.quantity,
        ...columnKeys.map((key) => money(share.get(key) ?? null)),
        money(shared),
        money(totalCost),
        money(unitCost),
        money(selling),
        money(selling === null || unitCost === null ? null : selling - unitCost),
        money(selling === null || totalCost === null ? null : selling * line.quantity - totalCost),
      ]
    })
  })

  return [header, ...rows]
}

const NUMBER = /^-?\d+(\.\d+)?$/

// Text starting with = + - @ would run as a formula in a spreadsheet.
function csvCell(cell: Cell): string {
  let text = String(cell)
  if (!NUMBER.test(text) && /^[=+\-@]/.test(text)) text = `'${text}`
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text
}

// The BOM makes Excel read the file as UTF-8.
export function toCsv(rows: Cell[][]): string {
  return `﻿${rows.map((row) => row.map(csvCell).join(',')).join('\r\n')}\r\n`
}

export function downloadCsv(filename: string, csv: string): void {
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.style.display = 'none'
  document.body.appendChild(link)
  link.click()
  link.remove()
  // Revoking at once can cancel the download.
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
