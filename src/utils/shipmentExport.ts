/**
 * A shipment's costing as a spreadsheet: one row per product line, the way he
 * kept it by hand before the catalogue did the arithmetic.
 *
 * Built from the preview the screen already holds, so every allocated figure is
 * the API's. The one figure worked out here is each line's share of each named
 * cost: the API gives a line its share of the costs as one lump, and the sheet
 * wants it per cost. The lump is split across the costs in proportion to their
 * amounts, which is what splitting each cost by the shipment's rule would give,
 * give or take a pesewa of rounding, and the split always adds back to the lump.
 *
 * Money stays in whole pesewas until a cell is written.
 */

import type { ApiShipmentCostLine, ApiShipmentPreview } from '@/types/api'

type Cell = string | number

/**
 * Split `total` across `weights` in proportion, in whole pesewas. The rounding
 * remainder goes to the largest weight, as the API's allocation does, so the
 * parts always sum to `total`.
 */
function splitByWeight(total: number, weights: number[]): number[] {
  const weightSum = weights.reduce((sum, weight) => sum + weight, 0)
  if (weights.length === 0) return []
  if (weightSum === 0) return weights.map(() => 0)

  const parts = weights.map((weight) => Math.floor((total * weight) / weightSum))
  const largest = weights.reduce((best, weight, index) => (weight > weights[best] ? index : best), 0)
  parts[largest] += total - parts.reduce((sum, part) => sum + part, 0)
  return parts
}

/** Pesewas as a plain cedi figure a spreadsheet reads as a number: `1139.93`. */
function cedis(pesewas: number): string {
  const whole = Math.floor(Math.abs(pesewas) / 100)
  const fraction = String(Math.abs(pesewas) % 100).padStart(2, '0')
  return `${pesewas < 0 ? '-' : ''}${whole}.${fraction}`
}

/**
 * The sheet as rows of cells, header first. One column per named cost, in the
 * order he entered them, then their total.
 */
export function shipmentCostSheet(
  preview: Pick<ApiShipmentPreview, 'cost_lines' | 'lines'>,
  itemName: (itemId: number) => string,
): Cell[][] {
  const costs: ApiShipmentCostLine[] = preview.cost_lines
  const costAmounts = costs.map((cost) => cost.amount_pesewas)

  const header: Cell[] = [
    'Product',
    'Price of product',
    'Number of products',
    ...costs.map((cost) => cost.label),
    'Total Shared Costs',
    'Total Cost',
    'Cost of single Item',
    'Potential Selling Price',
    'Profit / Loss',
    'Total Profit',
  ]

  const rows = preview.lines.map((line) => {
    const productValue = line.line_product_value_pesewas ?? line.quantity * line.unit_price_pesewas
    const shared = line.allocated_shared_cost_pesewas ?? 0
    const totalCost = productValue + shared
    const unitCost = line.landed_unit_cost_pesewas ?? 0
    const selling = line.selling_price_pesewas

    return [
      itemName(line.item_id),
      cedis(productValue),
      line.quantity,
      ...splitByWeight(shared, costAmounts).map(cedis),
      cedis(shared),
      cedis(totalCost),
      cedis(unitCost),
      cedis(selling),
      cedis(selling - unitCost),
      // From the totals, not the rounded unit profit times the count, so it is
      // exact to the pesewa.
      cedis(selling * line.quantity - totalCost),
    ]
  })

  return [header, ...rows]
}

/**
 * One cell, quoted when it has to be. Text that a spreadsheet would run as a
 * formula (`=`, `+`, `-`, `@`) is led with an apostrophe; figures are written by
 * `cedis` and never need it.
 */
function csvCell(cell: Cell, isText: boolean): string {
  let text = String(cell)
  if (isText && /^[=+\-@]/.test(text)) text = `'${text}`
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text
}

/**
 * The rows as CSV. Led with a byte-order mark so Excel opens it as UTF-8, and
 * a product name with an accent or a `₵` survives.
 */
export function toCsv(rows: Cell[][]): string {
  const lines = rows.map((row, rowIndex) =>
    // The header, and the product column, are the only text.
    row.map((cell, columnIndex) => csvCell(cell, rowIndex === 0 || columnIndex === 0)).join(','),
  )
  return `﻿${lines.join('\r\n')}\r\n`
}

/** Hand the browser a file to save. */
export function downloadCsv(filename: string, csv: string): void {
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.click()
  URL.revokeObjectURL(url)
}
