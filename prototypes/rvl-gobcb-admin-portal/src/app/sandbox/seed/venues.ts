// GOBCB sandbox — seed: the three international venues, built from their real SVG maps.
// SANDBOX-ONLY file: none of this exists in the real portal.
//
// Each venue's Gallery → Block → Level rows come from the ids in its SVG map, through
// the same rule as a venue created in the app; the specs below only name the rows and
// give the levels capacities (illustrative figures), some with seat numbers.

import { SandboxDb } from '../db';
import { CHITTAGONG_SVG, MIRPUR_SVG, SYLHET_SVG } from './venue-svg';
import { applyLayout, GallerySpec, svgDataUrl } from '../handlers/venue';
import { extractSvgIds, svgKeysToLayout } from '../rules/svg';

const COLORS = ['#1565C0', '#2E7D32', '#EF6C00', '#6A1B9A', '#00838F', '#AD1457', '#3949AB', '#6D4C41', '#546E7A', '#9E9D24', '#D84315', '#283593'];
const CAPACITY_ONLY = (capacity: number): GallerySpec => ({ capacity });
const SEATED = (rows: number, perRow: number): { seats: { rows: number; perRow: number } } => ({ seats: { rows, perRow } });

interface SeedVenue {
  id: number;
  name: string;
  shortName: string;
  location: string;
  svg: string;
  specs: Record<string, GallerySpec>;
}

const VENUES: SeedVenue[] = [
  {
    id: 1,
    name: 'Mirpur Cricket Stadium',
    shortName: 'MCS',
    location: 'Mirpur, Dhaka',
    svg: MIRPUR_SVG,
    specs: {
      grandstand: {
        name: 'Grand Stand',
        levels: {
          grandstand_default_upper: { name: 'Upper', ...SEATED(10, 120) },
          grandstand_default_lower: { name: 'Lower', ...SEATED(15, 120) },
        },
      },
      notherngallery: { name: 'Northern Gallery', ...CAPACITY_ONLY(3500) },
      easterngallery: { name: 'Eastern Gallery', ...CAPACITY_ONLY(3200) },
      southerngallery: { name: 'Southern Gallery', ...CAPACITY_ONLY(3200) },
      internationalgallerynorth: { name: 'International Gallery North', levels: { internationalgallerynorth_cd_lower: { name: 'Lower', ...SEATED(9, 100) } } },
      internationalgallerysouth: { name: 'International Gallery South', levels: { internationalgallerysouth_hi_lower: { name: 'Lower', ...SEATED(9, 100) } } },
      internationalloungenorth: { name: 'International Lounge North', levels: { internationalloungenorth_cd_upper: { name: 'Upper', ...SEATED(4, 100) } } },
      internationalloungesouth: { name: 'International Lounge South', levels: { internationalloungesouth_hi_upper: { name: 'Upper', ...SEATED(4, 100) } } },
      clubhousenorth: { name: 'Club House North', ...CAPACITY_ONLY(600) },
      clubhousesouth: { name: 'Club House South', ...CAPACITY_ONLY(600) },
      clubhousezerowastezone: { name: 'Club House Zero Waste Zone', ...CAPACITY_ONLY(300) },
    },
  },
  {
    id: 2,
    name: 'Zahur Ahmed Chowdhury Stadium',
    shortName: 'ZACS',
    location: 'Chattogram',
    svg: CHITTAGONG_SVG,
    specs: {
      grandStandEast: { name: 'Grand Stand East', ...SEATED(20, 125) },
      grandStandWest: { name: 'Grand Stand West', ...SEATED(20, 125) },
      shaheedAbuSayedStand: { name: 'Shaheed Abu Sayed Stand', ...CAPACITY_ONLY(3000) },
      easternGallery: { name: 'Eastern Gallery', ...CAPACITY_ONLY(4000) },
      westernGallery: { name: 'Western Gallery', ...CAPACITY_ONLY(4000) },
      clubHouseEast: { name: 'Club House East', ...CAPACITY_ONLY(1500) },
      clubHouseWest: { name: 'Club House West', ...CAPACITY_ONLY(1500) },
      roofTop: { name: 'Roof Top', blocks: { roofTop_east: { name: 'East' }, roofTop_west: { name: 'West' } }, ...CAPACITY_ONLY(1600) },
      zeroWasteZone: { name: 'Zero Waste Zone', ...CAPACITY_ONLY(500) },
    },
  },
  {
    id: 3,
    name: 'Sylhet International Cricket Stadium',
    shortName: 'SICS',
    location: 'Sylhet',
    svg: SYLHET_SVG,
    specs: {
      grandStand: {
        name: 'Grand Stand',
        blocks: {
          grandStand_upperWest: { name: 'Upper West' }, grandStand_lowerWest: { name: 'Lower West' },
          grandStand_upperEast: { name: 'Upper East' }, grandStand_lowerEast: { name: 'Lower East' },
        },
        levels: { grandStand_lowerWest: SEATED(12, 100), grandStand_lowerEast: SEATED(12, 100), grandStand_upperWest: SEATED(8, 100), grandStand_upperEast: SEATED(8, 100) },
      },
      directorEnclosures: { name: 'Director Enclosures', levels: { directorEnclosures_upper: { name: 'Upper', ...SEATED(3, 100) } } },
      clubHouse: { name: 'Club House', levels: { clubHouse_upper_a1toe1: { name: 'A1 to E1', ...SEATED(5, 120) } } },
      shaheedAbuSayedStand: { name: 'Shaheed Abu Sayed Stand', ...CAPACITY_ONLY(4000) },
      turabStand: { name: 'Turab Stand', ...CAPACITY_ONLY(5000) },
      greenHillArea: { name: 'Green Hill Area', ...CAPACITY_ONLY(2000) },
    },
  },
];

/** "Southern Gallery" → "Southern Entry Gate 1". */
const gateName = (galleryName: string, n: number): string => `${galleryName.replace(/ Gallery$/i, '')} Entry Gate ${n}`;

export function seedVenues(db: SandboxDb): void {
  VENUES.forEach((seed, venueIndex) => {
    db.table('venues').insert({
      id: seed.id,
      name: seed.name,
      shortName: seed.shortName,
      location: seed.location,
      type: 'Stadium',
      svgMapImage: svgDataUrl(seed.svg),
      svgText: seed.svg,
      totalCapacity: 0,
      createdAt: '2026-11-10T09:00:00',
      updatedAt: '2026-11-10T09:00:00',
    });
    applyLayout(seed.id, svgKeysToLayout(extractSvgIds(seed.svg)), seed.specs, true);

    // Every level gets two entry gates (the first one active) and two mini-gates.
    db.table('venueGalleries')
      .where(gallery => gallery.venueId === seed.id)
      .forEach((gallery, galleryIndex) => {
        if (!gallery.ticketColor) gallery.ticketColor = COLORS[(venueIndex * 4 + galleryIndex) % COLORS.length];
        db.table('blockLevels')
          .where(level => level.venueGalleryId === gallery.id)
          .forEach(level => {
            const parents = { venueId: seed.id, venueGalleryId: gallery.id, galleryBlockId: level.galleryBlockId, blockLevelId: level.id };
            db.table('entryGates').insertMany([
              { ...parents, name: gateName(gallery.name, 1), isActive: true },
              { ...parents, name: gateName(gallery.name, 2), isActive: false },
            ]);
            db.table('miniGates').insertMany([
              { ...parents, name: 'Turnstile 1', isActive: true },
              { ...parents, name: 'Turnstile 2', isActive: false },
            ]);
          });
      });
  });
}
