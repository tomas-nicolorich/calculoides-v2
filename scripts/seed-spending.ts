// What the seeded "Example flat" budgets and spends, as plain lists.

type Person = 'ada' | 'grace' | 'alan';

export const seededCategories = {
  rent: {
    id: '55555555-5555-4555-8555-000000000001',
    name: 'Rent',
    icon: 'rent',
    amountCents: 120_000,
    selection: 'everyone',
    showsAmountsOwed: true,
  },
  groceries: {
    id: '55555555-5555-4555-8555-000000000002',
    name: 'Groceries',
    icon: 'groceries',
    amountCents: 60_000,
    selection: 'everyone',
    showsAmountsOwed: false,
  },
  utilities: {
    id: '55555555-5555-4555-8555-000000000003',
    name: 'Utilities',
    icon: 'utilities',
    amountCents: 20_000,
    selection: 'everyone',
    showsAmountsOwed: false,
  },
  // For a Member Subset: Alan has no car.
  car: {
    id: '55555555-5555-4555-8555-000000000004',
    name: 'Car',
    icon: 'transport',
    amountCents: 15_000,
    selection: ['ada', 'grace'] satisfies Person[],
    showsAmountsOwed: false,
  },
} as const;

export interface Spending {
  payer: Person;
  category: keyof typeof seededCategories;
  description: string;
  amountCents: number;
}

const spent = (
  payer: Person,
  category: Spending['category'],
  [description, amountCents]: [string, number],
): Spending => ({ payer, category, description, amountCents });

/**
 * A whole month, one Expense a day from the 1st: more than a page of them, with
 * Groceries over its amount, Utilities near it and Car under it.
 */
export const lastMonthSpending: Spending[] = [
  spent('ada', 'rent', ['Rent', 120_000]),
  spent('grace', 'groceries', ['Weekly shop', 6240]),
  spent('alan', 'groceries', ['Bread and fruit', 1185]),
  spent('ada', 'car', ['Fuel', 4500]),
  spent('alan', 'groceries', ['Market', 2830]),
  spent('ada', 'utilities', ['Electricity', 8400]),
  spent('grace', 'groceries', ['Coffee', 1490]),
  spent('ada', 'groceries', ['Weekly shop', 5875]),
  spent('grace', 'car', ['Parking', 650]),
  spent('alan', 'groceries', ['Cleaning things', 2140]),
  spent('grace', 'utilities', ['Water', 4100]),
  spent('ada', 'groceries', ['Cheese', 1760]),
  spent('alan', 'groceries', ['Pasta and rice', 1320]),
  spent('grace', 'groceries', ['Weekly shop', 6410]),
  spent('ada', 'car', ['Tolls', 1280]),
  spent('alan', 'utilities', ['Internet', 4500]),
  spent('ada', 'groceries', ['Fish', 2390]),
  spent('grace', 'groceries', ['Vegetables', 1675]),
  spent('alan', 'groceries', ['Weekly shop', 5920]),
  spent('grace', 'car', ['Car wash', 900]),
  spent('ada', 'groceries', ['Olive oil', 2250]),
  spent('alan', 'groceries', ['Drinks', 1930]),
  spent('grace', 'groceries', ['Weekly shop', 6105]),
  spent('ada', 'car', ['Parking', 420]),
  spent('alan', 'groceries', ['Snacks', 870]),
  spent('ada', 'groceries', ['Weekly shop', 5590]),
  spent('grace', 'groceries', ['Eggs and milk', 1045]),
  spent('alan', 'groceries', ['Dinner for guests', 3980]),
];

/** A shorter month that was archived, one Expense a day from the 1st. */
export const archivedSpending: Spending[] = [
  spent('ada', 'rent', ['Rent', 120_000]),
  spent('grace', 'groceries', ['Weekly shop', 6820]),
  spent('alan', 'utilities', ['Internet', 4500]),
  spent('ada', 'utilities', ['Electricity', 7950]),
  spent('alan', 'groceries', ['Market', 3140]),
  spent('ada', 'car', ['Fuel', 5200]),
  spent('grace', 'groceries', ['Weekly shop', 5960]),
  spent('grace', 'utilities', ['Water', 3870]),
  spent('ada', 'groceries', ['Weekly shop', 6115]),
  spent('grace', 'car', ['Parking', 560]),
  spent('alan', 'groceries', ['Weekly shop', 5730]),
];

/** The newest first: each is a day before the one above it, as far as the 1st. */
export const thisMonthSpending: Spending[] = [
  spent('grace', 'groceries', ['Weekly shop', 4250]),
  spent('alan', 'groceries', ['Market', 1890]),
  spent('alan', 'utilities', ['Internet', 4500]),
  spent('ada', 'car', ['Fuel', 4800]),
  spent('ada', 'rent', ['Rent', 120_000]),
];

/** From Grace to Alan in Groceries, this month. */
export const seededTransferCents = 3000;
