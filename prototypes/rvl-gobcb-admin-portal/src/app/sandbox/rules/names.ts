// GOBCB sandbox — readable default names for the rows created from SVG keys.
// SANDBOX-ONLY file. No Angular, no DOM: safe to lift into real code.
//
// The backend creates gallery/block/level rows with a blank Name and only the SvgKey.
// These helpers turn a key such as "internationalloungesouth_hi_upper" into a sensible
// starting name ("International Lounge South" / "HI" / "Upper") for seeded venues.

/** Vocabulary of the venue maps, keyed lower-case; the value is how it should read. */
const WORDS: Record<string, string> = {
  international: 'International', gallery: 'Gallery', lounge: 'Lounge', corporate: 'Corporate', block: 'Block',
  south: 'South', north: 'North', nothern: 'Northern', eastern: 'Eastern', east: 'East', western: 'Western', west: 'West',
  club: 'Club', house: 'House', zero: 'Zero', waste: 'Waste', zone: 'Zone', grand: 'Grand', stand: 'Stand',
  shaheed: 'Shaheed', abu: 'Abu', sayed: 'Sayed', srabon: 'Srabon', turab: 'Turab', saheed: 'Saheed',
  mushtaq: 'Mushtaq', jewel: 'Jewel', director: 'Director', enclosures: 'Enclosures', enclosure: 'Enclosure',
  roof: 'Roof', top: 'Top', pavillion: 'Pavilion', pavilion: 'Pavilion', building: 'Building',
  green: 'Green', hill: 'Hill', area: 'Area', upper: 'Upper', lower: 'Lower', default: 'Default', side: 'Side', floor: 'Floor',
};

/** Tokens the word list cannot split on its own. */
const SPECIAL_TOKENS: Record<string, string> = { a1toe1: 'A1 to E1' };

const splitCamel = (token: string): string[] => token.split(/(?<=[a-z0-9])(?=[A-Z])/).filter(Boolean);

function readToken(token: string): string[] {
  const lower = token.toLowerCase();
  if (SPECIAL_TOKENS[lower]) return [SPECIAL_TOKENS[lower]];
  if (WORDS[lower]) return [WORDS[lower]];
  // A run of lowercase words glued together: take the longest known word each time.
  const words: string[] = [];
  let rest = lower;
  while (rest) {
    let size = rest.length;
    while (size > 0 && !WORDS[rest.slice(0, size)]) size--;
    if (size === 0) break;
    words.push(WORDS[rest.slice(0, size)]);
    rest = rest.slice(size);
  }
  if (words.length && !rest) return words;
  return [token.charAt(0).toUpperCase() + token.slice(1)];
}

/** "clubhousezerowastezone" / "grandStandEast" → "Club House Zero Waste Zone" / "Grand Stand East". */
export function wordsFromKey(key: string): string {
  return splitCamel(key.trim())
    .flatMap(readToken)
    .join(' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Gallery key "southerngallery" → "Southern Gallery". */
export const galleryName = (svgKey: string): string => wordsFromKey(svgKey.split('_')[0]);

/** Block letter runs read as block letters ("hi" → "HI"); anything else as words. */
export const blockName = (svgKey: string): string => {
  const part = svgKey.split('_')[1] ?? svgKey;
  return /^[a-z]{1,4}$/i.test(part) ? part.toUpperCase() : wordsFromKey(part);
};

/** "…_upper" → "Upper"; a level that is the whole block has no upper/lower, so "Default". */
export const levelName = (svgKey: string): string => {
  const parts = svgKey.split('_');
  return parts.length >= 3 ? wordsFromKey(parts[2]) : 'Default';
};
