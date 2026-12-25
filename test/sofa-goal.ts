// A Savings Goal and the Members who save for it, for tests of what a card works out.

export const april = '2026-04-01';

export const olga = { id: 'olga', name: 'Olga', income: 300_000, isFormer: false, isSelf: true };
export const mel = { id: 'mel', name: 'Mel', income: 100_000, isFormer: false, isSelf: false };
export const flat = [olga, mel];

/**
 * From April, €1,000 more by September leaves May to August to save in: €250 a
 * month, €187.50 of it Olga's and €62.50 Mel's.
 */
export const sofa = {
  id: 'sofa',
  name: 'Sofa',
  icon: 'sofa',
  targetCents: 125_000,
  currentCents: 25_000,
  targetMonth: '2026-09-01',
  customised: [] as { memberId: string; amountCents: number }[],
};
