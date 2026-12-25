import { describe, expect, it } from 'vitest';
import { filtersOf, validateRecordSearch } from './record-search.ts';

describe('the address of a list of records', () => {
  it('holds the month, the filters and the page', () => {
    const search = {
      month: '2026-03',
      member: 'a',
      category: 'b',
      from: '2026-03-01',
      to: '2026-03-31',
      page: 2,
    };

    expect(validateRecordSearch(search)).toStrictEqual(search);
  });

  it('drops what can’t be one of them', () => {
    expect(
      validateRecordSearch({
        month: 'soon',
        member: '',
        category: 3,
        from: '2026-02-30',
        to: 'today',
        page: 1.5,
        other: 'x',
      }),
    ).toStrictEqual({});
  });

  it('leaves out the first page', () => {
    expect(validateRecordSearch({ page: 1 })).toStrictEqual({});
  });

  it('gives each filter it doesn’t have as nothing', () => {
    expect(filtersOf({ month: '2026-03', category: 'b', page: 2 })).toStrictEqual({
      memberId: null,
      categoryId: 'b',
      from: null,
      to: null,
    });
  });
});
