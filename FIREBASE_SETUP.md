# Firebase — Fix "Not Working"

## Your database URL (already in the app)

```
https://stock-19041-default-rtdb.europe-west1.firebasedatabase.app
```

This URL is set in `js/firebase-config.js`. **Do not open this link in the browser** — it is an API endpoint, not a website. Opening it may show Google Sign-in or an error. That is normal.

## Why it fails: Permission denied

The database responds but **blocks read/write** until you publish rules.

### Fix (2 minutes)

1. Open **[Firebase Console → Realtime Database → Rules](https://console.firebase.google.com/project/stock-19041/database/stock-19041-default-rtdb/rules)**  
2. Replace all rules with:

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

3. Click **Publish**  
4. Run the app with a local server:

```bash
npx serve "d:\box sto"
```

5. Open `http://localhost:3000` (not `file:///...`)

## Test connection

After publishing rules, this should return `null` or JSON (not "Permission denied"):

```
https://stock-19041-default-rtdb.europe-west1.firebasedatabase.app/stock.json
```

## Data structure

```
stock/
  box/
  board/          ← entries include ply, gsm, shade, quality
  reel/
  boardMeta/
    qualities/    ← autocomplete list for board quality field
```

## Offline mode

If rules are wrong, the app still works using **browser localStorage** and shows **"Offline — update Firebase Rules"**.

## Production security

Later, replace open rules with Firebase Authentication + restricted rules.
