export const TABS = ['Gameday', 'Plan', 'Moves', 'Trades', 'League'] as const
export type Tab = (typeof TABS)[number]

export const TAB_BLURBS: Record<Tab, string> = {
  Gameday: 'Win odds, your best lineup and points left on the bench',
  Plan: 'Every remaining week planned around byes',
  Moves: 'The free agents worth a claim, and defenses to stream',
  Trades: 'Who to trade with, and a verdict on any offer',
  League: 'Power rankings by lineup strength, luck and playoff odds',
}
