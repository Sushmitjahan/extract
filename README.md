# MACIT Online CT — ElGamal & Message Authentication

This is the updated GitHub Pages-ready CT website for the syllabus topics:

- MAC definition and application
- ElGamal public-key encryption
- Probabilistic nature of ElGamal encryption
- ElGamal encryption calculation
- ElGamal decryption calculation
- Cryptographic hash function requirements
- Generator checking in a multiplicative group modulo prime
- ElGamal digital signature calculation
- Basic message authentication protocol

## Teacher passcode

```text
V9!qT#72mL@xR4$zP8&nK
```

## Google Drive folder already included

This version is configured to save submissions inside this folder ID:

```text
1viltrb3b1258lV6j-iGMYDRzoxvfYXFH
```

Folder link:

```text
https://drive.google.com/drive/folders/1viltrb3b1258lV6j-iGMYDRzoxvfYXFH
```

The Apps Script owner account must have access to this folder. Students do not need access to it.

## What is saved

For every successful submission, the Google Apps Script backend saves inside the configured Drive folder:

- a PDF result report
- a JSON backup report
- a Google Sheet row in `MACIT CT Submission Index`

The sheet row includes student details, score, mode, validity, total flags, high flags, medium flags, cheating/proctoring summary, and file URLs.

## Important: GitHub Pages still needs Apps Script URL

GitHub Pages cannot directly save to Google Drive. You must deploy `Code.gs` as a Google Apps Script Web App and paste the Web App `/exec` URL into `app.js`.

### Step 1 — Deploy Code.gs

1. Go to https://script.google.com/
2. Create a new project.
3. Delete the default code.
4. Paste the full content of `Code.gs`.
5. Click **Deploy → New deployment**.
6. Select type: **Web app**.
7. Set **Execute as: Me**.
8. Set **Who has access: Anyone**.
9. Click **Deploy** and authorize Drive/Sheets permissions.
10. Copy the Web App URL ending in `/exec`.

### Step 2 — Paste URL into app.js

Find this line in `app.js`:

```js
appsScriptWebAppUrl: 'PASTE_YOUR_GOOGLE_APPS_SCRIPT_WEB_APP_URL_HERE',
```

Replace it with your deployed Apps Script URL, for example:

```js
appsScriptWebAppUrl: 'https://script.google.com/macros/s/YOUR_DEPLOYMENT_ID/exec',
```

Then upload the updated files to your GitHub repository root.

### Step 3 — Test Drive saving

Open your Apps Script URL in a browser with `?test=1` added:

```text
https://script.google.com/macros/s/YOUR_DEPLOYMENT_ID/exec?test=1
```

If it works, your configured Drive folder will receive a small `MACIT_TEST_...txt` file and the submission index sheet will be created.

## Upload to GitHub

Upload these files directly to the root of the repository:

- `index.html`
- `style.css`
- `app.js`
- `Code.gs`
- `README.md`
- `.nojekyll`

Then use the GitHub Pages link, for example:

```text
https://sushmitjahan.github.io/macit/
```

## Security warning

This is still a static front-end exam system. It is useful for classroom CTs, but it is not tamper-proof. Proctoring flags are evidence for review, not automatic proof of cheating.


## Connected Apps Script URL

This version already has the following Apps Script Web App URL pasted into `app.js`:

```text
https://script.google.com/macros/s/AKfycbx0flqoZxBnVfdzVxLpMAJ6nCVE_HHXORlqdxbOx88tt5D6SIbfO5IZQNJfoOyw35YS/exec
```

Upload `index.html`, `style.css`, `app.js`, `README.md`, and `.nojekyll` to GitHub. Do not upload `Code.gs` to GitHub unless you specifically want to keep a public copy of the backend code.
