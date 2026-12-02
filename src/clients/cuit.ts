const WEIGHTS = [5, 4, 3, 2, 7, 6, 5, 4, 3, 2];

// Checks the modulo 11 check digit of a CUIT given as 11 digits.
export function isValidCuit(digits: string): boolean {
  if (!/^[0-9]{11}$/.test(digits)) return false;

  const sum = WEIGHTS.reduce(
    (total, weight, i) => total + weight * +digits[i],
    0,
  );
  const expected = 11 - (sum % 11);
  // 11 maps to 0; 10 has no single-digit check digit, so no CUIT can carry it.
  if (expected === 10) return false;

  return +digits[10] === expected % 11;
}

// 20123456786 -> 20-12345678-6, the way a CUIT is written.
export function formatCuit(digits: string): string {
  return `${digits.slice(0, 2)}-${digits.slice(2, 10)}-${digits.slice(10)}`;
}
