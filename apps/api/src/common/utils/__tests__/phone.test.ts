import { maskPhone, normalizeNepalPhone } from '../phone';

describe('normalizeNepalPhone', () => {
  it.each([
    ['9812345678', '+9779812345678'],
    ['+9779812345678', '+9779812345678'],
    ['9779712345678', '+9779712345678'],
    ['981-234 5678', '+9779812345678'],
  ])('normalizes %s', (input, expected) => {
    expect(normalizeNepalPhone(input)).toBe(expected);
  });

  it.each(['12345', '9612345678', '98123456789', '+9199812345678', 'abc'])('rejects %s', (input) => {
    expect(normalizeNepalPhone(input)).toBeNull();
  });
});

describe('maskPhone', () => {
  it('hides the middle digits', () => {
    expect(maskPhone('+9779812345678')).toBe('+97798****5678');
  });
});
