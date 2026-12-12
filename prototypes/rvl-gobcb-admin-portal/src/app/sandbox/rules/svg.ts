// GOBCB sandbox — SVG key → venue layout, per the Stadium SVG Creation Guide.
// SANDBOX-ONLY file. No Angular, no DOM: safe to lift into real code.
//
// Keys name elements inside the venue's SVG map:
//   gallery_block_level          northGallery_blockA_upperLevel
//   gallery_block                northGallery_blockA          (no upper/lower level)
//   gallery_block_level_seat     northGallery_blockA_rowB_seat12
// Each key becomes a Gallery → Block → Level row; seats fold into their level.

/** Elements that can be a venue region. Ids on clipPath/defs/gradients are tooling artifacts. */
export const SVG_SHAPE_TAGS = new Set(['path', 'rect', 'circle', 'ellipse', 'polygon', 'polyline', 'line', 'g']);

/** Unique ids of shape elements in document order. */
export function extractSvgIds(svgText: string): string[] {
  const ids: string[] = [];
  const tag = /<([a-zA-Z][\w:-]*)\b([^<>]*)>/g;
  let match: RegExpExecArray | null;
  while ((match = tag.exec(svgText))) {
    if (!SVG_SHAPE_TAGS.has(match[1].toLowerCase())) continue;
    const id = /\sid\s*=\s*(?:"([^"]*)"|'([^']*)')/.exec(match[2]);
    if (!id) continue;
    const value = (id[1] ?? id[2] ?? '').trim();
    if (value && !ids.includes(value)) ids.push(value);
  }
  return ids;
}

/** Keys sent by the upload form, reduced to the real shape ids when the SVG text is known. */
export function svgKeysFromUpload(keys: unknown, svgText: string): string[] {
  if (svgText) return extractSvgIds(svgText);
  const unique: string[] = [];
  for (const key of (Array.isArray(keys) ? keys : [keys]) as string[]) {
    if (key && key.trim() && !unique.includes(key.trim())) unique.push(key.trim());
  }
  return unique;
}

export interface LayoutLevel {
  svgKey: string;
  seats: string[];
}

export interface LayoutBlock {
  svgKey: string;
  levels: LayoutLevel[];
}

export interface LayoutGallery {
  svgKey: string;
  blocks: LayoutBlock[];
}

/**
 * Mirrors the backend's key splitting (VenueManager.SplitSvgKeys):
 * 1 part → gallery = block = level; 2 parts → block = level; 3 parts → block = first two,
 * level = the whole key. A 4th part (the guide's seat name) folds into the level's seats.
 */
export function svgKeysToLayout(keys: string[]): LayoutGallery[] {
  const galleries: LayoutGallery[] = [];
  for (const key of keys) {
    const parts = key.split('_');
    const galleryKey = parts[0];
    const blockKey = parts.length === 1 ? parts[0] : `${parts[0]}_${parts[1]}`;
    const levelKey = parts.length <= 3 ? key : parts.slice(0, 3).join('_');

    let gallery = galleries.find(g => g.svgKey.toLowerCase() === galleryKey.toLowerCase());
    if (!gallery) {
      gallery = { svgKey: galleryKey, blocks: [] };
      galleries.push(gallery);
    }
    let block = gallery.blocks.find(b => b.svgKey.toLowerCase() === blockKey.toLowerCase());
    if (!block) {
      block = { svgKey: blockKey, levels: [] };
      gallery.blocks.push(block);
    }
    let level = block.levels.find(l => l.svgKey.toLowerCase() === levelKey.toLowerCase());
    if (!level) {
      level = { svgKey: levelKey, seats: [] };
      block.levels.push(level);
    }
    if (parts.length >= 4 && !level.seats.includes(parts[3])) level.seats.push(parts[3]);
  }
  return galleries;
}

/**
 * Does the SVG element `elementId` belong to the node with `svgKey`?
 * A node's own element matches exactly; its children match by the "_" naming convention.
 */
export function svgKeyMatches(svgKey: string, elementId: string): boolean {
  const key = svgKey.trim().toLowerCase();
  if (!key) return false;
  const id = elementId.toLowerCase();
  return id === key || id.startsWith(`${key}_`);
}
