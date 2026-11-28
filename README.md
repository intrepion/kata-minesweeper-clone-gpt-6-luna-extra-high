# Field Notes — Hidden Field

## Play online

[Play Hidden Field](https://intrepion.github.io/kata-minesweeper-clone-gpt-6-luna-extra-high/) — free, playable in your browser.

A small, dependency-free hidden-mine logic game that runs in a browser. Open `index.html` directly or serve this directory with any static file server.

## Play

- Choose Beginner (9 × 9, 10 mines), Intermediate (16 × 16, 40 mines), Expert (16 × 30, 99 mines), or make a custom field.
- Click a square to uncover it. The first click is safe and clears a small starting area when the field size allows.
- Right-click or press **F** on a covered square to cycle it through unmarked, certain flag, ½ note, ⅓ note, and ¼ note. Probability notes display as plain fractions without a flag graphic. They subtract their displayed fraction from mines remaining and remain eligible to be uncovered; only certain flags satisfy a number when chording. On touch screens, turn on **Flag mode** and tap squares to cycle them.
- Hints are unlimited. After your first reveal, each hint places a certain flag on a randomly selected unflagged mine next to a revealed number whose certain-flag count does not match its value. It replaces any probability note on that square. Hints are disabled when no such mine is available. The first hint asks for confirmation because using one disqualifies the game from high scores; cancel to keep the run eligible.
- The timer starts on the first reveal and counts up to 9,999 seconds.
- After your first interaction, a quieter menu tune can play before the first reveal; opening the field switches to faster, layered game music with drums and bass. Short sounds accompany reveals, flags, hints, pausing, and game results. Use the speaker button to toggle all audio.
- Press **Escape** or choose **Pause** to stop the timer and hide the full screen; press **Escape** again or choose **Resume** to continue.
- Use the arrow keys to move around the board. Click a revealed numbered square after flagging its neighbors to uncover the remaining neighbors together.
- A warning outlines any revealed numbered cell whose certain-flag count differs from the number shown, whether too high or too low. Fraction notes are not counted as flags.
- Press **R** or use the face button to start a fresh field. The top three named, unassisted times and their local date/time (to the second) are saved for each preset difficulty; custom board dimensions keep separate tables.

There is no build step and no server-side code.

## Arcade metadata

See [docs/arcade-metadata.md](docs/arcade-metadata.md) for the game-owned manifest and screenshot provenance.

## TypeScript source

Run npm ci, npm run typecheck, and npm run build before committing game.ts and its emitted game.js. Pages continues to serve game.js directly.
