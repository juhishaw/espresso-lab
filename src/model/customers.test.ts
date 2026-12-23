import { describe, expect, it } from 'vitest';
import { BEAN_IDS, BEANS } from './beans';
import { granted, makeOrder, orderLine, possibleWishes, react, wishNote, type Order, type Served } from './customers';
import { DRINK_IDS, DRINKS } from './drinks';
import { noPumps } from './flavours';

/** Someone who listens. */
function serve({ drink, wishes }: Order): Served {
  const cup: Served = { drink, bean: 'colombia', milk: 'whole', pumps: { ...noPumps(), ...DRINKS[drink].pumps }, art: 'heart', verdict: 'balanced', score: 100 };
  for (const w of wishes) {
    if (w.kind === 'lessSweet') cup.pumps = noPumps();
    if (w.kind === 'flavour') cup.pumps[w.flavour] = 1;
    if (w.kind === 'milk') cup.milk = w.milk;
    if (w.kind === 'art') cup.art = w.art;
    if (w.kind === 'roast') cup.bean = BEAN_IDS.find((b) => (w.roast === 'light' ? BEANS[b].roast <= 2 : BEANS[b].roast >= 4))!;
  }
  return cup;
}

describe('customers', () => {
  it('only ask for things you can make, and are delighted when you do', () => {
    for (let i = 0; i < 2000; i++) {
      const order = makeOrder(Math.random);
      expect(new Set(order.wishes.map((w) => w.kind)).size).toBe(order.wishes.length);
      expect(react(order, serve(order)), JSON.stringify(order)).toMatchObject({ hearts: 5, tip: 50 });
    }
  });

  it('notice every wish you miss', () => {
    for (const drink of DRINK_IDS)
      for (const wish of possibleWishes(drink)) {
        const plain = { ...serve({ drink, wishes: [] }), art: 'tulip' as const };
        if (granted(wish, plain)) continue;
        expect(react({ drink, wishes: [wish] }, plain).hearts, wishNote(wish).en).toBe(4);
      }
  });

  it('notice the wrong drink and a bad shot', () => {
    const order: Order = { drink: 'latte', wishes: [{ kind: 'milk', milk: 'oat' }] };
    expect(react(order, serve({ drink: 'mocha', wishes: [] })).hearts).toBe(2);
    expect(react(order, { ...serve(order), verdict: 'under', score: 60 })).toMatchObject({ hearts: 3, line: { en: expect.stringContaining('sour') } });
    expect(react(order, { ...serve(order), art: null }).hearts).toBe(5);
  });

  it('do not order the same drink twice in a row, and speak both languages', () => {
    for (let i = 0; i < 300; i++) expect(makeOrder(Math.random, 'mocha').drink).not.toBe('mocha');
    const line = orderLine({ drink: 'icedMocha', wishes: [{ kind: 'lessSweet' }, { kind: 'milk', milk: 'oat' }] });
    expect(line.en).toBe('Iced mocha, please. Not too sweet, and oat milk.');
    expect(line.hi).toMatch(/[\u0900-\u097f]/);
  });
});
