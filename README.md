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
Open it from Settings -> Window -> Open data folder.  The app also keeps its normal in-app copy; the files above
are your safety net and can be copied, emailed or backed up. Use the in-app "Open" button to
load one. (Audio you imported is kept inside the app, not in these files.)

## Run without building (for testing)
`npm install` then `npm start`

## Home screen, sounds and loading screen
Everything is inside `app/index.html` (the click/hover sounds and the loading picture are embedded),
so you can copy just that one file around and it still works.
Button click/hover sounds play on the home screen and inside the animator studio. They can be turned off in Settings -> Home screen. In a normal browser the loading screen
ends with "Click to start" (browsers only allow sound after a click). The desktop app skips that.
The animator's camera view scales to fill its panel on big screens.

## Studio loading screens
Opening the 2D animator, the 3D animator (3D / 3D world map) or the Flag editor shows a full-screen picture of that studio
with a "Loading Studio" bar. The code is the `sld-js` script in `app/index.html` (`StudioLoad.run(kind, work)`, kind = `2d`, `3d` or `flag`)
and the three pictures are embedded in it as WebP, so copying just that one file still works.

## Fish Audio voices (speech bubbles / text)
Select a speech bubble or any text object. In the side panel, under **Fish Audio voice**, paste your
Fish Audio API key and the voice ID (the long ID of the voice, not a link), then press **Generate voice**.
The spoken audio is added to the timeline at the playhead and saved in your audio library.
The key and voice ID are stored only in this app's local settings (not inside project files).
Type a name and press **Save voice** to keep a voice link; saved voices show as buttons under the Voice ID box. Click a name to fill the voice in automatically, or the x next to it to remove it. The "Save the voice automatically when I generate" checkbox turns automatic saving on or off (Save voice always works).

## Movable flag (2D countryballs)
Select a 2D countryball and tick **Movable flag** (side panel, under Eyes). The flag then slides inside
the ball in the direction the eyes look, so it feels more 3D. Use **Flag follow amount** to make it
subtler or stronger. It follows the Eye X / Eye Y keyframes automatically, so it also shows in exports.

## AI Animator (Gemini or Groq)
Press **✨ AI** in the top bar of the animator.
1. Pick **Google Gemini** or **Groq**, paste your API key and press **Get a free key** if you need one
   (Gemini: https://aistudio.google.com/apikey, Groq: https://console.groq.com/keys). Press **List models** to see which
   models your key can use; the defaults are `gemini-3.5-flash` and `openai/gpt-oss-120b`. Model names change over
   time, so if you get a "model not found" message just pick another one from the list.
2. Describe the animation (or click an example chip), choose 2D or 3D and a length, then **Generate**.
3. What it can do with the "What to do" menu:
   - **New project**: builds a whole animation (scenes, countryballs, hats/props, speech/thought/narration text,
     backgrounds, camera moves, squash and stretch, blinks and eye looks). Undo brings your old project back.
   - **Add as new scene(s)**: continues your project after the scenes you already have.
   - **Add to the scene I am in**: adds new characters/text to the current scene only.
   - **Change the scene I am in**: describe a change ("make it faster", "add a sad ending", "give France a crown").
     Things the AI cannot see (TVs, imported 3D models, scenery, audio) are left untouched.
Everything it makes is normal objects and keyframes, so you can still move things and edit keys on the timeline.
Your key is kept in this app's local settings (never inside project files or exports). Requests go from the app to the
provider you chose and nowhere else; the desktop app makes them from its main process so there are no browser CORS problems.
It needs internet. In 3D, props/scenery are static (only countryballs, text and the camera move).
Files changed for this: `app/index.html` (panel + converter, search for `AI ANIMATOR`), `main.js` and `preload.js` (network calls).

## Data panels (v1.9.5)
Open **Scene & text** (2D mode) and look under **Data panels**. Each button drops an animated panel into the scene:
**Bar graph / race**, **Pie graph** (optional donut), **Line graph**, **Leaderboard**, **Counter**, **Gauge rings**, **Image** and **Video** (MP4, MKV, WebM, MOV).
Select a panel to edit it. Graph numbers are plain text, one row per line: `Name, 10`. Give a bar graph more numbers
(`Name, 10, 40, 90`) and the bars race through the steps; fill in **Step labels** (`2000, 2010, 2020`) to show the year.
Add `| #ff0000` at the end of a row to pick its colour. Panels can come in with Pop / Slide / Fade, float / pulse / sway while showing,
and have their own animation length and start delay. They start when they appear (the Appears key); **Start animation at playhead** restarts them.
Panels move, rotate, scale and fade with the normal sliders and keyframes, and are saved with the project. Images are stored inside the project (shrunk to 1280 px);
videos are kept in the app like the TV's videos, so re-upload them if you move a project to another computer.
The code lives in `app/index.html` (search for `DATA PANELS`). In 3D mode (Text tab) they are floating screens: move, turn and scale them like any 3D object.

## 3D Style 2 (2D map with 3D countryballs)
On the home screen press **Create new animation -> 3D Style 2**. It is a normal 2D project (all 2D tools, text, data panels and the map
backgrounds work), but every countryball is drawn with the new volumetric rig seen in the reference video: a squat blob body, a flag wrapped
around a sphere (it slides and the bars bow when the ball looks around), big oval eyes that sit on the surface and squeeze when they turn away,
a dark underside, a soft top sheen, a thin dark outline and a soft contact shadow. Eye X / Eye Y turn the whole ball, no extra settings.
New backgrounds for it: **Warm studio**, **Old map** and **Dark history** (the project also gets a soft vignette). Style 2 is saved in the project
(`S.look="s2"`). Special shaped balls (cube, triangle, Reich, Kazakhstan shape) keep their normal 2D look.
Squish: Width/Height keys (and Talk to audio) squash the ball like the video: it goes wide and flat, the sides bulge, the shadow spreads. Eyes in Style 2 get a thin pen outline, rounded corners and soft shading.
Code: `app/index.html`, search for `3D STYLE 2` (`s2Body`, `s2Eyes`, `s2Vig`).

## Merge pictures into 1 rig (2D)
Add pictures with **Scene & text -> Data panels -> Plain image**. Hold **Ctrl** (left or right; Cmd on Mac) and click
two or more of them (on the canvas, or on their names in the timeline), then **right-click -> Merge**.
It uses the same selection as Shift+click, so you can also drag the selected pictures around together first. The result is one
rig: drag it to move everything, and use the **Limbs** sliders to rotate and keyframe each picture. The biggest picture
is the body and the others hang from it; **Edit drawing / rig** lets you move joints.
Click a picture inside the rig to select only that part. **Squish** slider squashes or stretches it (children follow); Width/Height sliders are exact. **Move** tool: drag it, drag its arrows, or press the arrow
keys (Shift = 10 px). **Rotate** tool: drag it or its ring to turn it around its joint (red dot). Both keyframe.
Dragging any picture (the body too) moves only that picture; Alt+drag moves the whole rig. You can Ctrl+select a merged rig
with more pictures and merge again (rigs with bones cannot be merged). The body picture's position keys and the first
appear key carry over; other keys on the old pictures do not. Undo splits the rig again. Code: `app/merge.js`.

## Melted countryballs, flag bend, your own eyes (2D)
Select a countryball. **Body look -> Melted** gives the soft blob shape (round balls only; **Melt amount** can be keyframed).
**Flag 3D bend** curves the left and right sides of the flag up or down, separately (also keyframable).
**My eyes** uploads eye pictures: one eye, a left + right pair of files, or one picture holding both. Switching between
your eyes and the built-in ones is a hard cut on the timeline, so you can blink by keying Built-in eyes + Closed.
3D Style 2 projects keep their own body and flag, but can use uploaded eyes. Code: `app/looks.js`.

## Eye styles
Select a countryball and pick **Eyes** in the side panel (2D and 3D). Besides the originals there are five more:
**Mad**, **Pleased**, **Sad**, **Wink** (a half-closed left eye and a round right eye) and **Happy** (the "Half" eye upside down).
They can be keyframed and blend smoothly into each other like the other eyes, and the AI Animator knows about them too.
The shapes live in `app/index.html` (search for `EYD`); `Wink` is the only style with a different shape per eye (`EYA`).

## Accounts
See `ACCOUNTS.md` (sign in / create account, the accounts server in `server/`).

## Country Tube
The home-screen **Country Tube** button opens https://country-motion-official.base44.app in your browser.

## Updating the app later
Replace `app/index.html` with a new version of the HTML (keep the three `vendor/` script lines
as they are), then build again.

## Video export (frame-exact, not choppy)
Export renders every frame at its exact time (frame n = n / fps) and encodes it with WebCodecs, then mixes the
audio offline. A slow computer just makes the export take longer; it can no longer drop frames. The progress text
shows the frame count and time left. If WebCodecs is not available the app falls back to the old live recorder.
Muxers used: `app/vendor/mp4-muxer.js`, `app/vendor/webm-muxer.js` (MIT).

## Full screen / no title bar
The app starts in full screen: no title bar, no File/Edit/View/Window menu, and it covers the taskbar.
Press **F11** to leave or re-enter full screen, or use Settings -> Window -> Full screen.
Your choice is remembered. (Out of full screen you get a normal window with only the small title bar.)

## Real flag images
Every countryball flag now uses a real image (with emblems: Canada's maple leaf, Spain's arms, Mexico's eagle, etc.).
Modern flags come from the flag-icons set; historical ones (Soviet Union, Roman/Byzantine/Holy Roman/Ottoman/Qing, Kingdom of Italy,
East Germany, Czechoslovakia, Yugoslavia, ...) are drawn by hand. Two entries are left as plain drawn flags:
"Germany (Reich, 1933-45)" and "Ballia (fictional)". The old drawn version is kept as an automatic fallback if an image fails to load.
To swap in your own image for a flag:  `node tools/set-flag.js "Canada" my-canada.png`   (`--list` shows the names).
Files changed: `app/index.html` (search for `FLAGIMG`), new `tools/set-flag.js`.

## Talk to audio - countryballs talk by themselves (v1.9.0)
Select a countryball (2D or 3D), then in the side panel tick **Talk to audio**. The ball now moves with the sound, no keyframes needed:
- **Louder = taller.** The ball stretches taller (and a bit thinner) with the volume of the sound.
- **Spike then fall = deep squash.** When a loud hit ends, the ball squashes down deeper. After a softer sound it only squashes a little and settles back to normal size.
- **Talk on these sounds** - a checkbox for every sound in the scene. Untick a sound and the ball ignores it; tick it to let the ball talk on it again. Each ball has its own set, so two balls can talk to two different voices in the same scene. New sounds start ticked.
- **Fast way:** click a sound on the timeline and pick a countryball under *Make a countryball talk to this sound*.
- Sliders: **How tall it gets**, **Squash after a loud hit**, **Ignore quiet noise** (raise it if background noise makes the ball twitch), **Bounce speed** (lower = slower, bigger squash).
- It follows the sound's trim, speed, volume and fades, so cutting or slowing the sound moves the talking with it. It is included in MP4 / WebM exports.
- Your own Width / Height keyframes still work; the talking is added on top and never changes your sliders or keyframes. Untick the box to turn it off.
Files changed: `app/index.html` (search for `talkTrack` and `evR`), `package.json`, this README.

## Audio editing: fades, trimming, speed and pitch (v1.8.5)
Click a sound on the timeline (the purple bar). In the side panel:
- **Fade in / Fade out** sliders - drag right for a longer fade. The dark corners on the bar show how long each fade is.
- **Cut from beginning / Cut at end** - exact times. You can also just **drag the left or right edge** of the purple bar
  to cut off the start or the end of the sound, like in any video editor. Nothing is deleted: drag the edge back out to restore it.
  Dragging the left edge keeps the rest of the sound in the same place on the timeline.
- **Speed** (0.25x - 4x) slows a sound down or speeds it up. The pitch stays the same, so a voice does not turn into a chipmunk.
  Tick **Speed also changes the pitch** if you want the tape / record effect instead.
- **Pitch** (-24 to +24 semitones, 12 = one octave) makes the sound deeper (negative) or higher (positive) without changing its length.
  **Deep voice / Normal / High voice** buttons set it quickly. Speed and pitch can be combined.
- **Reset all edits** puts the clip back to the original sound.
The first time you play after changing speed or pitch the app prepares the sound, which can take a second or two for long music.
Fades, trims, speed and pitch play in the animator and are included in MP4 / WebM exports. Old projects open unchanged.
Files changed: `app/index.html` (search for `clipPlay`), `package.json`, this README.

## Update log (v1.8.0 and later)
Home screen -> **Update log** (also in Settings -> About) lists every version, newest first, starting at 1.8.0.
To add an entry for a new release, open `app/index.html`, find `const UPDATES=[` and copy the top block above the
existing ones (change `v`, `date`, `title` and the items; `t` is `"new"`, `"better"` or `"fix"`).
Also change `APP_VER` right above it and `"version"` in `package.json`.

## Realistic shaders and advanced lighting (3D only)
In a 3D project open the **Sky & ground** tab and scroll to **Realistic shaders**. Tick it to switch the scene from the
flat cartoon look to physically based materials with sky reflections and filmic tone mapping. It is off by default.
- Quick looks: Natural, Cinematic, Glossy toy, Soft clay, Studio metal (then tweak anything).
- Materials: roughness, metalness, clear-coat gloss, sky reflections.
- Advanced lighting: tone mapping, exposure, sun temperature, ambient level, fill/bounce light, rim (back) light.
- Shadows: style (hard / soft / smooth / blurry), quality up to 4096, softness, shadow area, bias.
Settings are saved per scene, work with undo/redo and are used by exports. On a slow graphics card keep shadow quality
at High or lower and avoid the Blurry style at Ultra.

## What is new in 1.13.9

- Flag editor now plays **Creative Flow** (`app/audio/Creative_Flow.mp3`) as background music. It follows the Menu music volume in Settings. The menu music pauses while the flag editor is open and comes back when it closes.
- New UI sounds (embedded in `app/index.html`, used in the menus, the animator and the flag editor): soft keyboard click for button clicks, short UI-pack blip for hover.

## What is new in 1.13.8

- Redrawn historical flags from reference art: Soviet Union, German Empire (war ensign), Qing Dynasty, Prussia, Holy Roman Empire, Roman Empire (SPQR), Ottoman Empire. Singapore updated too.
- All hats redrawn (2D and 3D): top hat, crown, helmet, party hat, viking helmet, beanie now have shading, gems, rivets, horns, stripes and pompoms.
- New flags: French Empire (Napoleonic), Spanish Empire (Cross of Burgundy), Kingdom of Great Britain.

## What is new in 1.13.6

- **Parts** (3D, new *Parts* tab; code in `app/parts.js`): Brick, Cube, Plate, Cylinder, Sphere, Cone, Pyramid, Wedge, Ring. Colour each one; the **Scale** tool (key T) drags one side at a time (the opposite side stays put), **Ctrl** scales the whole thing evenly. **Group** (Ctrl+G, Ctrl+Shift+G to ungroup; Alt+click picks one part inside a group), then right click -> **Form into 1 model**. Select a model, right click -> **Edit parts**. A model can be moved, turned, scaled and keyframed like any 3D object.
- **Plain image** (Data panels, 2D and 3D): only your picture. No frame, no caption bar, no pop / fade, no idle motion. **Remove background (auto)** clears the plain colour around the edge of the picture (strength slider; transparent PNGs are left alone; the original is kept). Code: `app/index.html`, search for `Plain image` (`dpPlain`, `dpCutBg`).
- Width scale / Height scale sliders now go up to **10** (was 3 in 2D, 6 in 3D).
- Fix: 2D face paint now squishes with the countryball (`fpBall2`).
- Fix: imported custom flags now show on 3D Style 2 balls (`s2FlagCv` no longer caches a flag before its image has loaded).
- Move / Rotate tools (G / R) with arrows in both directions and yaw, pitch and roll rings; rotation wedge from the start angle.
- Snapping (Shift while dragging, or the Snap button) with configurable move and rotate steps and tick lines on the rings.
- Keyframe click menu (time, transition length, before/after, easing); one keyframe per object per frame.
- Shift+click multi-select, Shift+drag box select, undo of selection.
- Hand pickers, keyframing catalogue items, 3D Cut tool, rotation capped to -180..180, performance work.
New code lives in app/cm136.js.

## What is new in 1.13.0
- **3D Style 2**: new animation type (Create new animation -> 3D Style 2), a 2D map/scene with 3D-looking countryballs. See the 3D Style 2 section above.

## What is new in 1.12.0
- **Menu revamp**: saved animations moved to their own screen (**Open Your Animations**, right under Create new animation). The menu is grouped into Make, Learn, Community and App, and every button has an icon.
- **Eye looks**: in the Inspector under Eyes, change the eye color and outline color and add pupils (Dot, Shiny dot, Iris, Cat slit) on 2D and 3D countryballs.

## What is new in 1.11.x
**1.11.5** (flag editor) also had a **Preview** button that shows the flag on a 2D and a 3D countryball, and **Settings > Language** with English (US / UK spelling), Espanol, Francais, Deutsch, Russian, Ukrainian, Portuguese, Italiano, Polski, Turkce, Japanese, Chinese and Korean. Translations live in `app/i18n.js` (one row per phrase, easy to fix or extend). Anything without a translation stays in English.

**1.11.2** adds the **Face paint editor** (big ball, drag / resize / turn paints, add several images at once or drop them on the ball), makes blood image paints visible as soon as they are added, fixes paint on non-round 3D balls, and restores the green/purple equip and paint keyframe diamonds.

**1.11.0** added VFX, Country-Paint (face paint) and injuries:
- **VFX tab** (library, 2D and 3D): click an effect to drop it in the scene (onto the selected countryball if there is one). It starts at the playhead (a keyframe is added). In the Inspector, **Auto-delete here** adds a keyframe that removes it and **Play again here** fires it again. Ready-made: gunshot (small), explosion, shockwave, slash, bullet hole, blood splatter, blood hit, three picture blood splats, smoke, dust, fire, sparks, lightning, hit star, water splash, confetti, hearts, magic sparkle.
- **VFX maker** (bottom of the VFX tab): build your own effect with a live preview; add it, save it to My VFX or export a `.cmvfx.json`. **Import image as VFX** and **Import VFX file** are in the same tab. Effects are computed from the time alone, so scrubbing and exports match.
- **Country-Paint**: put paint on a countryball (2D or 3D). A green diamond is added at the playhead; **Remove here** adds a purple auto-delete diamond. **Import image as paint** and **Make custom paint** (drawing pad) make your own, and My paints keeps them. Images are stored once per project (`pimg`) and are not part of undo history.
- **Injuries**: Intensity 1 (a scrape) to 5 (a beating), then **Injure here** auto-generates blood splatters, cuts, scratches, bruises and drips in one keyframe. **Heal here** adds the auto-delete keyframe.

Code lives in `app/index.html` (search for `v1.11.0`). The three blood pictures are embedded in it.

## Automatic updates (v1.14.0)
The app checks for a newer version on start-up (and every 6 hours, and via File > Check for updates).
When one is found, a red "New Update Queued !" button appears at the top of the home menu; clicking it downloads and installs the update.
Settings are in `update-config.json`:
- `githubRepo`: `"owner/repo"` of your PUBLIC GitHub repository. The app reads its latest Release.
- `feedUrl`: optional own JSON address instead of GitHub (`{version, url, notes}`).
To ship an update: raise `version` in `package.json` and `APP_VER` in `app/index.html`, commit, then push a tag
(`git tag v1.14.1 && git push origin v1.14.1`). GitHub Actions builds the installers and publishes the Release.
The updater downloads the installer (or a .zip that contains it), runs it silently and reopens the app.
Code: `updater.js`, `update-core.js` (`node test-update-core.js` runs the tests).

## v1.15.5
- Animation editor, Audio tab: **Voice over**. Move the playhead, press Record voice over and talk while the animation plays; the take becomes an audio clip at that spot. Has a 3-2-1 countdown, mic level bar, microphone picker, headphones mode and a Fix mic delay slider.
- Audio clips: **Sound effects** (bass boost, mids, treble, high-pass, low-pass, pan, echo, reverb, distortion) with one-click presets. Included in video export.

## v1.15.0
- Draw & Rig Studio (2D): import, background removal, drawing, manual rigging and AI auto rig.

## v1.14.1
- Video editor: a new full editor on the main menu (see "Video editor" below).
- Flag editor: zoom/pan, move one layer forward/backward, snap-to-centre (distance shrinks as you zoom in).
- 2D countryballs: movable, keyframable hands; a second held item in the other hand with its own equip keyframe.

## Video editor (v1.14.1)
Main menu > Make > **Video editor**. Create a new video or open a saved one.
- Only videos named `Name.CountryMotion.mp4` (or .webm) can be added. Videos you export from the animation editor are added to the editor's **Animations** tab automatically.
- Tracks: Video, 2 Overlay tracks (videos and photos, including custom flags from the Flag editor), Text, Audio, Voice.
- Text to speech uses your Fish Audio API key and voice ID (same settings as the animation editor).
- Export writes `Name.CountryMotion.mp4` (needs a Chromium with WebCodecs, which the desktop app has).
- Keys: Space play, S split, Del delete, Ctrl+Z / Ctrl+Y undo / redo, Ctrl+S save, Ctrl+D duplicate, arrows step a frame, Home/End.

## Draw & Rig Studio (2D)
Open a 2D project and press **Draw & Rig Studio** in the left panel. Import pictures, remove plain backgrounds, draw, add bones (body first, then limbs), test the pose, then animate with the bone sliders. **AI auto rig** can place the bones for you with a Gemini or Groq key (the picture is sent to that service). Code: `app/drawrig.js`.

## v1.20.0
- **2D UI in 3D projects**: Library > **2D UI**. Add 2D images (several at once) that lie flat on the screen over the 3D view. They ignore the 3D camera, are keyframable and are exported. Choose Centre or a corner for new pictures; a selected picture has quick position buttons. The 2D data panels are there too. Code: `app/v1200.js` (`UI2DUI`).
- **3D countryball pictures**: in 3D projects the Library > Countryballs cards show small rendered 3D balls (`cbThumb3D` in `app/v1200.js`). 2D projects keep the flat drawings.

## v1.21.0
- **Camera FX** (Library > VFX, 2D and 3D): Camera shake, Screen flash and Zoom punch, and one-click hit presets (Small hit, Big hit, Explosion, Earthquake, Slam). They start at the playhead and are listed under "In this scene", where strength, speed, tilt, colour, start and length can be changed. They are stored on the camera (`cam.fx`), so they are saved per scene, work with undo and are computed from the time alone, so play, scrubbing and exports match. Code: `app/v1210.js` (`camFxAt`, `camFxBg`, `camFxOverlay`, `camFx3`, `CAMFXUI`); hooks in `draw()` and `render3()` in `app/index.html`.
- **Auto captions**: click a sound on the timeline, then **Make captions from this sound** (Auto captions section of the clip panel). The part of the clip that plays is turned into a small 16 kHz WAV and sent to Groq Whisper (`whisper-large-v3-turbo`) from the main process (`ai-transcribe` in `main.js`, `transcribe` in `preload.js`). Each timed sentence becomes a normal text object (named "Caption") that appears and disappears at the right time. It uses the Groq key from the AI panel or one pasted in the clip panel. Desktop app only.
- **Keyboard shortcut list**: press `?` or use Settings > Keyboard shortcuts.
