import type { DmcColor } from '../types/tatreez';

// Kept in sync with scripts/build_matrices.py
export const DMC_COLORS: DmcColor[] = [
  // Reds & Crimsons
  { code: '321', name: 'Christmas Red', hex: '#C72B3B', group: 'Reds' },
  { code: '666', name: 'Bright Red', hex: '#E31D42', group: 'Reds' },
  { code: '817', name: 'Coral Red V Dk', hex: '#BB051F', group: 'Reds' },
  { code: '498', name: 'Christmas Red Dk', hex: '#A7132B', group: 'Reds' },
  { code: '816', name: 'Garnet', hex: '#970B23', group: 'Reds' },
  { code: '815', name: 'Garnet Med', hex: '#87071F', group: 'Reds' },
  { code: '814', name: 'Garnet Dk', hex: '#7B0D23', group: 'Reds' },
  { code: '304', name: 'Christmas Red Med', hex: '#B71F33', group: 'Reds' },
  { code: '347', name: 'Salmon V Dk', hex: '#BF2D2D', group: 'Reds' },
  { code: '349', name: 'Coral Dk', hex: '#D21035', group: 'Reds' },
  { code: '350', name: 'Coral Med', hex: '#E04848', group: 'Reds' },
  { code: '351', name: 'Coral', hex: '#E96A67', group: 'Reds' },
  { code: '3705', name: 'Melon Dk', hex: '#E05752', group: 'Reds' },
  { code: '3801', name: 'Melon V Dk', hex: '#E74967', group: 'Reds' },
  { code: '902', name: 'Garnet V Dk', hex: '#822637', group: 'Reds' },
  { code: '3685', name: 'Mauve V Dk', hex: '#881531', group: 'Reds' },
  // Pinks & Magentas
  { code: '600', name: 'Cranberry V Dk', hex: '#CD2F63', group: 'Magentas' },
  { code: '601', name: 'Cranberry Dk', hex: '#D1286A', group: 'Magentas' },
  { code: '602', name: 'Cranberry Med', hex: '#E24874', group: 'Magentas' },
  { code: '603', name: 'Cranberry', hex: '#FFA4BE', group: 'Magentas' },
  { code: '604', name: 'Cranberry Lt', hex: '#FFB0BE', group: 'Magentas' },
  { code: '3803', name: 'Mauve Dk', hex: '#AB3357', group: 'Magentas' },
  { code: '3804', name: 'Cyclamen Pink Dk', hex: '#E02876', group: 'Magentas' },
  { code: '3805', name: 'Cyclamen Pink', hex: '#F3478B', group: 'Magentas' },
  { code: '3607', name: 'Plum Lt', hex: '#C54989', group: 'Magentas' },
  { code: '718', name: 'Plum', hex: '#9C2462', group: 'Magentas' },
  { code: '915', name: 'Plum Dk', hex: '#820043', group: 'Magentas' },
  { code: '917', name: 'Plum Med', hex: '#9B1359', group: 'Magentas' },
  { code: '335', name: 'Rose', hex: '#EE546E', group: 'Magentas' },
  { code: '899', name: 'Rose Med', hex: '#F27688', group: 'Magentas' },
  { code: '3731', name: 'Dusty Rose V Dk', hex: '#DA6783', group: 'Magentas' },
  { code: '223', name: 'Shell Pink Lt', hex: '#CC847C', group: 'Magentas' },
  { code: '3721', name: 'Shell Pink Dk', hex: '#A14B51', group: 'Magentas' },
  // Oranges, Rusts & Terracottas
  { code: '900', name: 'Burnt Orange Dk', hex: '#D15807', group: 'Oranges' },
  { code: '946', name: 'Burnt Orange Med', hex: '#EB6307', group: 'Oranges' },
  { code: '947', name: 'Burnt Orange', hex: '#FF7B4D', group: 'Oranges' },
  { code: '970', name: 'Pumpkin Lt', hex: '#F78B13', group: 'Oranges' },
  { code: '971', name: 'Pumpkin', hex: '#F67F00', group: 'Oranges' },
  { code: '740', name: 'Tangerine', hex: '#FF8B00', group: 'Oranges' },
  { code: '741', name: 'Tangerine Med', hex: '#FFA32B', group: 'Oranges' },
  { code: '720', name: 'Orange Spice Dk', hex: '#E55C1F', group: 'Oranges' },
  { code: '721', name: 'Orange Spice Med', hex: '#F27842', group: 'Oranges' },
  { code: '920', name: 'Copper Med', hex: '#AC5414', group: 'Oranges' },
  { code: '919', name: 'Red Copper', hex: '#A64510', group: 'Oranges' },
  { code: '918', name: 'Red Copper Dk', hex: '#82340A', group: 'Oranges' },
  { code: '3776', name: 'Mahogany Lt', hex: '#CF7939', group: 'Oranges' },
  { code: '3853', name: 'Autumn Gold Dk', hex: '#F29746', group: 'Oranges' },
  { code: '3857', name: 'Rosewood Dk', hex: '#68251A', group: 'Oranges' },
  // Golds & Yellows
  { code: '725', name: 'Topaz Med Lt', hex: '#FFC840', group: 'Golds' },
  { code: '726', name: 'Topaz Lt', hex: '#FDD755', group: 'Golds' },
  { code: '729', name: 'Old Gold Med', hex: '#D0A53E', group: 'Golds' },
  { code: '680', name: 'Old Gold Dk', hex: '#BC8D0E', group: 'Golds' },
  { code: '782', name: 'Topaz Dk', hex: '#AE7720', group: 'Golds' },
  { code: '783', name: 'Topaz Med', hex: '#CE9124', group: 'Golds' },
  { code: '3820', name: 'Straw Dk', hex: '#DFB65F', group: 'Golds' },
  { code: '3821', name: 'Straw', hex: '#F3CE75', group: 'Golds' },
  { code: '972', name: 'Canary Deep', hex: '#FFB515', group: 'Golds' },
  { code: '307', name: 'Lemon', hex: '#FDED54', group: 'Golds' },
  { code: '444', name: 'Lemon Dk', hex: '#FFD600', group: 'Golds' },
  { code: '676', name: 'Old Gold Lt', hex: '#E5CE97', group: 'Golds' },
  // Greens & Olives
  { code: '699', name: 'Green', hex: '#056517', group: 'Greens' },
  { code: '700', name: 'Green Bright', hex: '#07731B', group: 'Greens' },
  { code: '701', name: 'Green Lt', hex: '#3F8F29', group: 'Greens' },
  { code: '702', name: 'Kelly Green', hex: '#47A72F', group: 'Greens' },
  { code: '905', name: 'Parrot Green Dk', hex: '#628A28', group: 'Greens' },
  { code: '906', name: 'Parrot Green Med', hex: '#7FB335', group: 'Greens' },
  { code: '911', name: 'Emerald Green Med', hex: '#189065', group: 'Greens' },
  { code: '912', name: 'Emerald Green Lt', hex: '#1B9D6B', group: 'Greens' },
  { code: '909', name: 'Emerald Green V Dk', hex: '#156F49', group: 'Greens' },
  { code: '3345', name: 'Hunter Green Dk', hex: '#1B5915', group: 'Greens' },
  { code: '3346', name: 'Hunter Green', hex: '#406A3A', group: 'Greens' },
  { code: '3347', name: 'Yellow Green Med', hex: '#71935C', group: 'Greens' },
  { code: '936', name: 'Avocado Green V Dk', hex: '#4C5826', group: 'Greens' },
  { code: '937', name: 'Avocado Green Med', hex: '#627133', group: 'Greens' },
  { code: '3363', name: 'Pine Green Med', hex: '#728256', group: 'Greens' },
  { code: '3814', name: 'Aquamarine', hex: '#508B7D', group: 'Greens' },
  { code: '3812', name: 'Seagreen V Dk', hex: '#2F8C84', group: 'Greens' },
  { code: '958', name: 'Seagreen Dk', hex: '#3EB6A1', group: 'Greens' },
  { code: '3850', name: 'Bright Green Dk', hex: '#378477', group: 'Greens' },
  { code: '500', name: 'Blue Green V Dk', hex: '#044D33', group: 'Greens' },
  // Blues, Teals & Indigos
  { code: '823', name: 'Navy Blue Dk', hex: '#213063', group: 'Blues' },
  { code: '939', name: 'Navy Blue V Dk', hex: '#1B2853', group: 'Blues' },
  { code: '336', name: 'Navy Blue', hex: '#253B73', group: 'Blues' },
  { code: '820', name: 'Royal Blue V Dk', hex: '#13367A', group: 'Blues' },
  { code: '796', name: 'Royal Blue Dk', hex: '#11416D', group: 'Blues' },
  { code: '797', name: 'Royal Blue', hex: '#13477D', group: 'Blues' },
  { code: '798', name: 'Delft Blue Dk', hex: '#466A8E', group: 'Blues' },
  { code: '809', name: 'Delft Blue', hex: '#94A8C6', group: 'Blues' },
  { code: '825', name: 'Blue Dk', hex: '#4781A5', group: 'Blues' },
  { code: '826', name: 'Blue Med', hex: '#6B9EBF', group: 'Blues' },
  { code: '995', name: 'Electric Blue Dk', hex: '#2696B6', group: 'Blues' },
  { code: '996', name: 'Electric Blue Med', hex: '#30C2EC', group: 'Blues' },
  { code: '3843', name: 'Electric Blue', hex: '#14AAD0', group: 'Blues' },
  { code: '3844', name: 'Bright Turquoise Dk', hex: '#12AEBA', group: 'Blues' },
  { code: '3842', name: 'Wedgewood V Dk', hex: '#32667C', group: 'Blues' },
  { code: '311', name: 'Navy Blue Med', hex: '#1C5066', group: 'Blues' },
  { code: '3760', name: 'Wedgewood Med', hex: '#3E85A2', group: 'Blues' },
  // Purples & Violets
  { code: '550', name: 'Violet V Dk', hex: '#5C184E', group: 'Purples' },
  { code: '552', name: 'Violet Med', hex: '#803A6B', group: 'Purples' },
  { code: '553', name: 'Violet', hex: '#A3638B', group: 'Purples' },
  { code: '3837', name: 'Lavender Ult Dk', hex: '#6C3A6E', group: 'Purples' },
  { code: '327', name: 'Violet Dk', hex: '#633666', group: 'Purples' },
  { code: '333', name: 'Blue Violet V Dk', hex: '#5C5478', group: 'Purples' },
  { code: '791', name: 'Cornflower Blue V Dk', hex: '#464563', group: 'Purples' },
  { code: '208', name: 'Lavender V Dk', hex: '#835B8B', group: 'Purples' },
  { code: '209', name: 'Lavender Dk', hex: '#A37BA7', group: 'Purples' },
  // Neutrals & Earths
  { code: '310', name: 'Black', hex: '#0B0B0B', group: 'Neutrals' },
  { code: '3799', name: 'Pewter Gray V Dk', hex: '#424242', group: 'Neutrals' },
  { code: '413', name: 'Pewter Gray Dk', hex: '#565656', group: 'Neutrals' },
  { code: '317', name: 'Pewter Gray', hex: '#6C6C6C', group: 'Neutrals' },
  { code: '414', name: 'Steel Gray Dk', hex: '#8C8C8C', group: 'Neutrals' },
  { code: '318', name: 'Steel Gray Lt', hex: '#ABABAB', group: 'Neutrals' },
  { code: '762', name: 'Pearl Gray V Lt', hex: '#ECECEC', group: 'Neutrals' },
  { code: '3371', name: 'Black Brown', hex: '#1E1108', group: 'Neutrals' },
  { code: '898', name: 'Coffee Brown V Dk', hex: '#492A13', group: 'Neutrals' },
  { code: '801', name: 'Coffee Brown Dk', hex: '#653919', group: 'Neutrals' },
  { code: '434', name: 'Brown Lt', hex: '#985E33', group: 'Neutrals' },
  { code: '435', name: 'Brown V Lt', hex: '#B87748', group: 'Neutrals' },
  { code: '436', name: 'Tan', hex: '#CB9051', group: 'Neutrals' },
  { code: '738', name: 'Tan V Lt', hex: '#ECCC9E', group: 'Neutrals' },
  { code: '3865', name: 'Winter White', hex: '#F9F7F1', group: 'Neutrals' },
  { code: '746', name: 'Off White', hex: '#FCFCEE', group: 'Neutrals' },
  { code: 'ECRU', name: 'Ecru', hex: '#F0EADA', group: 'Neutrals' },
  { code: 'B5200', name: 'Snow White', hex: '#FFFFFF', group: 'Neutrals' },
];

export const CURATED_TATREEZ_DMC = [
  '321', '817', '498', '814', '600', '915', '900', '720', '919', '783', '680',
  '729', '936', '3346', '909', '3812', '823', '336', '797', '311', '550', '310',
  '3371', '434', 'ECRU', '3865',
].map((code) => DMC_COLORS.find((c) => c.code === code)!).filter(Boolean);

export function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const full = clean.length === 3
    ? clean.split('').map((ch) => ch + ch).join('')
    : clean.padEnd(6, '0');
  return [
    parseInt(full.slice(0, 2), 16) || 0,
    parseInt(full.slice(2, 4), 16) || 0,
    parseInt(full.slice(4, 6), 16) || 0,
  ];
}

export function findClosestDmc(hex: string): DmcColor {
  const [r, g, b] = hexToRgb(hex);
  let best = DMC_COLORS[0];
  let bestDist = Infinity;
  for (const c of DMC_COLORS) {
    const [cr, cg, cb] = hexToRgb(c.hex);
    const rm = (cr + r) * 0.5;
    const dr = cr - r;
    const dg = cg - g;
    const db = cb - b;
    const d = (2 + rm / 256) * dr * dr + 4 * dg * dg + (2 + (255 - rm) / 256) * db * db;
    if (d < bestDist) {
      bestDist = d;
      best = c;
    }
  }
  return best;
}

export function estimateSkeinMeters(stitchCount: number, aidaCount = 14): number {
  if (stitchCount <= 0) return 0;
  // Normalize 28ct evenweave stitched over 2 threads to 14ct effective count
  const effective = aidaCount === 28 ? 14 : aidaCount;
  // Approximate 2-strand DMC thread consumption per full cross-stitch (meters)
  const cmPerStitch = effective <= 11 ? 1.55 : effective <= 14 ? 1.32 : effective <= 16 ? 1.15 : effective <= 18 ? 1.02 : 0.9;
  return Math.max(0.1, Number(((stitchCount * cmPerStitch) / 100).toFixed(2)));
}

export function workingMetersPerSkein(strands = 2): number {
  // Standard 8m, 6-strand DMC skein yields 8 * (6 / strands) meters of working thread
  const safeStrands = Math.max(1, Math.min(6, strands));
  return Number((8 * (6 / safeStrands)).toFixed(1));
}

export function estimateSkeins(stitchCount: number, aidaCount = 14, strands = 2): number {
  if (stitchCount <= 0) return 0;
  const workingMeters = estimateSkeinMeters(stitchCount, aidaCount);
  const perSkein = workingMetersPerSkein(strands);
  return Math.max(1, Math.ceil(workingMeters / perSkein));
}

export function computePhysicalCm(cols: number, rows: number, aidaCount = 14): { wCm: number; hCm: number; wIn: number; hIn: number } {
  const effective = aidaCount === 28 ? 14 : aidaCount; // 28ct stitched over 2 = 14ct
  const wIn = cols / effective;
  const hIn = rows / effective;
  return {
    wCm: Number((wIn * 2.54).toFixed(1)),
    hCm: Number((hIn * 2.54).toFixed(1)),
    wIn: Number(wIn.toFixed(1)),
    hIn: Number(hIn.toFixed(1)),
  };
}

export function estimateHours(stitchCount: number): number {
  if (stitchCount <= 0) return 0;
  // ~180 cross-stitches per hour average for hand embroidery
  return Math.max(0.2, Number((stitchCount / 180).toFixed(1)));
}
