import { randomInt } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { networkInterfaces } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { Server, type Socket } from 'socket.io';
import { ROOMS } from '../shared/types.ts';
import { previewTags, siteOf, withPreview } from './preview.ts';
import { GameError, Room } from './room.ts';

const PORT = Number(process.env.PORT) || 3000;
const dist = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'dist');

const app = express();
const http = createServer(app);
const io = new Server(http, { maxHttpBufferSize: 50_000, pingInterval: 10_000, pingTimeout: 8_000 });

/** This computer's address on the home Wi-Fi, so an invite made at "localhost" still works for friends nearby. */
function lanAddress() {
  const all = Object.values(networkInterfaces()).flat()
    .filter((n) => n && n.family === 'IPv4' && !n.internal).map((n) => n!.address);
  return all.find((a) => a.startsWith('192.168.')) ?? all.find((a) => a.startsWith('10.')) ?? all[0] ?? null;
}
app.get('/info', (req, res) => {
  const local = req.hostname === 'localhost' || req.hostname === '127.0.0.1';
  if (!local) res.set('Access-Control-Allow-Origin', '*'); // docs/index.html asks this from another address, to see if the game is awake
  res.json({ lan: local ? lanAddress() : null });
});
// The build leaves a Brotli copy beside each script and style sheet, about a quarter of the size to download.
const assets = path.join(dist, 'assets'), forever = 'public, max-age=31536000, immutable';
app.use('/assets', (req, res, next) => {
  const file = path.join(assets, path.basename(req.path));
  if (!/\.(js|css)$/.test(file) || !req.acceptsEncodings('br') || !existsSync(file + '.br')) return next();
  res.set({ 'Content-Encoding': 'br', Vary: 'Accept-Encoding', 'Cache-Control': forever }).type(path.extname(file)).sendFile(file + '.br', { cacheControl: false });
});
app.use(express.static(dist, {
  index: false,
  setHeaders: (res, file) => {
    // Built files have a fingerprint in their name, so they can be kept. The rest must be checked each time.
    res.setHeader('Cache-Control', file.includes(`${path.sep}assets${path.sep}`) ? forever : 'no-cache');
  },
}));
app.use('/assets', (_req, res) => { res.status(404).end(); }); // a file from an older version, not a page
const page = path.join(dist, 'index.html');
let html = '';
app.use((req, res) => {
  html ||= existsSync(page) ? readFileSync(page, 'utf8') : '';
  if (html) {
    const room = rooms.get(/^\/r\/(\w+)$/.exec(req.path)?.[1].toUpperCase() ?? '');
    const host = room?.players.find((p) => p.id === room.hostId);
    const invite = room && host ? { host: host.name, place: ROOMS.find((r) => r.id === room.settings.room)!.name, people: room.players.length, cards: room.settings.game === 'cards' } : null;
    const site = siteOf(req.get('host'), req.get('x-forwarded-proto'), req.protocol);
    // The installed app looks for X-Chits to tell the game's own page from a "waking up" page of the host.
    res.set({ 'Cache-Control': 'no-cache', 'X-Chits': '1' }).type('html').send(withPreview(html, previewTags(site, invite ? req.path : '/', invite)));
  } else res.status(503).send('The game screens are not built yet. Run "npm run build", then start again.');
});

// ---- rooms ----

const rooms = new Map<string, Room>();
const sockets = new Map<string, Socket>(); // player id -> their connection
const LETTERS = 'BCDFGHJKMNPQRSTVWXZ';     // no vowels, no look-alikes

function openRoom() {
  if (rooms.size >= 2000) throw new GameError('The server is full right now. Try again in a few minutes.');
  let code = '';
  do code = Array.from({ length: 5 }, () => LETTERS[randomInt(LETTERS.length)]).join(''); while (rooms.has(code));
  const room: Room = new Room(
    code,
    () => { for (const p of room.players) if (p.connected && !p.isBot) sockets.get(p.id)?.emit('state', room.view(p.id)); },
    (e) => io.to(code).emit('event', e),
  );
  rooms.set(code, room);
  return room;
}

setInterval(() => {
  for (const [code, room] of rooms) {
    if (room.emptySince && Date.now() - room.emptySince > 20 * 60_000) { room.destroy(); rooms.delete(code); }
  }
}, 60_000).unref();

const roomFor = (code: unknown) => {
  const room = rooms.get(String(code ?? '').toUpperCase());
  if (!room) throw new GameError('That room does not exist any more. Check the code, or start a new room.');
  return room;
};

io.on('connection', (socket) => {
  let room: Room | null = null;
  let me = '';
  let budget = 40; // simple flood guard

  const refill = setInterval(() => { budget = Math.min(40, budget + 15); }, 1000);
  const ping = setInterval(() => {
    const sent = Date.now();
    socket.timeout(5000).emit('lag', (err: Error | null) => {
      const p = room?.players.find((x) => x.id === me);
      if (!err && p) p.rtt = Math.min(1500, Date.now() - sent);
    });
  }, 4000);

  const seat = (r: Room, player: { id: string; token: string }) => {
    const old = sockets.get(player.id);
    room = r; me = player.id;
    sockets.set(me, socket);
    socket.join(r.code);
    if (old && old !== socket) { old.emit('replaced'); old.disconnect(true); }
    socket.emit('state', r.view(me));
    return { code: r.code, token: player.token };
  };

  const on = (name: string, fn: (data: any) => object | void) => {
    socket.on(name, (data: unknown, ack?: unknown) => {
      const reply = typeof ack === 'function' ? (ack as (x: object) => void) : () => {};
      if (--budget < 0) return reply({ ok: false, error: 'Slow down a little.' });
      try {
        reply({ ok: true, ...(fn(data ?? {}) ?? {}) });
      } catch (e) {
        if (!(e instanceof GameError)) console.error(e);
        reply({ ok: false, error: e instanceof GameError ? e.message : 'Something went wrong. Try again.' });
      }
    });
  };
  const inRoom = (name: string, fn: (r: Room, data: any) => object | void) => on(name, (d) => {
    if (!room) throw new GameError('You are not in a room.');
    return fn(room, d);
  });
  const free = () => { if (room) throw new GameError('You are already in a room.'); };

  on('create', (d) => {
    free();
    if (!String(d.name ?? '').trim()) throw new GameError('Type your name first.');
    const r = openRoom();
    const host = r.join(d.name, d.mascot, d.wear);
    r.changeSettings(host.id, { room: d.room });
    return seat(r, host);
  });
  on('join', (d) => { free(); const r = roomFor(d.code); return seat(r, r.join(d.name, d.mascot, d.wear)); });
  on('rejoin', (d) => {
    free();
    const r = roomFor(d.code);
    const p = r.rejoin(d.token);
    if (!p) throw new GameError('Your seat is gone. Join again.');
    return seat(r, p);
  });
  // For the join screen: does the room exist, and is a seat of mine waiting in it?
  on('peek', (d) => {
    const r = roomFor(d.code);
    const mine = r.seatFor(d.token);
    return {
      host: r.players.find((p) => p.id === r.hostId)?.name ?? '',
      count: r.players.length,
      room: r.settings.room,
      taken: r.players.filter((p) => p !== mine).map((p) => p.mascot),
      seat: mine && !mine.connected ? mine.name : null,
    };
  });

  inRoom('leave', (r) => { const pid = me; room = null; me = ''; sockets.delete(pid); socket.leave(r.code); r.leave(pid); });
  inRoom('settings', (r, d) => r.changeSettings(me, d));
  inRoom('saveDeck', (r, d) => ({ id: r.saveDeck(me, d) }));
  inRoom('surprise', (r, d) => r.surprise(me, d.what));
  inRoom('deleteDeck', (r, d) => r.deleteDeck(me, String(d.id)));
  inRoom('addBot', (r) => r.addBot(me));
  inRoom('remove', (r, d) => {
    const pid = String(d.id);
    r.remove(me, pid);
    const s = sockets.get(pid);
    if (s) { sockets.delete(pid); s.emit('removed'); s.disconnect(true); }
  });
  inRoom('mascot', (r, d) => r.changeMascot(me, d.id));
  inRoom('wear', (r, d) => r.dressUp(me, d.id));
  inRoom('sit', (r, d) => r.sit(me, d.seat));
  inRoom('start', (r) => r.start(me));
  inRoom('next', (r) => r.next(me));
  inRoom('more', (r) => r.more(me));
  inRoom('end', (r) => r.end(me));
  inRoom('pause', (r) => r.pause(me));
  inRoom('resume', (r) => r.resume(me));
  inRoom('toLobby', (r) => r.toLobby(me));
  inRoom('pick', (r, d) => r.pick(me, d.index));
  inRoom('pass', (r, d) => r.pass(me, String(d.id)));
  inRoom('tap', (r, d) => r.tap(me, d));
  inRoom('card', (r, d) => r.card(me, d));
  inRoom('react', (r, d) => r.react(me, String(d.emoji)));
  inRoom('treat', (r, d) => r.treat(me, d.kind));

  socket.on('disconnect', () => {
    clearInterval(refill); clearInterval(ping);
    if (room && sockets.get(me) === socket) { sockets.delete(me); room.disconnected(me); }
  });
});

http.on('error', (e: NodeJS.ErrnoException) => {
  if (e.code === 'EADDRINUSE') { console.error(`Port ${PORT} is busy. The game may already be running: http://localhost:${PORT}`); process.exit(1); }
  throw e;
});
http.listen(PORT, () => {
  const lan = lanAddress();
  console.log(`\n  Chits is running.\n\n  On this computer:   http://localhost:${PORT}`);
  if (lan) console.log(`  On the same Wi-Fi:  http://${lan}:${PORT}`);
  console.log('\n  Keep this window open while you play. Press Ctrl+C to stop.\n');
});
