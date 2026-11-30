// Trimming a character at the edges without a regular expression: /\/+$/ and /^-+|-+$/ backtrack quadratically on long
// runs of that character inside the text, and these run on request paths and names.
export function trimChar(value: string, char: string, ends: 'end' | 'both' = 'end'): string {
  let end = value.length;
  while (end > 0 && value[end - 1] === char) end--;
  let start = 0;
  if (ends === 'both') while (start < end && value[start] === char) start++;
  return value.slice(start, end);
}
