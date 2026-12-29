import type { RoomId, Treat } from './types.ts';

/** What there is to drink and eat in each place: "Sip your ..." and "Have ...". The things themselves are in client/src/scene/table.ts. */
export const TREATS: Record<RoomId, Record<Treat, string>> = {
  cabin: { sip: 'hot cocoa', bite: 'a cookie' },
  baithak: { sip: 'masala chai', bite: 'a laddoo' },
  hostel: { sip: 'coffee', bite: 'some pizza' },
  attic: { sip: 'hot chocolate', bite: 'some popcorn' },
  tatami: { sip: 'green tea', bite: 'an orange' },
  balcony: { sip: 'cutting chai', bite: 'a pakora' },
  sakura: { sip: 'green tea', bite: 'some dango' },
  playground: { sip: 'lemonade', bite: 'a cupcake' },
  beach: { sip: 'coconut water', bite: 'some corn' },
  rooftop: { sip: 'kulhad chai', bite: 'a samosa' },
  grandparents: { sip: 'badam milk', bite: 'a nankhatai' },
  camp: { sip: 'campfire tea', bite: 'a toasted marshmallow' },
};
