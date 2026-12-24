/** Who you can be at the table. Their 3D shapes are in client/src/scene/mascots.ts, their pictures in client/public/portraits. */
export const MASCOTS = [
  { id: 'tiger', name: 'Tiger', group: 'Animals' },
  { id: 'panda', name: 'Panda', group: 'Animals' },
  { id: 'fox', name: 'Fox', group: 'Animals' },
  { id: 'elephant', name: 'Elephant', group: 'Animals' },
  { id: 'monkey', name: 'Monkey', group: 'Animals' },
  { id: 'owl', name: 'Owl', group: 'Animals' },
  { id: 'penguin', name: 'Penguin', group: 'Animals' },
  { id: 'frog', name: 'Frog', group: 'Animals' },
  { id: 'cat', name: 'Cat', group: 'Animals' },
  { id: 'dog', name: 'Dog', group: 'Animals' },
  { id: 'rabbit', name: 'Rabbit', group: 'Animals' },
  { id: 'koala', name: 'Koala', group: 'Animals' },
  { id: 'lion', name: 'Lion', group: 'Animals' },
  { id: 'peacock', name: 'Peacock', group: 'Animals' },
  { id: 'redpanda', name: 'Red panda', group: 'Animals' },
  { id: 'axolotl', name: 'Axolotl', group: 'Animals' },
  { id: 'hamster', name: 'Hamster', group: 'Animals' },
  { id: 'chick', name: 'Chick', group: 'Animals' },
  { id: 'sheep', name: 'Sheep', group: 'Animals' },
  { id: 'cow', name: 'Cow', group: 'Animals' },
  { id: 'bear', name: 'Bear', group: 'Animals' },
  { id: 'bee', name: 'Bee', group: 'Animals' },
  { id: 'astronaut', name: 'Astronaut', group: 'Characters' },
  { id: 'pirate', name: 'Pirate', group: 'Characters' },
  { id: 'wizard', name: 'Wizard', group: 'Characters' },
  { id: 'ninja', name: 'Ninja', group: 'Characters' },
  { id: 'chef', name: 'Chef', group: 'Characters' },
  { id: 'king', name: 'Maharaja', group: 'Characters' },
  { id: 'alien', name: 'Alien', group: 'Characters' },
  { id: 'dragon', name: 'Dragon', group: 'Characters' },
  { id: 'unicorn', name: 'Unicorn', group: 'Characters' },
  { id: 'ghost', name: 'Ghost', group: 'Characters' },
  { id: 'snowman', name: 'Snowman', group: 'Characters' },
  { id: 'cloud', name: 'Little cloud', group: 'Characters' },
  { id: 'mango', name: 'Mango', group: 'Snack gang' },
  { id: 'samosa', name: 'Samosa', group: 'Snack gang' },
  { id: 'icecream', name: 'Ice cream', group: 'Snack gang' },
  { id: 'cactus', name: 'Cactus', group: 'Snack gang' },
  { id: 'momo', name: 'Momo', group: 'Snack gang' },
  { id: 'chai', name: 'Chai', group: 'Snack gang' },
  { id: 'strawberry', name: 'Strawberry', group: 'Snack gang' },
  { id: 'boba', name: 'Boba tea', group: 'Snack gang' },
  { id: 'asha', name: 'Asha', group: 'People' },
  { id: 'kabir', name: 'Kabir', group: 'People' },
  { id: 'mia', name: 'Mia', group: 'People' },
  { id: 'arjun', name: 'Arjun', group: 'People' },
  { id: 'tara', name: 'Tara', group: 'People' },
  { id: 'zoe', name: 'Zoe', group: 'People' },
  { id: 'leo', name: 'Leo', group: 'People' },
  { id: 'noor', name: 'Noor', group: 'People' },
] as const;
export const MASCOT_GROUPS = ['Animals', 'Characters', 'Snack gang', 'People'] as const;
export const isMascot = (id: unknown): id is string => MASCOTS.some((m) => m.id === id);
/**
 * Everyone in a group shares one picture, five across, in the order of the list above, so a phone fetches a few files instead of fifty-eight.
 * Bots are robots in eight colours: bot0 to bot7. With something festive on (shared/festive.ts), the group has another picture.
 */
export const ACROSS = 5;
export function portrait(id: string, wear = '') {
  const who = MASCOTS.find((m) => m.id === id), group = who ? MASCOTS.filter((m) => m.group === who.group) : null;
  const at = who ? group!.indexOf(who) : Number(id.replace('bot', '')) || 0, rows = Math.ceil((group?.length ?? 8) / ACROSS);
  return { src: `/portraits/${wear && wear + '-'}${(who?.group ?? 'Robots').toLowerCase().replace(' ', '-')}.webp`, x: at % ACROSS, y: Math.floor(at / ACROSS), rows };
}
