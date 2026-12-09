import { addHarvest, createBatch } from '../../store/actions';
import { initialState } from '../../store/state';
import { flushTotals, yieldCurve } from '../insights';
import { batchStats } from '../stats';
import { formatYield, parseCount, preferredMeasure } from '../units';

describe('yield by count', () => {
  it('records counts alongside or instead of weight', () => {
    let s = initialState();
    const r = createBatch(s, { name: '', species: s.species[0], containerType: 'jar', containerVolumeL: 1, substrate: 'grain', startDate: '2026-01-01' }, '2026-01-01');
    const id = r.batch.id;
    s = addHarvest(r.state, { batchId: id, flushNumber: 1, date: '2026-01-20', weightG: 0, count: 12 }, '2026-01-20');
    s = addHarvest(s, { batchId: id, flushNumber: 2, date: '2026-02-05', weightG: 100, count: 5 }, '2026-02-05');
    const st = batchStats(s.batches[0], s.milestones, s.harvests);
    expect(st).toMatchObject({ totalYieldG: 100, totalCount: 17, daysToFirstHarvest: 19 });
    expect(flushTotals(id, s.harvests)).toEqual([{ flush: 1, weightG: 0, count: 12 }, { flush: 2, weightG: 100, count: 5 }]);
    expect(yieldCurve(s.batches[0], s.harvests).map((p) => p.cumulativeCount)).toEqual([12, 17]);
  });

  it('formats and parses', () => {
    expect(formatYield(350, 12, 'g')).toBe('350 g · 12 mushrooms');
    expect(formatYield(0, 1, 'g')).toBe('1 mushroom');
    expect(formatYield(0, 0, 'g')).toBe('—');
    expect(parseCount('7')).toBe(7);
    expect(parseCount('')).toBeNull();
    expect(preferredMeasure(0, 5)).toBe('count');
    expect(preferredMeasure(10, 5)).toBe('weight');
  });
});
