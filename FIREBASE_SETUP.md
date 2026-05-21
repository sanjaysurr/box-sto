# Firebase Setup

Your app uses **Firebase Realtime Database** at:

`https://stock-19041-default-rtdb.europe-west1.firebasedatabase.app`

## Database structure

```
stock/
  box/     → { id: { companyName, boxSize, type, quantity, note, date } }
  board/   → { id: { companyName, boardType, boardSize, type, quantity, note, date } }
  reel/    → { id: { companyName, reelSize, weightKg, type, quantity, date } }
```

## Required: Realtime Database rules

In [Firebase Console](https://console.firebase.google.com/) → project **stock-19041** → **Realtime Database** → **Rules**, allow read/write (adjust for production later):

```json
{
  "rules": {
    "stock": {
      ".read": true,
      ".write": true
    }
  }
}
```

Click **Publish**. Without this, the app shows "Connection failed".

## Config file

Credentials live in `js/firebase-config.js` (used by all pages).

## Local data migration

On first load, if Firebase is empty, existing browser `localStorage` data is uploaded once, then removed from local storage.

## Run the app

Use a local server (ES modules need HTTP, not `file://`):

```bash
npx serve "d:\box sto"
```

Then open `http://localhost:3000`
