import { addHarvest, addObservation, createBatch, endBatch, logMilestone } from '../../store/actions';
import { initialState } from '../../store/state';
import { batchJournal, flushTotals, historyOverview, noteSummary, yieldCurve } from '../insights';

function setup() {
  let s = initialState();
  const blue = s.species.find((x) => x.id === 'blue_oyster')!;
  const r = createBatch(s, { name: '', species: blue, containerType: 'monotub', containerVolumeL: 20, substrate: 'straw', startDate: '2026-01-01' }, '2026-01-01');
  const id = r.batch.id;
  s = logMilestone(r.state, id, 'fully_colonized', '2026-01-15', '', '2026-01-15');
  s = addHarvest(s, { batchId: id, flushNumber: 1, date: '2026-01-27', weightG: 400 }, '2026-01-27');
  s = addHarvest(s, { batchId: id, flushNumber: 2, date: '2026-02-15', weightG: 150 }, '2026-02-15');
  s = addHarvest(s, { batchId: id, flushNumber: 2, date: '2026-02-16', weightG: 50 }, '2026-02-16');
  s = addObservation(s, { batchId: id, date: '2026-01-10', text: 'Thick white growth', photoUri: null, isContamination: false, contaminationType: null });
  s = addObservation(s, { batchId: id, date: '2026-01-27', text: '', photoUri: 'file://a.jpg', isContamination: false, contaminationType: null });
  s = endBatch(s, id, 'harvested_out', '2026-02-20');
  const r2 = createBatch(s, { name: '', species: blue, containerType: 'grow_bag', containerVolumeL: 5, substrate: 'straw', startDate: '2026-03-01' }, '2026-03-01');
  s = endBatch(r2.state, r2.batch.id, 'contaminated', '2026-03-08');
  return { s, id };
}

describe('insights', () => {
  it('builds a cumulative yield curve', () => {
    const { s } = setup();
    expect(yieldCurve(s.batches[0], s.harvests).map((p) => [p.day, p.cumulativeG])).toEqual([[26, 400], [45, 550], [46, 600]]);
  });

  it('totals each flush', () => {
    const { s, id } = setup();
    expect(flushTotals(id, s.harvests)).toEqual([{ flush: 1, weightG: 400, count: 0 }, { flush: 2, weightG: 200, count: 0 }]);
  });

  it('merges notes, milestones and harvests newest first', () => {
    const { s } = setup();
    const j = batchJournal(s.batches[0], s.milestones, s.observations, s.harvests);
    expect(j[0]).toMatchObject({ kind: 'milestone', date: '2026-02-20' });
    expect(j[j.length - 1]).toMatchObject({ kind: 'note', day: 9 });
    expect(j.filter((e) => e.kind === 'harvest')).toHaveLength(3);
  });

  it('summarizes notes for a card', () => {
    const { s, id } = setup();
    const n = noteSummary(id, s.observations);
    expect(n).toMatchObject({ notes: 2, photos: 1 });
    expect(n.latest?.text).toBe('Thick white growth');
  });

  it('summarizes history by species, averaging only grows that fruited', () => {
    const { s } = setup();
    const o = historyOverview(s.batches, s.species, s.milestones, s.harvests);
    expect(o).toMatchObject({ grows: 2, contaminated: 1, totalYieldG: 600 });
    expect(o.bySpecies[0]).toMatchObject({ name: 'Blue oyster', grows: 2, contaminated: 1, avgYieldG: 600, avgDaysToFirstHarvest: 26 });
  });
});
