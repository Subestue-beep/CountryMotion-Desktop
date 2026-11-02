# Country Motion - desktop app

This folder turns Country Motion into a real Windows app (.exe) and Mac app (.dmg).
It works offline (three.js is bundled) and saves your work to files on your computer.

## Make the Windows .exe  (do this on a Windows PC)
1. Install Node.js (LTS) from https://nodejs.org
2. Unzip this folder, open it, click the address bar, type `cmd`, press Enter.
3. Run:  `npm install`   then   `npm run dist:win`
4. Your files appear in the `dist` folder:
   - `Country Motion Setup x.x.x.exe`  (installer)
   - `Country Motion x.x.x.exe`        (portable, no install)
Windows may show "Windows protected your PC" because the app is not code-signed:
click "More info" -> "Run anyway".

## Make the Mac app  (needs a Mac)
1. Install Node.js (LTS) from https://nodejs.org
2. Open Terminal, `cd` into this folder, then run:  `npm install`  then  `npm run dist:mac`
3. In `dist` you get two .dmg files: `arm64` = Apple Silicon (M1/M2/M3/M4), `x64` = Intel Macs.
Not code-signed, so the first time: right-click the app -> Open -> Open.
If macOS says the app is "damaged", run:  `xattr -cr "/Applications/Country Motion.app"`
(Removing that warning for good needs a paid Apple Developer account, $99/year.)

## No Mac? Build both for free on GitHub
1. Create a free GitHub account and a new repository, upload everything in this folder
   (including the hidden `.github` folder).
2. Open the repo -> Actions -> "Build desktop apps" -> Run workflow.
3. When it finishes (~10 min), download the .exe and .dmg files from the run's Artifacts.

## Where your data is saved
Documents/Country Motion/
  Autosave/autosave.json            newest state, written after every change
  Autosave/autosave-previous.json   older copy, in case a file is ever damaged
  Projects/<name>.cbanim.json       every project you save (Ctrl/Cmd+S or the Saves screen)
                                    + a .bak copy of the previous version
Menu: File -> Open data folder.  The app also keeps its normal in-app copy; the files above
are your safety net and can be copied, emailed or backed up. Use the in-app "Open" button to
load one. (Audio you imported is kept inside the app, not in these files.)

## Run without building (for testing)
`npm install` then `npm start`

## Home screen assets
`app/assets/sounds/ui-click.mp3`  plays on every click outside the animator
`app/assets/sounds/ui-hover.mp3`  plays on every hover outside the animator
(Inside the animator there are no UI sounds.) Menu sounds can be turned off in Settings -> Home screen.
Home ball flag / uploaded ball image / uploaded background are stored on your computer and set in
Settings -> Home screen.

## Updating the app later
Replace `app/index.html` with a new version of the HTML (keep the three `vendor/` script lines
as they are, and keep the `app/assets/` folder), then build again.
