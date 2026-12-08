import { addHarvest, createBatch, endBatch, logMilestone, updateBatch } from '../../store/actions';
import { initialState } from '../../store/state';
import { average, batchStats } from '../stats';

describe('batchStats', () => {
  it('derives days, yield, flushes and biological efficiency', () => {
    let s = initialState();
    const species = s.species[0];
    const r = createBatch(s, { name: '', species, containerType: 'monotub', containerVolumeL: 20, substrate: 'straw', startDate: '2026-01-01' }, '2026-01-01');
    const id = r.batch.id;
    s = logMilestone(r.state, id, 'fully_colonized', '2026-01-15', '', '2026-01-15');
    s = logMilestone(s, id, 'first_pins', '2026-01-20', '', '2026-01-20');
    s = addHarvest(s, { batchId: id, flushNumber: 1, date: '2026-01-27', weightG: 400 }, '2026-01-27');
    s = addHarvest(s, { batchId: id, flushNumber: 2, date: '2026-02-15', weightG: 200 }, '2026-02-15');
    s = updateBatch(s, id, { dryWeightG: 1000 });
    s = endBatch(s, id, 'harvested_out', '2026-02-20');
    const st = batchStats(s.batches[0], s.milestones, s.harvests);
    expect(st).toMatchObject({
      daysToColonize: 14,
      daysToFirstPins: 19,
      daysToFirstHarvest: 26,
      durationDays: 50,
      totalYieldG: 600,
      flushes: 2,
      biologicalEfficiency: 60,
    });
    expect(st.milestoneDays.second_flush).toBe(45);
  });

  it('handles missing data', () => {
    const s = initialState();
    const r = createBatch(s, { name: '', species: s.species[0], containerType: 'jar', containerVolumeL: 1, substrate: 'grain', startDate: '2026-01-01' }, '2026-01-01');
    expect(batchStats(r.batch, [], [])).toMatchObject({ daysToColonize: null, totalYieldG: 0, biologicalEfficiency: null });
    expect(average([null, 10, 20])).toBe(15);
    expect(average([null])).toBeNull();
  });
});
