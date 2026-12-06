// EAN-13 bar patterns. Used to draw the barcode as the customer types.
const L = ['0001101', '0011001', '0010011', '0111101', '0100011', '0110001', '0101111', '0111011', '0110111', '0001011'];
const G = ['0100111', '0110011', '0011011', '0100001', '0011101', '0111001', '0000101', '0010001', '0001001', '0010111'];
const R = ['1110010', '1100110', '1101100', '1000010', '1011100', '1001110', '1010000', '1000100', '1001000', '1110100'];
const PARITY = ['LLLLLL', 'LLGLGG', 'LLGGLG', 'LLGGGL', 'LGLLGG', 'LGGLLG', 'LGGGLL', 'LGLGLG', 'LGLGGL', 'LGGLGL'];
const BLANK = '0000000';

/** Returns 95 modules ("1" = bar). Digits not typed yet are left blank. */
export function ean13Modules(input) {
  const d = input.slice(0, 13).split('').map(Number);
  const parity = d[0] !== undefined ? PARITY[d[0]] : PARITY[0];
  let s = '101';
  for (let i = 1; i <= 6; i++) {
    s += d[i] === undefined ? BLANK : (parity[i - 1] === 'L' ? L : G)[d[i]];
  }
  s += '01010';
  for (let i = 7; i <= 12; i++) s += d[i] === undefined ? BLANK : R[d[i]];
  s += '101';
  return s;
}

/** Groups modules into bars: [{ x, width, guard }] */
export function ean13Bars(input) {
  const modules = ean13Modules(input);
  const isGuard = (i) => i < 3 || (i >= 45 && i < 50) || i >= 92;
  const bars = [];
  for (let i = 0; i < modules.length; i++) {
    if (modules[i] !== '1') continue;
    const start = i;
    while (modules[i + 1] === '1' && isGuard(i + 1) === isGuard(start)) i++;
    bars.push({ x: start, width: i - start + 1, guard: isGuard(start) });
  }
  return bars;
}

/** true / false for 13-digit codes, null otherwise */
export function ean13CheckDigitOk(code) {
  if (!/^\d{13}$/.test(code)) return null;
  const sum = code
    .slice(0, 12)
    .split('')
    .reduce((acc, ch, i) => acc + Number(ch) * (i % 2 === 0 ? 1 : 3), 0);
  return (10 - (sum % 10)) % 10 === Number(code[12]);
}
