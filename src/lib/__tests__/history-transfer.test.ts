import { addHarvest, addObservation, createBatch, endBatch, logMilestone } from '../../store/actions';
import { mergeHistory, parseHistoryFile, photosToRestore, selectHistory, toHistoryFile } from '../../store/history';
import { duplicateSpecies, saveSpecies } from '../../store/species';
import { initialState, type AppState } from '../../store/state';

const START = '2026-01-01';

function oldPhone(): AppState {
  let s = initialState();
  const pearl = { ...duplicateSpecies(s.species[0]), name: 'Pearl oyster' };
  s = saveSpecies(s, pearl);
  const a = createBatch(s, { name: '', species: pearl, containerType: 'monotub', containerVolumeL: 20, substrate: 'straw', startDate: START }, START);
  s = logMilestone(a.state, a.batch.id, 'fully_colonized', '2026-01-14', '', '2026-01-14');
  s = addHarvest(s, { batchId: a.batch.id, flushNumber: 1, date: '2026-01-28', weightG: 450 }, '2026-01-28');
  s = addObservation(s, { batchId: a.batch.id, date: '2026-01-20', text: 'pins!', photoUri: 'file:///old/p1.jpg', isContamination: false, contaminationType: null });
  s = endBatch(s, a.batch.id, 'harvested_out', '2026-02-10');
  // an active batch should NOT be exported
  const b = createBatch(s, { name: 'Still going', species: s.species[1], containerType: 'jar', containerVolumeL: 1, substrate: 'grain', startDate: START }, START);
  return b.state;
}

describe('history transfer', () => {
  it('exports only ended batches with their records, species and photos', () => {
    const sel = selectHistory(oldPhone());
    expect(sel.batches.map((b) => b.name)).toEqual(['Pearl oyster #1']);
    expect(sel.species.map((s) => s.name)).toEqual(['Pearl oyster']);
    expect(sel.photoUris).toEqual(['file:///old/p1.jpg']);
    expect(sel.harvests).toHaveLength(1);
    expect(sel.milestones.map((m) => m.type).sort()).toEqual(['batch_ended', 'first_harvest', 'fully_colonized']);
  });

  it('merges into a new phone, remaps photos, and is safe to import twice', () => {
    const json = toHistoryFile(selectHistory(oldPhone()), { 'file:///old/p1.jpg': 'QUJD' });
    const file = parseHistoryFile(json);
    const newPhone = initialState();
    expect(photosToRestore(newPhone, file)).toEqual(['file:///old/p1.jpg']);

    const r = mergeHistory(newPhone, file, { 'file:///old/p1.jpg': 'file:///new/p1.jpg' });
    expect([r.added, r.skipped, r.speciesAdded]).toEqual([1, 0, 1]);
    expect(r.state.species.map((s) => s.name)).toContain('Pearl oyster');
    expect(r.state.observations[0].photoUri).toBe('file:///new/p1.jpg');
    expect(r.state.harvests[0].weightG).toBe(450);

    const again = mergeHistory(r.state, file);
    expect([again.added, again.skipped, again.speciesAdded]).toEqual([0, 1, 0]);
    expect(again.state.batches).toHaveLength(1);
    expect(photosToRestore(r.state, file)).toEqual([]);
  });

  it('keeps existing data on the target device', () => {
    const target = oldPhone(); // already has the same batch + an active one
    const file = parseHistoryFile(toHistoryFile(selectHistory(target), {}));
    const r = mergeHistory(target, file);
    expect(r.added).toBe(0);
    expect(r.state).toEqual(target);
  });

  it('drops photos that were not restored and rejects bad files', () => {
    const file = parseHistoryFile(toHistoryFile(selectHistory(oldPhone()), {}));
    expect(mergeHistory(initialState(), file).state.observations[0].photoUri).toBeNull();
    expect(() => parseHistoryFile('{"app":"spore-cast","data":{}}')).toThrow("isn't a Spore-Cast history export");
    expect(() => parseHistoryFile('{"app":"spore-cast","kind":"history","batches":{}}')).toThrow('damaged (batches)');
  });
});

describe('web photos (data URLs)', () => {
  it('travel inside the observation without embedding or remapping', () => {
    let s = oldPhone();
    s = { ...s, observations: s.observations.map((o) => ({ ...o, photoUri: 'data:image/jpeg;base64,QUJD' })) };
    const sel = selectHistory(s);
    expect(sel.photoUris).toEqual([]);
    const r = mergeHistory(initialState(), parseHistoryFile(toHistoryFile(sel, {})));
    expect(r.state.observations[0].photoUri).toBe('data:image/jpeg;base64,QUJD');
  });
});
