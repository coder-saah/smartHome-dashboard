/**
 * Module 5, block F — the words on the two exits and their confirmations.
 * Display copy only. There is no hard delete (invariant 3): archive hides her,
 * anonymise erases her details.
 */

import { firstName, type CopyLine, type RemovalExit } from '@/types/customerDetail'

const plain = (text: string): CopyLine => [{ text }]

export const anonymiseExit = (name: string): RemovalExit => ({
  title: 'Anonymise',
  subline: 'She disappears. Your books stay whole.',
  goes: [
    plain('Name, phone'),
    plain('Directions, address, pin'),
    plain('Getting-in notes'),
    plain('Contact notes'),
  ],
  stays: [plain('Her quotes and jobs'), plain('Payments against them'), plain('What was installed')],
  button: `Anonymise ${firstName(name)}…`,
})

export const anonymiseBody =
  'Her name, phone, directions and notes are erased. Her quotes, jobs and payments stay, under a placeholder name. This can’t be reversed — the details are gone, not hidden.'

export const archiveExit = (name: string): RemovalExit => ({
  title: 'Archive',
  subline: 'Hidden from the working list. Nothing is erased.',
  goes: [plain('Her place in the working list')],
  stays: [
    plain('Her record and details'),
    plain('Her houses and their history'),
    plain('Her quotes, jobs and payments'),
  ],
  button: `Archive ${firstName(name)}…`,
})

export const archiveBody =
  'Her record and her house history are kept. She is only hidden from the working list.'

export const removalBandHeading = 'If she asks to be removed'
export const removalBandSubline = 'Her details go. Read what stays.'

export const houseAside = 'The address and directions live inside the house, not here.'
