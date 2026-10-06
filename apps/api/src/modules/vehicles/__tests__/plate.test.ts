import { normalizePlate } from '../plate';

describe('normalizePlate', () => {
  it.each([
    ['lu 05 001 pa 1234', 'LU-05-001-PA-1234'],
    ['LU-05-001-PA-1234', 'LU-05-001-PA-1234'],
    ['  Lu.05/001  Pa--1234 ', 'LU-05-001-PA-1234'],
    ['लु ०५-००१ प १२३४', 'लु-05-001-प-1234'],
  ])('normalizes %s', (input, expected) => {
    expect(normalizePlate(input)).toBe(expected);
  });

  it('treats differently-typed versions of the same plate as equal', () => {
    expect(normalizePlate('lu 05 001 pa 1234')).toBe(normalizePlate('LU.05.001.PA.1234'));
  });

  it.each(['', 'abc', 'ab', 'LU-PA', 'LU@05#1234'])('rejects %s', (input) => {
    expect(normalizePlate(input)).toBeNull();
  });
});
