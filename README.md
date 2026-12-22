# Chits

An online version of the pass-the-chits game, for 3 to 8 friends. Sit around a table in a cozy 3D room, collect a full set, call bingo, and don't be the last to tap.

## Play on your computer

You need [Node.js](https://nodejs.org) 20.19 or newer.

- **Windows:** double-click `start-game.bat`.
- **Anything else:** `npm install`, `npm run build`, `npm start`, then open http://localhost:3000

Friends on the same Wi-Fi can use the invite link shown in the room. If Windows asks about the firewall, allow Node.js on private networks.

To try it alone, add bots, or open the invite link in several tabs. Each tab is its own player.

## Play with friends anywhere

Put the game on a host that runs Node.js and supports WebSockets.

For [Render](https://render.com), `render.yaml` already holds these settings. Every push to the main branch puts the new version online.

- Build command: `npm ci && npm run build`
- Start command: `npm start`
- Run **one** instance. Rooms live in its memory, so restarting it ends any games in progress.

The game reads its port from the `PORT` setting, which most hosts fill in for you.

## Install it as an app

Once the game is hosted on an `https://` address, open it and choose **Install the app** (on the first screen or in the menu). On an iPhone or iPad, use Share, then Add to Home Screen. Browsers don't offer this on a plain Wi-Fi address like `http://192.168.x.x`; on the computer running the game, `http://localhost:3000` works.

The app opens without internet, but playing always needs a connection.

## The ten places to sit

Indoors: Snowed-in cabin, Haveli baithak, Student bedroom, Attic hideout, Winter tatami room.
Outdoors: Monsoon balcony, Cherry blossom tree, Playground, Beach bonfire, Kite rooftop.

The host picks one in the room settings, and it changes for everyone. Each has its own background sound.

- **Look around:** drag the scene (or press Look around) to see through your own character's eyes. Arrow keys work too. Esc or Back to the table returns.
- **Change seats:** tap Sit here on any empty chair before a game, between rounds, or while you are only watching. Chits travel clockwise from chair to chair, so moving changes who you pass to.

If a device struggles with 3D, the picture is simplified by itself. **Use the simple view** in the menu turns 3D off.

## Rules, as built

- There are as many words (or categories) as players, and everyone gets the same number of chits.
- Players pass one chit at a time to the next person. When time runs out, a random chit goes, but not one from a finished set if there's a spare.
- Nobody starts a round with a full set. A different player goes first each round.
- With 5 players, points are 500, 400, 300, 200 and 100. Not tapping in time gets 0. A wrong bingo costs 50.
- Reaction time is measured on each player's own device and checked by the server, so slow internet doesn't cost you a place.
- Someone who arrives while chits are being grabbed is dealt in. Later than that, they sit down, watch, and get chits in the next round.
- If someone drops out, the computer plays for them until they come back. If the host leaves, the next person who joined becomes host.
- Stalemates are not handled yet. The host can use "End game" if a round gets stuck. The number of passes is shown so you can see how long rounds really take.

## Changing things

| What | Where |
|---|---|
| Timers (grabbing, opening, tap window, reconnecting) | `TIMING` at the top of `server/room.ts` |
| Ready-made decks, by topic | `shared/decks.ts` |
| All game rules | `server/room.ts` |
| Early-tap penalty, player and chit limits, reactions | `shared/types.ts` |
| Screens | `client/src` |
| Places | `client/src/scene/rooms`, one file each. Their names are in `shared/types.ts`, their pictures in `client/public/rooms` |
| Characters | `client/src/scene/people.ts` |
| Room sounds | `client/src/sound.ts` |
| App name, icon and colours | `client/public/manifest.webmanifest`, `client/public/icons` |

`npm run dev` runs everything with live reload at http://localhost:5173. `npm test` checks the rules. `npm run check` checks types.
