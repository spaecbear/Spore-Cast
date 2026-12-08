import { initialState, parseState } from '../../store/state';

describe('app state', () => {
  it('seeds presets on first launch', () => {
    const s = parseState(null);
    expect(s.species).toHaveLength(6);
    expect(s.settings.digestTime).toBe('08:00');
  });

  it('round-trips through JSON and fills missing fields', () => {
    const s = initialState();
    expect(parseState(JSON.stringify(s))).toEqual(s);
    const partial = parseState(JSON.stringify({ batches: [], settings: { nudgeTime: '21:00' } }));
    expect(partial.settings).toMatchObject({ nudgeTime: '21:00', digestTime: '08:00' });
    expect(partial.species).toHaveLength(6);
  });
});
