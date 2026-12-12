# Family sharing and voting

Design → **Family: share and vote**. Sign in with Google, then:

- **Share my design with the family** puts your whole design (all looks, finishes, furniture, ceilings, lights, prices) online for the family. Every shared version is also kept in a history that cannot be changed or deleted, so nothing is lost if someone shares over it.
- **Open the family design** replaces the design in your browser with the shared one. Undo brings yours back.
- **Vote** 👍 for the looks you like and leave a comment on each. The most liked look is shown at the top.
- If someone else shared a newer design that you have not opened, the app asks before you replace it.

Without signing in, design mode works as before and saves in your browser.

## One-time setup (Firebase console, about 5 minutes)

The project is `kukade-villa` (its public settings are in `firebase-config.js`).

1. **Authentication → Sign-in method → Google → Enable.**
2. **Authentication → Settings → Authorized domains → Add domain:** `hrishikeshkukade.github.io`.
3. **Firestore Database → Create database**: location `asia-south1 (Mumbai)`, production mode.
4. **Firestore Database → Rules**: paste the contents of [`firestore.rules`](../firestore.rules), replace the two example addresses with the family's Google accounts (one per line, in quotes, separated by commas), and tap **Publish**.

The family's addresses are typed only in the Firebase console, never in this public repository. To add someone later, add their address to the list in the rules and publish again.

## What the rules allow (checked by `npm run test:rules`)

| Who | Can |
|---|---|
| A Google account on the list, with a verified email | read the family design, share a new one (in their own name only), read and add to the history, vote and comment as themselves |
| Anyone else, or not signed in | nothing |
| Anyone | change or delete the history: never |

## Tests

- `npm test`: the sharing and voting logic (`test/family.spec.mjs`).
- `npm run test:rules`: the security rules against the Firestore emulator (needs Java and `npm i --no-save @firebase/rules-unit-testing firebase-tools`).
- `npm run test:family`: the real app against the auth and Firestore emulators (two family members and a stranger).
