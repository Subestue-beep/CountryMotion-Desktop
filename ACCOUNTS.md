# Country Motion accounts

When the app opens you get **Sign in / Create account** with email + username + password
(Google sign-in has been removed). Usernames are 3-20 letters, numbers or underscores, and can't be taken twice
(not even with different capital letters). While typing, the app says whether a name is free and offers
free alternatives if it isn't. Saved animations belong to the account that made them.

There are two modes. The app picks one from a setting near the top of `app/index.html`:

    <script>window.CM_CONFIG=window.CM_CONFIG||{apiUrl:""};</script>

| Mode | When | Usernames are unique... |
|---|---|---|
| **This computer only** | `apiUrl` is empty (default) | only among accounts on this computer |
| **Country Motion server** | `apiUrl` is set | for everybody, everywhere |

"This computer only" is a convenience, not security: anyone who can use the PC can open the browser's
storage. Use the server for real accounts.

## 1. Run the server

Needs Node 18+ and nothing else (no `npm install`).

    cd server
    node server.js                      # http://localhost:8787

To try it: set `apiUrl:"http://localhost:8787"` in `app/index.html` and start the app.
Accounts are kept in `server/data/users.json` (passwords are scrypt-hashed, never stored as text).

### Putting it online
Host it anywhere that runs Node (Render, Fly.io, Railway, a VPS...) **behind HTTPS** and give it a
persistent disk for `DATA_FILE`. Passwords travel to this server, so never use plain http on the internet.

| Variable | Meaning |
|---|---|
| `PORT` | default 8787 |
| `DATA_FILE` | where accounts are stored (put it on the persistent disk) |
| `ALLOW_ORIGIN` | default `*` |

Then set `apiUrl:"https://your-server.example.com"` in `app/index.html`.

## Not included yet
- Password reset and email verification (these need an email service such as Resend/SendGrid).
- Account deletion / change username / change password screens.
- Cloud saves: animations still save on the device, filtered per account.
