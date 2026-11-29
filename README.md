# Planner: work & academic calendar

A personal calendar website. You enter your **fixed commitments** (classes, lectures, work shifts, meetings) and your **tasks** (assignments, reports, things to prepare). It then **plans the tasks into your free time automatically**, so you always have an up-to-date timetable.

- **Events** can happen once or repeat weekly, for example "COMP101 Lecture, every Mon & Wed, 9–11am". You can skip a single week.
- **Tasks** have an estimated time, an optional deadline and a priority. The planner splits big tasks into sessions, fits them around your events, and does the soonest deadline first. If something can't fit before its deadline, it warns you.
- After working on a task, open it and lower **"Time needed"**. The rest is re-planned automatically.
- Includes Work / Academic / Personal colours, day/week/month views, dark mode, and backup export/import (⚙ Settings).

---

## How the pieces fit together

You don't need to understand this to use the site, but it helps the setup steps make sense.

| Piece | What it does | Cost |
| --- | --- | --- |
| **GitHub Pages** | Hosts the website, so you can open it from any device at `https://mystiquekem.github.io/Calendar/` | Free |
| **Firebase** (by Google) | Stores your events and tasks online, and handles "Sign in with Google" so only you can see your data | Free |
| **Your computer** | Where the code lives. You can also run a private preview of the site here | n/a |

Before Firebase is set up, the site still works in **"Local mode"**. Data is then saved only in the browser you're using, and a yellow banner at the top tells you so.

---

## Part 1: Preview the site on your computer (5 minutes)

You need **Node.js** installed. To check, open a terminal (PowerShell) and run `node -v`. If it prints a version number like `v24.11.1`, you're fine. If not, install the "LTS" version from <https://nodejs.org>.

1. Open a terminal in the project folder:
   ```powershell
   cd D:\ClaudeProjects\Calendar
   ```
2. Download the libraries the site uses. You only need to do this once, and again if `package.json` changes:
   ```powershell
   npm install
   ```
3. Start the preview:
   ```powershell
   npm run dev
   ```
4. Open **<http://localhost:5173>** in your browser.
5. When you're done, go back to the terminal and press **Ctrl + C** to stop it.

At this point the site is in **Local mode**. That's fine for trying it out.

---

## Part 2: Set up Firebase so your data is saved online (about 10 minutes)

Do this once. Use the Google account you want to sign in to the calendar with.

### Step 1: Create a Firebase project

1. Go to <https://console.firebase.google.com> and sign in with Google.
2. Click **Create a project** (or **Add project**).
3. Name it anything, for example `my-planner`, and click **Continue**.
4. When it asks about **Google Analytics**, switch it **off** (not needed), then click **Create project**.
5. Wait for it to finish and click **Continue**. You're now on the project's home page.

### Step 2: Turn on "Sign in with Google"

1. In the left menu, click **Build → Authentication**, then **Get started**.
2. Open the **Sign-in method** tab and click **Google**.
3. Switch **Enable** on, pick your email under "Project support email", and click **Save**.
4. Open the **Settings** tab (still in Authentication) and click **Authorized domains**.
5. Click **Add domain**, type `mystiquekem.github.io`, and click **Add**.
   This allows sign-in from your GitHub Pages site. `localhost` is already on the list, which covers the preview on your computer.

### Step 3: Create the database

1. In the left menu, click **Build → Firestore Database**, then **Create database**.
2. Pick the **location** closest to where you live from the list, and click **Next**.
   *The location can't be changed later.*
3. Choose **Start in production mode** and click **Create**.
4. When it opens, click the **Rules** tab at the top.
5. Delete everything in the box and paste this in. It's the same as the `firestore.rules` file in this project:
   ```
   rules_version = '2';
   service cloud.firestore {
     match /databases/{database}/documents {
       match /users/{uid}/{document=**} {
         allow read, write: if request.auth != null && request.auth.uid == uid;
       }
     }
   }
   ```
6. Click **Publish**.

   *In plain English, these rules say: "a signed-in person can only read and write their own data".*

### Step 4: Get your Firebase "config" values

1. Click the **⚙ gear icon** next to "Project Overview" (top left), then **Project settings**.
2. Scroll down to **Your apps** and click the **`</>`** (Web) icon.
3. Give it a nickname, for example `planner-web`. Leave "Firebase Hosting" **unticked**, and click **Register app**.
4. You'll see some code containing `const firebaseConfig = { ... }`. Keep this page open: you need these six values next.
   ```js
   apiKey: "AIza...",
   authDomain: "my-planner.firebaseapp.com",
   projectId: "my-planner",
   storageBucket: "my-planner.firebasestorage.app",
   messagingSenderId: "1234567890",
   appId: "1:1234567890:web:abc123"
   ```
   You can always find this again under **Project settings → General → Your apps**.

> **Is it safe that these values become public?** Yes. They only tell the website *which* Firebase project to talk to, like an address. They don't unlock anything. Your data is protected by Google sign-in and the rules from Step 3.

### Step 5: Give the values to the preview on your computer

The preview reads the values from a file called **`.env.local`** in the project folder. You create this file yourself, and it is **never uploaded to GitHub**.

1. Make a copy of `.env.example` called `.env.local`. In PowerShell:
   ```powershell
   Copy-Item D:\ClaudeProjects\Calendar\.env.example D:\ClaudeProjects\Calendar\.env.local
   ```
2. Open `.env.local` in a text editor, such as VS Code or Notepad (`notepad D:\ClaudeProjects\Calendar\.env.local`).
3. Fill in each line with the matching value from Step 4, **without quotes**:
   ```
   VITE_FIREBASE_API_KEY=AIza...
   VITE_FIREBASE_AUTH_DOMAIN=my-planner.firebaseapp.com
   VITE_FIREBASE_PROJECT_ID=my-planner
   VITE_FIREBASE_STORAGE_BUCKET=my-planner.firebasestorage.app
   VITE_FIREBASE_MESSAGING_SENDER_ID=1234567890
   VITE_FIREBASE_APP_ID=1:1234567890:web:abc123
   ```
4. Save the file. If the preview is running, stop it (**Ctrl + C**) and start it again with `npm run dev`.
5. Open <http://localhost:5173>. You should now see a **Sign in with Google** button instead of the yellow "Local mode" banner. 🎉

---

## Part 3: Put the site online with GitHub Pages (about 5 minutes)

All of these settings are on the GitHub website, in your repo: <https://github.com/mystiquekem/Calendar> → **Settings** tab.

### Step 1: Make the repo public
Free GitHub Pages only works for public repos. Your **code** becomes visible to others, but your **calendar data does not**: it stays in Firebase behind your Google sign-in.

**Settings → General** → scroll to the bottom (**Danger Zone**) → **Change visibility** → **Make public** → confirm.

### Step 2: Turn on GitHub Pages
**Settings → Pages** → under "Build and deployment", set **Source** to **GitHub Actions**.

### Step 3: Give GitHub the same six Firebase values
GitHub builds the website itself, so it needs the values from your `.env.local` too.

1. **Settings → Secrets and variables → Actions**.
2. Click the **Variables** tab (not "Secrets") → **New repository variable**.
3. Add these six, one at a time. The **Name** must match exactly, and the **Value** is the same as in your `.env.local`:

   | Name | Value |
   | --- | --- |
   | `VITE_FIREBASE_API_KEY` | `AIza...` |
   | `VITE_FIREBASE_AUTH_DOMAIN` | `my-planner.firebaseapp.com` |
   | `VITE_FIREBASE_PROJECT_ID` | `my-planner` |
   | `VITE_FIREBASE_STORAGE_BUCKET` | `my-planner.firebasestorage.app` |
   | `VITE_FIREBASE_MESSAGING_SENDER_ID` | `1234567890` |
   | `VITE_FIREBASE_APP_ID` | `1:1234567890:web:abc123` |

### Step 4: Upload your code (push)
Every time you push to the `main` branch, GitHub automatically rebuilds and publishes the site. From the project folder:
```powershell
git add .
git commit -m "Set up planner site"
git push
```
Then open the repo's **Actions** tab. You'll see "Deploy to GitHub Pages" running, which takes about 1–2 minutes. When it shows a green ✓, your site is live at:

**<https://mystiquekem.github.io/Calendar/>**

*If you added the variables **after** pushing, open **Actions → Deploy to GitHub Pages → Run workflow** to rebuild with them.*

---

## Troubleshooting

| Problem | Fix |
| --- | --- |
| Still says "Local mode" on my computer | Check that `.env.local` is in `D:\ClaudeProjects\Calendar` (not inside `src`), is named exactly `.env.local`, and that you restarted `npm run dev`. |
| Still says "Local mode" on the live site | The GitHub variables are missing or misspelled (Part 3, Step 3). Fix them, then **Actions → Run workflow**. |
| Sign-in popup says *unauthorized domain* | Add `mystiquekem.github.io` under Firebase **Authentication → Settings → Authorized domains** (Part 2, Step 2). |
| Signed in, but nothing saves / "permission denied" | The database rules weren't published. Redo Part 2, Step 3 (items 4–6). |
| Sign-in popup closes immediately | Your browser is blocking pop-ups. Allow pop-ups for the site. |
| Live site shows a blank page or 404 | Check that **Settings → Pages → Source** is **GitHub Actions** and the latest run in the **Actions** tab is green. |
| `npm` is not recognized | Node.js isn't installed. Install it from <https://nodejs.org>, then reopen the terminal. |

**Optional: lock it to only your account.** Anyone with a Google account can sign in, but they only ever see their own empty calendar. To stop others from signing in at all, change the rule line in Part 2, Step 3 to the following (use your own email), and publish again:
```
allow read, write: if request.auth != null && request.auth.uid == uid && request.auth.token.email == "you@example.com";
```

---

## For reference: how it works

### The auto-planner
`src/lib/scheduler.js` works out your timetable each time something changes:

1. It finds your free time each day: your planning hours (⚙ Settings) minus your events, with a short break before and after each event.
2. It orders tasks by deadline (soonest first), then priority (high first).
3. It places each task into the earliest free time before its deadline. Sessions stay between your "shortest session" and "longest session" settings, and the total never goes over your daily task limit.
4. Anything that doesn't fit shows a ⚠ warning in the task list.

Planned sessions aren't saved. They're recalculated from your events and tasks, so they're never out of date.

### Useful commands
```powershell
npm run dev      # preview at http://localhost:5173
npm test         # check the auto-planner still works correctly
npm run build    # build the site into the dist/ folder (GitHub does this for you)
```

### Project files
```
src/
  App.jsx              the main page: calendar, sign-in, buttons
  useStore.js          saving/loading data (Firebase, or the browser in Local mode)
  firebase.js          connects to Firebase using the VITE_FIREBASE_* values
  lib/scheduler.js     the auto-planner (tests in scheduler.test.js)
  lib/recurrence.js    turns weekly events into individual dates
  lib/dates.js         date and time helpers
  components/          task list and the event / task / settings pop-ups
  styles.css           colours, layout, dark mode
firestore.rules        database security rules (pasted into Firebase in Part 2)
.env.example           template for your .env.local file
.github/workflows/     the automatic "build and publish to GitHub Pages" job
```
