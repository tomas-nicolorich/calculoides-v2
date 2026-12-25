import { describe, expect, it } from 'vitest';
import { draftOf, fieldsOf, newDraft } from './goal-draft.ts';

const typed = {
  name: ' New Sofa ',
  icon: 'sofa',
  target: '1500',
  current: '250.5',
  targetMonth: '2026-09-01',
};

describe('what the form of a Savings Goal sends', () => {
  it('is the name, the icon, both amounts in cents and the month', () => {
    expect(fieldsOf(typed)).toStrictEqual({
      name: 'New Sofa',
      icon: 'sofa',
      targetCents: 150_000,
      currentCents: 25_050,
      targetMonth: '2026-09-01',
    });
  });

  it('takes an empty Current Amount as €0', () => {
    expect(fieldsOf({ ...typed, current: ' ' })?.currentCents).toBe(0);
  });

  it.each([
    ['no name', { name: '  ' }],
    ['no target', { target: '' }],
    ['a target of 0', { target: '0' }],
    ['a target that is no amount', { target: '12,5' }],
    ['a Current Amount that is no amount', { current: '-3' }],
    ['no Target Date', { targetMonth: '' }],
  ])('is nothing with %s', (_what, wrong) => {
    expect(fieldsOf({ ...typed, ...wrong })).toBeNull();
  });

  it('is what was saved, for a form that opens on a goal', () => {
    const goal = {
      id: 'sofa',
      name: 'Sofa',
      icon: null,
      targetCents: 150_000,
      currentCents: 25_050,
      targetMonth: '2026-01-01',
      customised: [],
    };

    expect(fieldsOf(draftOf(goal))).toStrictEqual({
      name: 'Sofa',
      icon: 'other',
      targetCents: 150_000,
      currentCents: 25_050,
      targetMonth: '2026-01-01',
    });
  });

  it('starts with nothing saved and no month', () => {
    expect(newDraft()).toStrictEqual({
      name: '',
      icon: 'other',
      target: '',
      current: '0',
      targetMonth: '',
    });
  });
});
