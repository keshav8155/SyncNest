# SyncNest

**No signal? No problem.**

SyncNest is a small offline-first app for keeping data in sync between phones and a PC without any internet or cloud. You add and edit cards on your phone whether or not you're connected. When your phone and the PC are on the same Wi-Fi (a hotspot works fine), they sync with each other directly.

We built it for places where connectivity is patchy or missing: villages, field work, campuses with bad Wi-Fi, areas hit by a disaster. In those places a cloud-based app just stops working, and we wanted something that keeps working anyway.

Built by team byteX

## How it works

The setup is hub-and-spoke. One PC runs the hub, and every phone syncs with it.

```
   Phone A ---\
               \
   Phone B ----- PC Hub (Node + Express) ---- Web dashboard
               /
   Phone C ---/
```

- Each phone keeps its own copy of the data in a local SQLite database, so the app is fully usable with no connection.
- Every card is marked **Synced** or **Pending**. Anything you change offline stays Pending until the next sync.
- When a phone reaches the hub, it pushes its pending changes and pulls whatever it missed. The hub is the meeting point, so phones never need to find each other.
- If two people edit the same card, the **latest edit wins** (last-write-wins, by timestamp).

Nothing leaves your local network. There is no account, no server in the cloud, and no third-party service involved.

## What it can do right now

- Create, edit and pin cards with a priority (and a status of To do, Doing or Done)
- Search, and filter by status
- Work completely offline, with a Synced/Pending label on each card
- Manual sync, plus auto-sync every 2 seconds with a switch to turn it off
- Soft delete: deleted cards are hidden, not destroyed, and can be restored from *Recently deleted*
- Version history on the phone: the newest edit shows, and older versions can still be viewed
- A web dashboard on the PC to see and edit the same cards

## Tech stack

| Part | What we used |

| Mobile app | React Native with Expo |
| Local storage on the phone | expo-sqlite |
| Hub server | Node.js and Express |
| Dashboard | Plain HTML, CSS and JavaScript, served by the hub |
| Conflict handling | Last-write-wins |

## Running it

You need Node.js on the PC, and the Expo Go app (or a built APK) on the phone. The PC and phone must be on the same network.

**1. Start the hub**

```bash
cd server
npm install
node server.js
```

The hub starts on port 3000. Find your PC's local IP address (for example `192.168.x.x`); you'll need it for the phone. The dashboard opens at `http://<your-pc-ip>:3000`.

**2. Start the mobile app**

```bash
cd mobile
npm install
npx expo start
```

Open the app on your phone and enter the hub address (`<your-pc-ip>:3000`). Add a card on the phone and watch it show up on the dashboard.

If the phone can't reach the hub, it's almost always a firewall on the PC blocking port 3000, or the two devices being on different networks.

## Project layout

```
mobile/        React Native app (App.js, db.js, theme.js)
server/        Hub server (server.js, sync-core.js)
```

`db.js` handles everything on the phone's SQLite database, and `sync-core.js` holds the merge logic on the hub.

## Not done yet

- Direct phone-to-phone sync over Bluetooth or Wi-Fi Direct, with no PC in the middle

## Known limitations

- The hub has to be on the same local network as the phones. It's a prototype, so there's no encryption or authentication between the app and the hub yet.
- Last-write-wins means that if two people edit the same card at nearly the same moment, one of the edits gets replaced (it's still kept in version history on that phone).
- Sync relies on the phones' clocks being roughly correct.
