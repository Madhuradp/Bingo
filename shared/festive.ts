/**
 * Things to put on your mascot for a festival. Everyone switches their own on or off, at any time.
 * To add one: a line here, its shape in client/src/scene/festive.ts, a picture of every mascot wearing it for each group in
 * client/public/portraits (santa-animals.webp and so on), and its icon in client/public/icons/festive.webp.
 */
export const FESTIVE = [
  { id: 'santa', name: 'Christmas cap' },
  { id: 'antlers', name: 'Reindeer antlers' },
  { id: 'party', name: 'Party hat' },
  { id: 'marigold', name: 'Marigold crown' },
] as const;
export const isFestive = (id: unknown): id is string => FESTIVE.some((f) => f.id === id);
