import { describe, expect, it } from 'vitest';
import { isInn, isOgrn, isOgrnip, isKpp, isBik, isSnils, isRs, validate, type RequisiteType } from '../src/index.js';

// Synthetic fixtures; never associate generated checksum-valid values with a real person or company.
function inn(prefix: string): string {
  const coeff = prefix.length === 9 ? [2,4,10,3,5,9,4,6,8] : [7,2,4,10,3,5,9,4,6,8];
  const first = [...prefix].reduce((sum, d, i) => sum + +d * coeff[i], 0) % 11 % 10;
  if (prefix.length === 9) return prefix + first;
  const partial = prefix + first;
  return partial + ([...partial].reduce((sum, d, i) => sum + +d * [3,7,2,4,10,3,5,9,4,6,8][i], 0) % 11 % 10);
}
const registration = (prefix: string, divisor: bigint) => prefix + String(Number(BigInt(prefix) % divisor) % 10);
function snils(prefix: string): string {
  const sum = [...prefix].map(Number).reduce((total, d, i) => total + d * (9 - i), 0);
  const check = sum < 100 ? sum : sum === 100 || sum === 101 ? 0 : sum % 101 === 100 ? 0 : sum % 101;
  return prefix + String(check).padStart(2, '0');
}
function account(bik: string): string {
  const chars = '40702810000000001234'.split('');
  for (let check = 0; check < 10; check++) {
    chars[8] = String(check);
    const joined = bik.slice(-3) + chars.join('');
    if ([...joined].reduce((sum, d, i) => sum + +d * [7,1,3][i % 3], 0) % 10 === 0) return chars.join('');
  }
  throw Error('No account key');
}
const corrupt = (s: string) => s.slice(0, -1) + ((Number(s.at(-1)) + 1) % 10);
const fixtures = {
  inn: inn('770123456'), ogrn: registration('126770012345', 11n), ogrnip: registration('32677001234567', 13n),
  kpp: '7701AB001', bik: '044525225', snils: snils('123456789'), rs: account('044525225'),
};
const checks = { inn: isInn, ogrn: isOgrn, ogrnip: isOgrnip, kpp: isKpp, bik: isBik, snils: isSnils };
describe('checksums and formats', () => {
  it.each(Object.entries(checks))('%s accepts a valid fixture and whitespace', (type, check) => {
    expect(check(fixtures[type as keyof typeof fixtures])).toBe(true);
    expect(check('  ' + fixtures[type as keyof typeof fixtures].split('').join(' ') + '\t')).toBe(true);
  });
  it.each(['7701234567', '5001234567', '9901123456'])('checks both personal INN digits for prefix %s', prefix => {
    const value = inn(prefix); expect(isInn(value)).toBe(true);
    expect(isInn(corrupt(value))).toBe(false);
    expect(isInn(value.slice(0,10) + ((+value[10]+1)%10) + value[11])).toBe(false);
  });
  it.each(['inn','ogrn','ogrnip','snils'] as const)('%s rejects a changed check digit', type => {
    expect(validate(corrupt(fixtures[type]), type).reason).toBe('checksum');
  });
  it('matches a published PFR SNILS example', () => { expect(isSnils('112-233-445 95')).toBe(true); });
  it('accepts SNILS with standard separators only', () => {
    const s=fixtures.snils; expect(isSnils(s.slice(0,3)+'-'+s.slice(3,6)+'-'+s.slice(6,9)+' '+s.slice(9))).toBe(true);
    expect(isSnils('12-3456-789 '+s.slice(9))).toBe(false);
    expect(isSnils('123/456/789 '+s.slice(9))).toBe(false);
  });
  it.each([99,100,101,102,201,202,203])('handles SNILS weighted total %i', target => {
    let remaining = target - 9;
    let prefix = '1';
    for (let weight = 8; weight >= 1; weight--) {
      const digit = Math.min(9, Math.floor(remaining / weight));
      prefix += digit; remaining -= digit * weight;
    }
    expect(remaining).toBe(0);
    expect(prefix).not.toBe(''); expect(isSnils(snils(prefix))).toBe(true);
    expect(isSnils(corrupt(snils(prefix)))).toBe(false);
  });
  it('reports legacy SNILS as unverifiable instead of accepting arbitrary checksums', () => {
    expect(validate('001-001-998 00','snils').reason).toBe('legacy_snils');
    expect(validate('00100199900','snils').reason).toBe('checksum');
  });
  it.each(['770101001','7701AB001','9909Z9001'])('accepts uppercase alphanumeric KPP %s', value => {expect(isKpp(value)).toBe(true);});
  it.each(['7701ab001','7701АБ001','77010001','7701010001','000000000'])('rejects KPP %s', value => {expect(isKpp(value)).toBe(false);});
  it.each(['044525225','014030106','100000001','200000001','000000001'])('accepts BIK structure %s', value => {expect(isBik(value)).toBe(true);});
  it.each(['344525225','04452522','0445252250','000000000','100000000','200000000'])('rejects BIK structure %s', value=>{expect(isBik(value)).toBe(false);});
  it('validates a settlement account together with BIK', () => {
    expect(isRs(fixtures.rs,fixtures.bik)).toBe(true);
    expect(isRs(corrupt(fixtures.rs),fixtures.bik)).toBe(false);
    expect(isRs(fixtures.rs,'044525226')).toBe(false);
    expect(isRs(fixtures.rs.match(/.{1,5}/g)!.join(' '),'044 525 225')).toBe(true);
  });
  it('explains missing and invalid BIK', () => {
    expect(validate(fixtures.rs,'rs').reason).toBe('bik_required');
    expect(validate(fixtures.rs,'rs','wrong').reason).toBe('bik_invalid');
  });
  it.each(Object.keys(checks) as (keyof typeof checks)[])('%s rejects malformed and nonstring inputs', type => {
    for(const value of ['', '  ', null, undefined, 123, {}, '０１２３４５６７８９', '123.456', '0'.repeat(fixtures[type].length)]) expect(checks[type](value)).toBe(false);
  });
  it('returns normalized values and machine-readable reasons', () => {
    expect(validate(' '+fixtures.inn+' ','inn')).toEqual({valid:true,normalized:fixtures.inn,reason:null});
    expect(validate('','inn').reason).toBe('empty');expect(validate(123,'inn').reason).toBe('format');
    expect(validate('123','wat' as RequisiteType).reason).toBe('unsupported_type');
  });
  it('checks many generated identifiers independently', () => {
    for(let i=0;i<100;i++){
      expect(isInn(inn('770'+String(100000+i)))).toBe(true);
      expect(isInn(inn('7701'+String(100000+i)))).toBe(true);
      expect(isOgrn(registration('126770'+String(100000+i),11n))).toBe(true);
      expect(isOgrnip(registration('32677001'+String(100000+i),13n))).toBe(true);
    }
  });
});
