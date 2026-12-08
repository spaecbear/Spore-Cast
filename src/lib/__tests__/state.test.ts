import { initialState, parseState } from '../../store/state';

describe('app state', () => {
  it('seeds presets on first launch', () => {
    const s = parseState(null);
    expect(s.species).toHaveLength(7);
    expect(s.settings.digestTime).toBe('08:00');
  });

  it('round-trips through JSON and fills missing fields', () => {
    const s = initialState();
    expect(parseState(JSON.stringify(s))).toEqual(s);
    const partial = parseState(JSON.stringify({ batches: [], settings: { nudgeTime: '21:00' } }));
    expect(partial.settings).toMatchObject({ nudgeTime: '21:00', digestTime: '08:00' });
    expect(partial.species).toHaveLength(7);
  });
});

describe('preset updates', () => {
  it('gives existing installs newly shipped presets once, without reviving deleted ones', () => {
    // a save from before grey oyster existed, with shiitake deleted by the user
    const old = initialState();
    const saved = {
      ...old,
      species: old.species.filter((s) => s.id !== 'grey_oyster' && s.id !== 'shiitake'),
      seededPresets: undefined,
    };
    const s = parseState(JSON.stringify(saved));
    const ids = s.species.map((x) => x.id);
    expect(ids).toContain('grey_oyster');
    expect(ids).not.toContain('shiitake');
    expect(s.seededPresets).toContain('grey_oyster');
    // user then deletes grey oyster: it stays gone on next load
    const again = parseState(JSON.stringify({ ...s, species: s.species.filter((x) => x.id !== 'grey_oyster') }));
    expect(again.species.map((x) => x.id)).not.toContain('grey_oyster');
  });
});
