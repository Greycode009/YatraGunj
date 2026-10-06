import { commissionFor } from '../wallet.service';

describe('commissionFor', () => {
  it('takes the percentage of the fare, in paisa', () => {
    expect(commissionFor(6000, 10)).toBe(600); // Rs 60 -> Rs 6
    expect(commissionFor(5500, 12)).toBe(660);
    expect(commissionFor(4500, 0)).toBe(0);
  });

  it('rounds to the nearest paisa', () => {
    expect(commissionFor(4995, 10)).toBe(500); // 499.5 -> 500
    expect(commissionFor(3333, 7)).toBe(233);
  });
});
