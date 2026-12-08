import { completeTask, createBatch, deleteBatch } from '../../store/actions';
import { importCustomSpecies, parseBackup, toBackup } from '../../store/backup';
import {
  applySpeciesToBatch,
  batchOutOfDate,
  blankSpecies,
  deleteSpecies,
  duplicateSpecies,
  saveSpecies,
  validateSpecies,
} from '../../store/species';
import { initialState } from '../../store/state';
import { generateSchedule } from '../schedule';

const START = '2026-01-01';

describe('custom species', () => {
  it('duplicates with a fresh id and validates', () => {
    const s = initialState();
    const blue = s.species[0];
    const pearl = { ...duplicateSpecies(blue), name: 'Pearl oyster' };
    expect(pearl.id).not.toBe(blue.id);
    expect(pearl.isCustom).toBe(true);
    expect(pearl.phases).toEqual(blue.phases);
    expect(validateSpecies(pearl, s.species)).toEqual([]);
    expect(validateSpecies({ ...pearl, name: 'blue OYSTER' }, s.species)).toContain('Another species already has that name.');
    const bad = { ...blankSpecies(), phases: [{ ...blankSpecies().phases[0], minDays: 9, maxDays: 3 }] };
    expect(validateSpecies(bad, s.species)).toEqual(['Give the species a name.', 'Colonization: days must be at least 1, and max at least min.']);
  });

  it('a blank species generates a usable schedule', () => {
    const sp = { ...blankSpecies(), name: 'Test' };
    const { phases } = generateSchedule({ phases: sp.phases, maxFlushes: sp.maxFlushes, containerType: 'monotub', containerVolumeL: 20, startDate: START });
    expect(phases.map((p) => p.name)).toEqual(['Colonization', 'Fruiting initiation', 'Fruiting (flush 1)', 'Rest and rehydrate (flush 1)', 'Fruiting (flush 2)']);
  });

  it('editing affects new batches only until applied', () => {
    let s = initialState();
    const r = createBatch(s, { name: '', species: s.species[0], containerType: 'monotub', containerVolumeL: 20, substrate: 'straw', startDate: START }, START);
    s = completeTask(r.state, r.state.tasks[0].id);
    const edited = JSON.parse(JSON.stringify(s.species[0]));
    edited.phases[0].tasks[0].title = 'Peek at the tub';
    s = saveSpecies(s, edited);
    expect(batchOutOfDate(s, r.batch.id)).toBe(true);
    expect(s.tasks.some((t) => t.title === 'Peek at the tub')).toBe(false);

    s = applySpeciesToBatch(s, r.batch.id, '2026-01-02');
    expect(batchOutOfDate(s, r.batch.id)).toBe(false);
    const titles = s.tasks.map((t) => [t.dueDate, t.title, !!t.completedAt]);
    expect(titles).toContainEqual([START, 'Check colonization (keep dark, no misting)', true]); // done task kept
    expect(titles).toContainEqual(['2026-01-04', 'Peek at the tub', false]);
    expect(s.tasks.some((t) => t.title.startsWith('Check colonization') && t.dueDate > START)).toBe(false);
  });

  it('cannot delete a species a batch uses', () => {
    let s = initialState();
    const r = createBatch(s, { name: '', species: s.species[0], containerType: 'jar', containerVolumeL: 1, substrate: 'grain', startDate: START }, START);
    expect(deleteSpecies(r.state, s.species[0].id)).toBe(r.state);
    s = deleteBatch(r.state, r.batch.id);
    expect(deleteSpecies(s, s.species[0].id).species).toHaveLength(s.species.length - 1);
  });
});

describe('backup', () => {
  it('round-trips the whole state', () => {
    const s = initialState();
    const r = createBatch(s, { name: '', species: s.species[0], containerType: 'monotub', containerVolumeL: 20, substrate: 'straw', startDate: START }, START);
    expect(parseBackup(toBackup(r.state))).toEqual(r.state);
  });

  it('rejects junk with readable errors', () => {
    expect(() => parseBackup('nope')).toThrow("isn't valid JSON");
    expect(() => parseBackup('{"hello":1}')).toThrow("isn't a Spore-Cast backup");
    expect(() => parseBackup('{"app":"spore-cast","data":{"tasks":"x"}}')).toThrow('damaged (tasks)');
  });

  it('imports only custom species, updating by id and renaming clashes', () => {
    const s = initialState();
    const pearl = { ...duplicateSpecies(s.species[0]), name: 'Pearl oyster' };
    const clash = { ...duplicateSpecies(s.species[1]), name: 'Pink oyster' };
    const r1 = importCustomSpecies(s, [s.species[2], pearl, clash]);
    expect([r1.added, r1.updated]).toEqual([2, 0]);
    expect(r1.state.species.map((x) => x.name).slice(-2)).toEqual(['Pearl oyster', 'Pink oyster (imported)']);
    const r2 = importCustomSpecies(r1.state, [{ ...pearl, notes: 'v2' }]);
    expect([r2.added, r2.updated]).toEqual([0, 1]);
    expect(r2.state.species.find((x) => x.id === pearl.id)!.notes).toBe('v2');
  });
});
