"use strict";
(() => {
    "use strict";
    const PRESETS = {
        beginner: { rows: 9, cols: 9, mines: 10, label: "beginner" },
        intermediate: { rows: 16, cols: 16, mines: 40, label: "intermediate" },
        expert: { rows: 16, cols: 30, mines: 99, label: "expert" },
    };
    const MAX_TIME_SECONDS = 9999;
    const SCORE_DATE_FORMATTER = new Intl.DateTimeFormat(undefined, {
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hourCycle: "h23",
    });
    const FLAG_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 21V3m1 1h12l-3.2 4 3.2 4H7" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/><circle cx="6" cy="3" r="1.7" fill="currentColor"/></svg>';
    const PROBABILITY_MARKS = { chance: "½", third: "⅓", quarter: "¼" };
    const MINE_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.2v3m0 13.6v3M2.2 12h3m13.6 0h3M5.08 5.08l2.12 2.12m9.6 9.6 2.12 2.12m0-13.84L16.8 7.2m-9.6 9.6-2.12 2.12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><circle cx="12" cy="12" r="5.1" fill="currentColor"/><circle cx="10.3" cy="10.3" r="1.2" fill="#fffefa"/></svg>';
    const SOUND_PREFERENCE_KEY = "field-notes-sound-enabled";
    const MUSIC_TRACKS = {
        menu: {
            bpm: 100,
            melody: [523.25, 0, 659.25, 0, 783.99, 0, 659.25, 0, 440, 0, 587.33, 0, 659.25, 0, 587.33, 0],
            chords: [[261.63, 329.63, 392], [220, 261.63, 329.63]],
            bassRoots: [130.81, 110],
            bassPattern: [0.9, 0, 0, 0.55, 0, 0, 0.65, 0],
            drums: false,
        },
        game: {
            bpm: 150,
            melody: [783.99, 659.25, 523.25, 659.25, 783.99, 0, 880, 784, 783.99, 880, 987.77, 880, 783.99, 0, 659.25, 784, 880, 783.99, 659.25, 783.99, 880, 0, 987.77, 880, 783.99, 698.46, 659.25, 698.46, 783.99, 0, 880, 1046.5],
            chords: [[261.63, 329.63, 392], [196, 246.94, 293.66], [220, 261.63, 329.63], [174.61, 220, 261.63]],
            bassRoots: [130.81, 98, 110, 87.31],
            bassPattern: [1, 0, 0.55, 0.75, 0.9, 0, 0.55, 0.8],
            drums: true,
        },
    };
    const SOUND_EFFECTS = {
        mark: [{ frequency: 740, duration: 0.08, volume: 0.14, waveform: "triangle" }],
        unmark: [{ frequency: 520, endFrequency: 360, duration: 0.12, volume: 0.13, waveform: "triangle" }],
        reveal: [
            { frequency: 659.25, duration: 0.1, volume: 0.11, waveform: "sine" },
            { frequency: 880, duration: 0.13, volume: 0.07, waveform: "sine", delay: 0.045 },
        ],
        hint: [
            { frequency: 523.25, duration: 0.13, volume: 0.12, waveform: "triangle" },
            { frequency: 659.25, duration: 0.13, volume: 0.12, waveform: "triangle", delay: 0.09 },
            { frequency: 783.99, duration: 0.2, volume: 0.13, waveform: "triangle", delay: 0.18 },
        ],
        pause: [{ frequency: 587.33, duration: 0.1, volume: 0.1, waveform: "sine" }],
        resume: [
            { frequency: 659.25, duration: 0.09, volume: 0.1, waveform: "sine" },
            { frequency: 783.99, duration: 0.13, volume: 0.1, waveform: "sine", delay: 0.08 },
        ],
        win: [
            { frequency: 523.25, duration: 0.18, volume: 0.14, waveform: "triangle" },
            { frequency: 659.25, duration: 0.18, volume: 0.14, waveform: "triangle", delay: 0.12 },
            { frequency: 783.99, duration: 0.18, volume: 0.14, waveform: "triangle", delay: 0.24 },
            { frequency: 1046.5, duration: 0.42, volume: 0.15, waveform: "triangle", delay: 0.36 },
        ],
        loss: [
            { frequency: 392, endFrequency: 329.63, duration: 0.17, volume: 0.13, waveform: "triangle" },
            { frequency: 329.63, endFrequency: 261.63, duration: 0.2, volume: 0.12, waveform: "triangle", delay: 0.14 },
            { frequency: 261.63, endFrequency: 196, duration: 0.3, volume: 0.12, waveform: "triangle", delay: 0.3 },
        ],
    };
    const audioContextConstructor = window.AudioContext || window.webkitAudioContext;
    function element(selector, expected) {
        const node = document.querySelector(selector);
        if (!(node instanceof expected))
            throw new Error("Unexpected element at " + selector);
        return node;
    }
    function isDifficulty(value) {
        return value === "custom" || value === "beginner" || value === "intermediate" || value === "expert";
    }
    const boardElement = element("#board", HTMLElement);
    const boardWrap = element("#board-wrap", HTMLElement);
    const boardCoordinate = element("#board-coordinate", HTMLElement);
    const flagWarning = element("#flag-warning", HTMLElement);
    const mineCounter = element("#mine-counter", HTMLElement);
    const timerOutput = element("#timer", HTMLElement);
    const highScoreOutput = element("#high-score", HTMLElement);
    const message = element("#game-message", HTMLElement);
    const difficultySelect = element("#difficulty-select", HTMLSelectElement);
    const bestLabel = element("#best-label", HTMLElement);
    const bestTime = element("#best-time", HTMLElement);
    const pauseButton = element("#pause-button", HTMLButtonElement);
    const pauseDialog = element("#pause-dialog", HTMLDialogElement);
    const resumeButton = element("#resume-game", HTMLButtonElement);
    const hintButton = element("#hint-button", HTMLButtonElement);
    const hintCount = element("#hint-count", HTMLElement);
    const soundToggle = element("#sound-toggle", HTMLButtonElement);
    const hintConfirmDialog = element("#hint-confirm-dialog", HTMLDialogElement);
    const confirmHintButton = element("#confirm-hint", HTMLButtonElement);
    const cancelHintButton = element("#cancel-hint", HTMLButtonElement);
    const scoreboardButton = element("#open-scoreboard", HTMLButtonElement);
    const scoresDialog = element("#scores-dialog", HTMLDialogElement);
    const scoreTabs = element("#score-tabs", HTMLElement);
    const scoreSubtitle = element("#score-subtitle", HTMLElement);
    const scoreTableBody = element("#score-table-body", HTMLElement);
    const scoreEntryDialog = element("#score-entry-dialog", HTMLDialogElement);
    const scoreEntryForm = element("#score-entry-form", HTMLFormElement);
    const scoreNameInput = element("#score-player-name", HTMLInputElement);
    const scoreEntryCopy = element("#score-entry-copy", HTMLElement);
    const faceButton = element("#face-button", HTMLButtonElement);
    const faceIcon = element("#face-icon", SVGSVGElement);
    const flagModeButton = element("#flag-mode", HTMLButtonElement);
    const flagModeState = element("#flag-mode-state", HTMLElement);
    const customDialog = element("#custom-dialog", HTMLDialogElement);
    const customForm = element("#custom-form", HTMLFormElement);
    const customRows = element("#custom-rows", HTMLInputElement);
    const customCols = element("#custom-cols", HTMLInputElement);
    const customMines = element("#custom-mines", HTMLInputElement);
    const fieldError = element("#field-error", HTMLElement);
    const RECORDS_KEY = "field-notes-minesweeper-records";
    const recordCache = {};
    let recordsLoaded = false;
    let pendingScore = null;
    let soundEnabled = true;
    let audioContext = null;
    let musicBus = null;
    let effectsBus = null;
    let musicInterval = null;
    let musicStepIndex = 0;
    let musicTrack = null;
    try {
        soundEnabled = window.localStorage.getItem(SOUND_PREFERENCE_KEY) !== "false";
    }
    catch {
        soundEnabled = true;
    }
    if (!audioContextConstructor)
        soundEnabled = false;
    const state = {
        rows: PRESETS.beginner.rows,
        cols: PRESETS.beginner.cols,
        mineTotal: PRESETS.beginner.mines,
        cells: [],
        mode: "beginner",
        customKey: "",
        status: "ready",
        generated: false,
        startedAt: null,
        elapsed: 0,
        timerId: null,
        flagMode: false,
        hintsUsed: 0,
        focusIndex: 0,
    };
    function updateSoundControl() {
        if (!audioContextConstructor) {
            soundToggle.disabled = true;
            soundToggle.setAttribute("aria-pressed", "false");
            soundToggle.setAttribute("aria-label", "Audio is not available in this browser");
            soundToggle.title = "Audio is not available in this browser";
            return;
        }
        const isOn = soundEnabled;
        soundToggle.disabled = false;
        soundToggle.setAttribute("aria-pressed", String(isOn));
        soundToggle.setAttribute("aria-label", isOn ? "Turn music and sound effects off" : "Turn music and sound effects on");
        soundToggle.title = isOn ? "Music and sound effects are on" : "Music and sound effects are off";
    }
    function saveSoundPreference() {
        try {
            window.localStorage.setItem(SOUND_PREFERENCE_KEY, String(soundEnabled));
        }
        catch {
            // Audio preferences are optional when storage is unavailable.
        }
    }
    function ensureAudioContext() {
        if (!soundEnabled || !audioContextConstructor)
            return null;
        if (!audioContext) {
            audioContext = new audioContextConstructor();
            musicBus = audioContext.createGain();
            musicBus.gain.value = 0.42;
            musicBus.connect(audioContext.destination);
            effectsBus = audioContext.createGain();
            effectsBus.gain.value = 0.68;
            effectsBus.connect(audioContext.destination);
        }
        if (audioContext.state === "suspended")
            audioContext.resume().catch(() => { });
        return audioContext;
    }
    function setBusGain(bus, value) {
        if (!audioContext || !bus)
            return;
        bus.gain.cancelScheduledValues(audioContext.currentTime);
        bus.gain.setTargetAtTime(value, audioContext.currentTime, 0.035);
    }
    function playTone(frequency, duration, volume, bus, when, waveform = "sine", endFrequency = frequency) {
        if (!audioContext || !bus)
            return;
        const oscillator = audioContext.createOscillator();
        const envelope = audioContext.createGain();
        oscillator.type = waveform;
        oscillator.frequency.setValueAtTime(frequency, when);
        if (endFrequency !== frequency)
            oscillator.frequency.exponentialRampToValueAtTime(endFrequency, when + duration);
        envelope.gain.setValueAtTime(0.0001, when);
        envelope.gain.exponentialRampToValueAtTime(volume, when + Math.min(0.015, duration / 3));
        envelope.gain.exponentialRampToValueAtTime(0.0001, when + duration);
        oscillator.connect(envelope);
        envelope.connect(bus);
        oscillator.start(when);
        oscillator.stop(when + duration + 0.025);
    }
    function playSoundEffect(name) {
        const context = ensureAudioContext();
        const pattern = SOUND_EFFECTS[name];
        if (!context || !pattern)
            return;
        const startAt = context.currentTime + 0.02;
        for (const note of pattern) {
            playTone(note.frequency, note.duration, note.volume, effectsBus, startAt + (note.delay || 0), note.waveform, note.endFrequency || note.frequency);
        }
    }
    function playNoise(duration, volume, bus, when, highpassFrequency) {
        if (!audioContext || !bus)
            return;
        const sampleCount = Math.ceil(audioContext.sampleRate * duration);
        const buffer = audioContext.createBuffer(1, sampleCount, audioContext.sampleRate);
        const samples = buffer.getChannelData(0);
        for (let index = 0; index < sampleCount; index += 1) {
            samples[index] = (Math.random() * 2 - 1) * (1 - index / sampleCount);
        }
        const source = audioContext.createBufferSource();
        const filter = audioContext.createBiquadFilter();
        const envelope = audioContext.createGain();
        source.buffer = buffer;
        filter.type = "highpass";
        filter.frequency.value = highpassFrequency;
        envelope.gain.setValueAtTime(0.0001, when);
        envelope.gain.exponentialRampToValueAtTime(volume, when + Math.min(0.008, duration / 3));
        envelope.gain.exponentialRampToValueAtTime(0.0001, when + duration);
        source.connect(filter);
        filter.connect(envelope);
        envelope.connect(bus);
        source.start(when);
        source.stop(when + duration + 0.015);
    }
    function scheduleMusicStep() {
        const track = musicTrack === null ? undefined : MUSIC_TRACKS[musicTrack];
        if (!audioContext || !musicBus || !soundEnabled || !track)
            return;
        if ((musicTrack === "menu" && state.status !== "ready") || (musicTrack === "game" && state.status !== "playing"))
            return;
        const when = audioContext.currentTime + 0.025;
        const step = musicStepIndex % track.melody.length;
        const beatStep = step % 8;
        const bar = Math.floor(step / 8) % track.chords.length;
        const melodyNote = track.melody[step];
        const bassAccent = track.bassPattern[beatStep];
        const root = track.bassRoots[bar];
        if (melodyNote)
            playTone(melodyNote, track.drums ? 0.17 : 0.25, track.drums ? 0.16 : 0.13, musicBus, when, "triangle");
        if (bassAccent)
            playTone(root, track.drums ? 0.19 : 0.34, 0.15 * bassAccent, musicBus, when, "sine");
        if (beatStep === 0 || (track.drums && beatStep === 4)) {
            const chordVolume = track.drums ? 0.032 : 0.025;
            for (const chordNote of track.chords[bar]) {
                playTone(chordNote, track.drums ? 0.24 : 0.46, chordVolume, musicBus, when, "triangle");
            }
        }
        if (track.drums) {
            if (beatStep === 0 || beatStep === 4)
                playTone(135, 0.15, 0.2, musicBus, when, "sine", 48);
            else if (beatStep === 2 || beatStep === 6)
                playNoise(0.085, 0.045, musicBus, when, 1400);
            if (beatStep % 2 === 1)
                playNoise(0.026, 0.018, musicBus, when, 7000);
        }
        musicStepIndex = (step + 1) % track.melody.length;
    }
    function startMusicLoop(trackName) {
        const track = MUSIC_TRACKS[trackName];
        if (!soundEnabled || !track)
            return;
        if ((trackName === "menu" && state.status !== "ready") || (trackName === "game" && state.status !== "playing"))
            return;
        const context = ensureAudioContext();
        if (!context)
            return;
        const sameTrack = musicTrack === trackName;
        if (sameTrack && musicInterval !== null)
            return;
        if (musicInterval !== null)
            window.clearInterval(musicInterval);
        musicTrack = trackName;
        if (!sameTrack)
            musicStepIndex = 0;
        setBusGain(musicBus, 0.42);
        scheduleMusicStep();
        musicInterval = window.setInterval(scheduleMusicStep, (60 / track.bpm / 2) * 1000);
    }
    function stopMusicLoop() {
        if (musicInterval !== null)
            window.clearInterval(musicInterval);
        musicInterval = null;
        setBusGain(musicBus, 0.0001);
    }
    function toggleSound() {
        soundEnabled = !soundEnabled;
        saveSoundPreference();
        updateSoundControl();
        if (!soundEnabled) {
            stopMusicLoop();
            setBusGain(effectsBus, 0.0001);
            return;
        }
        if (!ensureAudioContext())
            return;
        setBusGain(effectsBus, 0.68);
        if (state.status === "playing")
            startMusicLoop("game");
        else if (state.status === "ready")
            startMusicLoop("menu");
    }
    function cellTemplate() {
        return { mine: false, adjacent: 0, revealed: false, flagged: false, exploded: false };
    }
    function createCells() {
        state.cells = Array.from({ length: state.rows * state.cols }, cellTemplate);
    }
    function neighborsOf(index) {
        const row = Math.floor(index / state.cols);
        const col = index % state.cols;
        const neighbors = [];
        for (let dr = -1; dr <= 1; dr += 1) {
            for (let dc = -1; dc <= 1; dc += 1) {
                if (dr === 0 && dc === 0)
                    continue;
                const nextRow = row + dr;
                const nextCol = col + dc;
                if (nextRow >= 0 && nextRow < state.rows && nextCol >= 0 && nextCol < state.cols) {
                    neighbors.push(nextRow * state.cols + nextCol);
                }
            }
        }
        return neighbors;
    }
    function generateField(firstIndex) {
        const safe = new Set([firstIndex, ...neighborsOf(firstIndex)]);
        let candidates = state.cells.map((_, index) => index).filter((index) => !safe.has(index));
        if (candidates.length < state.mineTotal) {
            candidates = state.cells.map((_, index) => index).filter((index) => index !== firstIndex);
        }
        for (let i = candidates.length - 1; i > 0; i -= 1) {
            const j = Math.floor(Math.random() * (i + 1));
            [candidates[i], candidates[j]] = [candidates[j], candidates[i]];
        }
        for (const index of candidates.slice(0, state.mineTotal))
            state.cells[index].mine = true;
        state.cells.forEach((cell, index) => {
            if (!cell.mine)
                cell.adjacent = neighborsOf(index).filter((neighbor) => state.cells[neighbor].mine).length;
        });
        state.generated = true;
    }
    function iconForFace(face) {
        const shell = '<circle cx="22" cy="22" r="18" fill="#e7efcc" stroke="#b9c98e" stroke-width="1.3"/><path d="M10 9c3-3 7-4.5 12-4.5S31 6 34 9" fill="none" stroke="#f9fcf1" stroke-width="2" stroke-linecap="round"/>';
        const eyes = '<circle cx="17" cy="18" r="1.35" fill="#435445"/><circle cx="27" cy="18" r="1.35" fill="#435445"/>';
        const mouth = '<path d="M15 25c1.8 2.2 4.1 3.4 7 3.4s5.2-1.2 7-3.4" fill="none" stroke="#435445" stroke-width="1.8" stroke-linecap="round"/>';
        if (face === "shock") {
            faceIcon.innerHTML = `${shell}${eyes}<circle cx="22" cy="27" r="3" fill="none" stroke="#435445" stroke-width="1.8"/>`;
        }
        else if (face === "win") {
            faceIcon.innerHTML = `${shell}<path d="M13.2 16h7.4v5h-7.4zm10.8 0h7.4v5H24zM20.6 18h2.8" fill="#435445" stroke="#435445" stroke-width="1.2" stroke-linejoin="round"/><path d="M15 24c1.7 2.4 4.1 3.6 7 3.6s5.3-1.2 7-3.6" fill="none" stroke="#435445" stroke-width="1.8" stroke-linecap="round"/>`;
        }
        else if (face === "dead") {
            faceIcon.innerHTML = '<circle cx="22" cy="22" r="18" fill="#f3ded6" stroke="#e1b9aa" stroke-width="1.3"/><path d="m14 16 5 5m0-5-5 5m10-5 5 5m0-5-5 5M15 29c2-2.2 4.3-3.3 7-3.3s5 1.1 7 3.3" fill="none" stroke="#75544b" stroke-width="1.8" stroke-linecap="round"/>';
        }
        else {
            faceIcon.innerHTML = `${shell}${eyes}${mouth}`;
        }
    }
    function setFace(face) {
        iconForFace(face);
        const labels = { smile: "Start a new game", shock: "Game in progress", win: "You won. Start another game", dead: "Game over. Start another game" };
        faceButton.setAttribute("aria-label", labels[face]);
    }
    function formatCounter(twelfths) {
        const sign = twelfths < 0 ? "-" : "";
        const absoluteTwelfths = Math.abs(twelfths);
        if (absoluteTwelfths % 12 === 0) {
            const width = sign ? 2 : 3;
            return `${sign}${String(absoluteTwelfths / 12).padStart(width, "0")}`;
        }
        const hundredths = Math.round(absoluteTwelfths * 100 / 12);
        const wholeMines = Math.floor(hundredths / 100);
        const fraction = hundredths % 100;
        return `${sign}${String(wholeMines).padStart(2, "0")}.${String(fraction).padStart(2, "0")}`;
    }
    function formatTime(seconds) {
        const safeSeconds = Math.min(Math.max(0, seconds), MAX_TIME_SECONDS);
        return String(safeSeconds).padStart(4, "0");
    }
    function remainingMineTwelfths() {
        const markedTwelfths = state.cells.reduce((total, cell) => {
            if (cell.flagged === "certain")
                return total + 12;
            if (cell.flagged === "chance")
                return total + 6;
            if (cell.flagged === "third")
                return total + 4;
            if (cell.flagged === "quarter")
                return total + 3;
            return total;
        }, 0);
        return state.mineTotal * 12 - markedTwelfths;
    }
    function updateCounters() {
        const remainingTwelfths = remainingMineTwelfths();
        mineCounter.textContent = formatCounter(remainingTwelfths);
        mineCounter.setAttribute("aria-label", `${formatCounter(remainingTwelfths)} mines remaining`);
        timerOutput.textContent = formatTime(state.elapsed);
        updatePauseControl();
        updateHintControl();
    }
    function updatePauseControl() {
        pauseButton.disabled = state.status !== "playing";
        if (state.status === "ready") {
            pauseButton.setAttribute("aria-label", "Pause available after your first reveal");
            pauseButton.title = "Pause is available after your first reveal";
        }
        else if (state.status === "playing") {
            pauseButton.setAttribute("aria-label", "Pause timer and hide the game. Press Escape to pause.");
            pauseButton.title = "Pause timer and hide the game (Escape)";
        }
        else if (state.status === "paused") {
            pauseButton.setAttribute("aria-label", "Game paused");
            pauseButton.title = "Game paused";
        }
        else {
            pauseButton.setAttribute("aria-label", "Pause unavailable after the game ends");
            pauseButton.title = "Start a new game to pause it";
        }
    }
    function updateHintControl() {
        const availableTargets = hintCandidates().length;
        const canUseHint = state.status === "playing" && state.generated && availableTargets > 0;
        hintButton.disabled = !canUseHint;
        hintCount.textContent = "∞";
        if (state.status === "ready" || !state.generated) {
            hintButton.setAttribute("aria-label", "Use unlimited hints after your first reveal. Using a hint disqualifies this game from high scores.");
            hintButton.title = "Hints unlock after your first reveal. Using one disqualifies this game from high scores.";
        }
        else if (state.status !== "playing") {
            hintButton.setAttribute("aria-label", "Hints unavailable after the game ends");
            hintButton.title = "Start a new game to use more hints";
        }
        else if (availableTargets === 0) {
            hintButton.setAttribute("aria-label", "No unflagged mine is next to a number with a mismatched flag count");
            hintButton.title = "A hint needs an unflagged mine next to a revealed number whose certain-flag count does not match its value.";
        }
        else {
            hintButton.setAttribute("aria-label", "Use a hint on an unflagged mine next to a number with a mismatched flag count. This game will no longer qualify for high scores.");
            hintButton.title = "Place a certain flag on a random unflagged mine next to a number with a mismatched flag count. Using a hint disqualifies this game from high scores.";
        }
    }
    function storageKey() {
        return state.mode === "custom" ? state.customKey : state.mode;
    }
    function loadBest() {
        const label = state.mode === "custom" ? "custom" : state.mode;
        bestLabel.textContent = label;
        const record = scoreTableFor(storageKey())[0];
        const hasRecord = Boolean(record);
        bestTime.textContent = hasRecord ? `${formatTime(record.time)} sec` : "— — —";
        highScoreOutput.textContent = hasRecord ? formatTime(record.time) : "---";
        highScoreOutput.setAttribute("aria-label", hasRecord ? `High score: ${record.time} seconds for ${label}` : `No high score yet for ${label}`);
    }
    function readRecords() {
        if (!recordsLoaded) {
            try {
                const stored = JSON.parse(localStorage.getItem(RECORDS_KEY) || "{}");
                if (stored && typeof stored === "object" && !Array.isArray(stored))
                    Object.assign(recordCache, stored);
            }
            catch {
                // Keep this page's records usable when storage is blocked by the browser.
            }
            recordsLoaded = true;
        }
        return recordCache;
    }
    function isSavedScore(value) {
        if (!value || typeof value !== "object")
            return false;
        const entry = value;
        return typeof entry.name === "string" && typeof entry.time === "number" && Number.isInteger(entry.time) && entry.time >= 0;
    }
    function scoreTableFor(key) {
        const stored = readRecords()[key];
        const table = Array.isArray(stored)
            ? stored.filter(isSavedScore)
                .map((entry) => {
                const timestamp = typeof entry.recordedAt === "string" && Number.isFinite(Date.parse(entry.recordedAt)) ? entry.recordedAt : null;
                return {
                    name: entry.name.slice(0, 14),
                    time: entry.time,
                    recordedAt: timestamp === null ? null : new Date(timestamp).toISOString(),
                };
            })
            : typeof stored === "number" && Number.isInteger(stored) && stored >= 0
                ? [{ name: "PLAYER", time: stored, recordedAt: null }]
                : [];
        return table.sort((left, right) => left.time - right.time).slice(0, 3);
    }
    function qualifiesForHighScores(time, key = storageKey()) {
        const table = scoreTableFor(key);
        return table.length < 3 || time < table[table.length - 1].time;
    }
    function saveHighScore(name, time, key, recordedAt) {
        const records = readRecords();
        const table = scoreTableFor(key);
        table.push({ name: name.trim().slice(0, 14) || "PLAYER", time, recordedAt });
        table.sort((left, right) => left.time - right.time);
        records[key] = table.slice(0, 3);
        try {
            localStorage.setItem(RECORDS_KEY, JSON.stringify(records));
        }
        catch {
            // Keep the current-session table usable when browser storage is unavailable.
        }
        loadBest();
    }
    function renderScoreTable(mode) {
        if (mode === "custom" && state.mode !== "custom")
            mode = "beginner";
        const customTab = element('#custom-score-tab', HTMLButtonElement);
        customTab.hidden = state.mode !== "custom";
        if (state.mode === "custom")
            customTab.textContent = `Custom ${state.rows}×${state.cols}`;
        for (const tab of scoreTabs.querySelectorAll("[data-score-mode]")) {
            const selected = tab.dataset.scoreMode === mode;
            tab.classList.toggle("is-active", selected);
            tab.setAttribute("aria-pressed", String(selected));
        }
        const config = mode === "custom" ? { ...state, mines: state.mineTotal } : PRESETS[mode];
        const key = mode === "custom" ? state.customKey : mode;
        const label = mode === "custom" ? "Custom field" : `${mode[0].toUpperCase()}${mode.slice(1)}`;
        scoreSubtitle.textContent = `${label} · ${config.rows} × ${config.cols} · ${config.mines} mines`;
        const table = scoreTableFor(key);
        const fragment = document.createDocumentFragment();
        for (let rank = 0; rank < 3; rank += 1) {
            const score = table[rank];
            const row = document.createElement("tr");
            if (!score)
                row.className = "score-empty";
            const rankCell = document.createElement("td");
            const nameCell = document.createElement("td");
            const timeCell = document.createElement("td");
            const recordedAtCell = document.createElement("td");
            rankCell.textContent = String(rank + 1).padStart(2, "0");
            nameCell.textContent = score?.name || "—";
            timeCell.textContent = score ? formatTime(score.time) : "— — —";
            if (score?.recordedAt) {
                const timestamp = document.createElement("time");
                timestamp.dateTime = score.recordedAt;
                timestamp.textContent = SCORE_DATE_FORMATTER.format(new Date(score.recordedAt));
                recordedAtCell.append(timestamp);
            }
            else {
                recordedAtCell.textContent = "—";
                if (score)
                    recordedAtCell.title = "Date unavailable for this saved score";
            }
            row.append(rankCell, nameCell, timeCell, recordedAtCell);
            fragment.append(row);
        }
        scoreTableBody.replaceChildren(fragment);
    }
    function openScoreboard(mode = state.mode) {
        renderScoreTable(mode);
        scoresDialog.showModal();
    }
    function openScoreEntry() {
        pendingScore = { key: storageKey(), mode: state.mode, time: state.elapsed, recordedAt: new Date().toISOString() };
        const label = state.mode === "custom" ? `${state.rows} × ${state.cols} custom` : state.mode;
        scoreEntryCopy.textContent = `${label} · ${formatTime(state.elapsed)} seconds. Add your name to the top-three table.`;
        scoreNameInput.value = "";
        scoreEntryDialog.showModal();
        scoreNameInput.focus();
    }
    function savePendingScore(event) {
        event.preventDefault();
        if (!pendingScore) {
            scoreEntryDialog.close();
            return;
        }
        const score = pendingScore;
        const name = scoreNameInput.value.trim().slice(0, 14) || "PLAYER";
        saveHighScore(name, score.time, score.key, score.recordedAt);
        pendingScore = null;
        scoreEntryDialog.close();
        message.textContent = `${name}'s ${formatTime(score.time)} second time was added to the high score table.`;
        openScoreboard(score.mode);
    }
    function cellLabel(cell, index) {
        const row = Math.floor(index / state.cols) + 1;
        const col = (index % state.cols) + 1;
        const location = `Row ${row}, column ${col}`;
        if (cell.flagged === "chance")
            return `${location}, 50/50 chance note`;
        if (cell.flagged === "third")
            return `${location}, 1/3 chance note`;
        if (cell.flagged === "quarter")
            return `${location}, 1/4 chance note`;
        if (cell.flagged)
            return `${location}, flagged`;
        if (!cell.revealed)
            return `${location}, covered`;
        if (cell.mine)
            return `${location}, mine`;
        return cell.adjacent ? `${location}, ${cell.adjacent} adjacent ${cell.adjacent === 1 ? "mine" : "mines"}` : `${location}, empty`;
    }
    function flagCountMismatches() {
        const mismatches = new Map();
        if (state.status !== "playing")
            return mismatches;
        state.cells.forEach((cell, index) => {
            if (!cell.revealed || cell.adjacent === 0)
                return;
            const certainFlags = neighborsOf(index).filter((neighbor) => state.cells[neighbor].flagged === "certain").length;
            if (certainFlags !== cell.adjacent)
                mismatches.set(index, certainFlags);
        });
        return mismatches;
    }
    function hintCandidates() {
        const mismatches = flagCountMismatches();
        const candidates = [];
        state.cells.forEach((cell, index) => {
            if (!cell.mine || cell.revealed || cell.flagged === "certain")
                return;
            if (neighborsOf(index).some((neighbor) => mismatches.has(neighbor)))
                candidates.push(cell);
        });
        return candidates;
    }
    function renderBoard(restoreFocus = false) {
        const mismatches = flagCountMismatches();
        flagWarning.hidden = mismatches.size === 0;
        if (mismatches.size === 1) {
            flagWarning.textContent = "Flag count mismatch";
            flagWarning.setAttribute("aria-label", "One revealed number has a certain flag count that does not match its value. Fraction notes don't count.");
        }
        else if (mismatches.size > 1) {
            flagWarning.textContent = `${mismatches.size} flag count mismatches`;
            flagWarning.setAttribute("aria-label", `${mismatches.size} revealed numbers have certain flag counts that do not match their values. Fraction notes don't count.`);
        }
        else {
            flagWarning.textContent = "";
            flagWarning.removeAttribute("aria-label");
        }
        flagWarning.title = flagWarning.getAttribute("aria-label") || "";
        boardCoordinate.hidden = mismatches.size > 0;
        const fragment = document.createDocumentFragment();
        for (let rowIndex = 0; rowIndex < state.rows; rowIndex += 1) {
            const row = document.createElement("div");
            row.className = "board-row";
            row.setAttribute("role", "row");
            for (let colIndex = 0; colIndex < state.cols; colIndex += 1) {
                const index = rowIndex * state.cols + colIndex;
                const cell = state.cells[index];
                const button = document.createElement("button");
                button.type = "button";
                button.className = "cell";
                button.dataset.index = String(index);
                button.setAttribute("role", "gridcell");
                const mismatchFlags = mismatches.get(index);
                const label = cellLabel(cell, index);
                button.setAttribute("aria-label", mismatchFlags !== undefined
                    ? `${label}, flag count mismatch: ${mismatchFlags} certain flags nearby, number is ${cell.adjacent}`
                    : label);
                button.setAttribute("aria-pressed", String(Boolean(cell.flagged)));
                button.tabIndex = index === state.focusIndex ? 0 : -1;
                if (cell.revealed)
                    button.classList.add("is-revealed");
                if (mismatchFlags !== undefined)
                    button.classList.add("is-flag-count-mismatch");
                if (cell.flagged)
                    button.classList.add("is-flagged");
                if (cell.flagged === "chance")
                    button.classList.add("is-chance-flag");
                if (cell.flagged === "third")
                    button.classList.add("is-third-flag");
                if (cell.flagged === "quarter")
                    button.classList.add("is-quarter-flag");
                if (cell.exploded)
                    button.classList.add("is-exploded");
                if (cell.revealed && cell.mine)
                    button.classList.add("is-mine");
                const probabilityMark = cell.flagged && cell.flagged !== "certain" ? PROBABILITY_MARKS[cell.flagged] : undefined;
                if (state.status === "lost" && cell.flagged && !cell.mine) {
                    button.classList.add("is-incorrect-mark");
                    button.innerHTML = probabilityMark
                        ? `<span class="probability-mark">${probabilityMark}</span><span class="sr-only"> Incorrect probability note</span>`
                        : `${FLAG_ICON}<span class="sr-only"> Incorrect flag</span>`;
                }
                else if (probabilityMark) {
                    button.innerHTML = `<span class="probability-mark">${probabilityMark}</span>`;
                }
                else if (cell.flagged) {
                    button.innerHTML = FLAG_ICON;
                }
                else if (cell.revealed && cell.mine) {
                    button.innerHTML = MINE_ICON;
                }
                else if (cell.revealed && cell.adjacent > 0) {
                    button.textContent = String(cell.adjacent);
                    button.classList.add(`number-${cell.adjacent}`);
                }
                row.append(button);
            }
            fragment.append(row);
        }
        boardElement.replaceChildren(fragment);
        boardElement.setAttribute("aria-label", `Hidden Field board, ${state.rows} rows by ${state.cols} columns`);
        boardElement.style.gridTemplateColumns = `repeat(${state.cols}, var(--cell-size))`;
        sizeBoardCells();
        boardWrap.setAttribute("aria-label", `${state.cols} columns. Scroll horizontally to view the full board.`);
        if (restoreFocus)
            boardElement.querySelector(`[data-index="${state.focusIndex}"]`)?.focus({ preventScroll: true });
    }
    function sizeBoardCells() {
        const style = getComputedStyle(boardWrap);
        const availableWidth = boardWrap.clientWidth - Number.parseFloat(style.paddingLeft) - Number.parseFloat(style.paddingRight);
        const cellSize = Math.max(18, Math.min(35, Math.floor((availableWidth - 2 * (state.cols - 1)) / state.cols)));
        boardElement.style.setProperty("--cell-size", `${cellSize}px`);
    }
    function startTimer() {
        if (state.startedAt !== null)
            return;
        state.startedAt = Date.now() - state.elapsed * 1000;
        state.timerId = window.setInterval(() => {
            if (state.status !== "playing" || state.startedAt === null)
                return;
            state.elapsed = Math.min(Math.floor((Date.now() - state.startedAt) / 1000), MAX_TIME_SECONDS);
            if (state.elapsed === MAX_TIME_SECONDS) {
                stopTimer();
                return;
            }
            updateCounters();
        }, 200);
    }
    function stopTimer() {
        if (state.timerId !== null)
            window.clearInterval(state.timerId);
        state.timerId = null;
        if (state.startedAt !== null)
            state.elapsed = Math.min(Math.floor((Date.now() - state.startedAt) / 1000), MAX_TIME_SECONDS);
        state.startedAt = null;
        updateCounters();
    }
    function pauseGame() {
        if (state.status !== "playing")
            return;
        playSoundEffect("pause");
        state.status = "paused";
        stopTimer();
        stopMusicLoop();
        pauseDialog.showModal();
        resumeButton.focus();
    }
    function resumeGame() {
        if (state.status !== "paused")
            return;
        pauseDialog.close();
        state.status = "playing";
        startTimer();
        startMusicLoop("game");
        playSoundEffect("resume");
        updateCounters();
        pauseButton.focus();
    }
    function cycleFlag(index) {
        if (state.status !== "ready" && state.status !== "playing")
            return;
        const cell = state.cells[index];
        if (cell.revealed)
            return;
        cell.flagged = cell.flagged === false
            ? "certain"
            : cell.flagged === "certain"
                ? "chance"
                : cell.flagged === "chance"
                    ? "third"
                    : cell.flagged === "third"
                        ? "quarter"
                        : false;
        updateCounters();
        renderBoard(boardElement.contains(document.activeElement));
        const flagMessages = {
            certain: "Certain flag placed. Keep reading the field.",
            chance: "Marked 50/50. It counts as half a mine and can be uncovered by a chord.",
            third: "Marked 1/3. It counts as a third of a mine and can be uncovered by a chord.",
            quarter: "Marked 1/4. It counts as a quarter of a mine and can be uncovered by a chord.",
        };
        message.textContent = cell.flagged ? flagMessages[cell.flagged] : "Flag removed.";
        playSoundEffect(cell.flagged ? "mark" : "unmark");
        if (state.status === "ready")
            startMusicLoop("menu");
    }
    function useHint() {
        if (hintButton.disabled)
            return;
        const candidates = hintCandidates();
        if (candidates.length === 0) {
            updateHintControl();
            return;
        }
        const target = candidates[Math.floor(Math.random() * candidates.length)];
        target.flagged = "certain";
        state.hintsUsed += 1;
        updateCounters();
        renderBoard(boardElement.contains(document.activeElement));
        message.textContent = "Hint used: one remaining mine was flagged. This run no longer qualifies for high scores.";
        playSoundEffect("hint");
    }
    function requestHint() {
        if (hintButton.disabled)
            return;
        if (state.hintsUsed > 0) {
            useHint();
            return;
        }
        hintConfirmDialog.showModal();
    }
    function revealCells(indices) {
        const stack = [...indices];
        const visited = new Set();
        let explodedIndex = null;
        while (stack.length) {
            const index = stack.pop();
            if (index === undefined || visited.has(index))
                continue;
            visited.add(index);
            const cell = state.cells[index];
            if (!cell || cell.flagged === "certain" || cell.revealed)
                continue;
            cell.flagged = false;
            if (cell.mine) {
                cell.exploded = true;
                explodedIndex = index;
                break;
            }
            cell.revealed = true;
            if (cell.adjacent === 0) {
                for (const neighbor of neighborsOf(index)) {
                    if (!visited.has(neighbor) && state.cells[neighbor].flagged !== "certain")
                        stack.push(neighbor);
                }
            }
        }
        updateCounters();
        if (explodedIndex !== null)
            finishGame("lost", explodedIndex);
        else if (state.cells.filter((cell) => !cell.mine && cell.revealed).length === state.rows * state.cols - state.mineTotal)
            finishGame("won");
    }
    function finishGame(result, explodedIndex = null) {
        state.status = result;
        stopTimer();
        stopMusicLoop();
        musicTrack = null;
        playSoundEffect(result === "won" ? "win" : "loss");
        let shouldEnterScore = false;
        if (result === "won") {
            for (const cell of state.cells)
                if (cell.mine)
                    cell.flagged = "certain";
            state.status = "won";
            setFace("win");
            const qualifies = qualifiesForHighScores(state.elapsed);
            shouldEnterScore = state.hintsUsed === 0 && qualifies;
            if (shouldEnterScore)
                message.textContent = "Top-three time! Add your name to the high score table.";
            else if (state.hintsUsed > 0 && qualifies) {
                message.textContent = `Field cleared in ${formatTime(state.elapsed)} seconds. Hinted games don't enter the high score table.`;
            }
            else
                message.textContent = `Field cleared in ${formatTime(state.elapsed)} seconds. Nicely done.`;
        }
        else {
            for (const cell of state.cells)
                if (cell.mine)
                    cell.revealed = true;
            if (explodedIndex !== null)
                state.cells[explodedIndex].exploded = true;
            setFace("dead");
            message.textContent = "That one was live. Incorrect flags and notes are marked in red.";
        }
        updateCounters();
        renderBoard(boardElement.contains(document.activeElement));
        if (shouldEnterScore)
            openScoreEntry();
    }
    function reveal(index) {
        if (state.status !== "ready" && state.status !== "playing")
            return;
        const cell = state.cells[index];
        if (cell.flagged === "certain")
            return;
        if (cell.revealed) {
            chord(index);
            return;
        }
        if (!state.generated) {
            generateField(index);
            state.status = "playing";
            startMusicLoop("game");
            startTimer();
        }
        setFace("shock");
        revealCells([index]);
        if (state.status === "playing") {
            setFace("smile");
            const revealed = state.cells.filter((item) => item.revealed).length;
            message.textContent = revealed > 1 ? `${revealed} squares clear. Keep going.` : "Good start. Read the numbers around you.";
            renderBoard(boardElement.contains(document.activeElement));
            playSoundEffect("reveal");
        }
    }
    function chord(index) {
        const cell = state.cells[index];
        if (!cell.revealed || cell.adjacent === 0 || state.status !== "playing")
            return;
        const neighbors = neighborsOf(index);
        const flaggedCount = neighbors.filter((neighbor) => state.cells[neighbor].flagged === "certain").length;
        if (flaggedCount !== cell.adjacent)
            return;
        revealCells(neighbors.filter((neighbor) => state.cells[neighbor].flagged !== "certain"));
        if (state.status === "playing") {
            message.textContent = "Neighbors checked. Keep going.";
            renderBoard(boardElement.contains(document.activeElement));
            playSoundEffect("reveal");
        }
    }
    function newGame(config = null, mode = state.mode, customKey = state.customKey) {
        const focusWasInBoard = boardElement.contains(document.activeElement);
        stopMusicLoop();
        musicTrack = null;
        musicStepIndex = 0;
        const next = config || (mode === "custom"
            ? { rows: state.rows, cols: state.cols, mines: state.mineTotal }
            : PRESETS[mode] || PRESETS.beginner);
        state.rows = next.rows;
        state.cols = next.cols;
        state.mineTotal = next.mines;
        state.mode = mode;
        state.customKey = customKey;
        state.status = "ready";
        state.generated = false;
        state.startedAt = null;
        state.elapsed = 0;
        state.hintsUsed = 0;
        state.focusIndex = 0;
        if (state.timerId !== null)
            window.clearInterval(state.timerId);
        state.timerId = null;
        state.flagMode = false;
        flagModeButton.setAttribute("aria-pressed", "false");
        flagModeState.textContent = "off";
        createCells();
        updateCounters();
        loadBest();
        setFace("smile");
        message.textContent = "Pick a square to begin. Your first click is always safe.";
        renderBoard(focusWasInBoard);
    }
    function openCustomDialog() {
        fieldError.textContent = "";
        customMines.max = String(Number(customRows.value) * Number(customCols.value) - 1);
        if (typeof customDialog.showModal === "function")
            customDialog.showModal();
        else
            customDialog.setAttribute("open", "");
    }
    function closeCustomDialog() {
        if (typeof customDialog.close === "function")
            customDialog.close();
        else
            customDialog.removeAttribute("open");
        difficultySelect.value = state.mode === "custom" ? "custom" : state.mode;
    }
    boardElement.addEventListener("click", (event) => {
        const button = event.target instanceof Element ? event.target.closest(".cell") : null;
        if (!button)
            return;
        const index = Number(button.dataset.index);
        state.focusIndex = index;
        if (state.flagMode)
            cycleFlag(index);
        else
            reveal(index);
    });
    boardElement.addEventListener("contextmenu", (event) => {
        const button = event.target instanceof Element ? event.target.closest(".cell") : null;
        if (!button)
            return;
        event.preventDefault();
        state.focusIndex = Number(button.dataset.index);
        cycleFlag(state.focusIndex);
    });
    boardElement.addEventListener("keydown", (event) => {
        const button = event.target instanceof Element ? event.target.closest(".cell") : null;
        if (!button)
            return;
        const index = Number(button.dataset.index);
        const row = Math.floor(index / state.cols);
        const col = index % state.cols;
        const moves = { ArrowUp: index - state.cols, ArrowDown: index + state.cols, ArrowLeft: index - 1, ArrowRight: index + 1 };
        if (Object.hasOwn(moves, event.key)) {
            event.preventDefault();
            const nextRow = Math.floor(moves[event.key] / state.cols);
            const nextCol = moves[event.key] % state.cols;
            const inside = moves[event.key] >= 0 && moves[event.key] < state.cells.length && Math.abs(nextRow - row) <= 1 && Math.abs(nextCol - col) <= 1;
            if (inside) {
                state.focusIndex = moves[event.key];
                boardElement.querySelector(`[data-index="${state.focusIndex}"]`)?.focus();
            }
        }
        else if (event.key.toLowerCase() === "f") {
            event.preventDefault();
            state.focusIndex = index;
            cycleFlag(index);
        }
    });
    element("#new-game", HTMLButtonElement).addEventListener("click", () => newGame());
    faceButton.addEventListener("click", () => newGame());
    pauseButton.addEventListener("click", pauseGame);
    resumeButton.addEventListener("click", resumeGame);
    soundToggle.addEventListener("click", toggleSound);
    hintButton.addEventListener("click", requestHint);
    hintConfirmDialog.addEventListener("cancel", () => {
        message.textContent = "Hint canceled. This game is still eligible for high scores.";
    });
    cancelHintButton.addEventListener("click", () => {
        hintConfirmDialog.close();
        message.textContent = "Hint canceled. This game is still eligible for high scores.";
    });
    confirmHintButton.addEventListener("click", () => {
        hintConfirmDialog.close();
        useHint();
    });
    flagModeButton.addEventListener("click", () => {
        state.flagMode = !state.flagMode;
        flagModeButton.setAttribute("aria-pressed", String(state.flagMode));
        flagModeState.textContent = state.flagMode ? "on" : "off";
        message.textContent = state.flagMode ? "Flag mode is on. Tap to cycle clear → flag → ½ → ⅓ → ¼." : "Flag mode is off. Tap to uncover a square.";
    });
    difficultySelect.addEventListener("change", () => {
        if (difficultySelect.value === "custom") {
            openCustomDialog();
            return;
        }
        const mode = difficultySelect.value;
        if (isDifficulty(mode) && mode !== "custom")
            newGame(PRESETS[mode], mode, "");
    });
    element("#dialog-close", HTMLButtonElement).addEventListener("click", closeCustomDialog);
    customDialog.addEventListener("click", (event) => {
        if (event.target === customDialog)
            closeCustomDialog();
    });
    scoreboardButton.addEventListener("click", () => openScoreboard());
    scoreTabs.addEventListener("click", (event) => {
        const tab = event.target instanceof Element ? event.target.closest("[data-score-mode]") : null;
        if (tab && !tab.hidden && isDifficulty(tab.dataset.scoreMode))
            renderScoreTable(tab.dataset.scoreMode);
    });
    element("#close-scores", HTMLButtonElement).addEventListener("click", () => scoresDialog.close());
    scoresDialog.addEventListener("click", (event) => {
        if (event.target === scoresDialog)
            scoresDialog.close();
    });
    scoreEntryForm.addEventListener("submit", savePendingScore);
    element("#skip-score-entry", HTMLButtonElement).addEventListener("click", () => {
        pendingScore = null;
        scoreEntryDialog.close();
        message.textContent = "Score not added to the high score table.";
    });
    scoreEntryDialog.addEventListener("close", () => {
        pendingScore = null;
    });
    customRows.addEventListener("input", () => {
        const safeMax = Math.max(1, Number(customRows.value) * Number(customCols.value) - 1);
        customMines.max = String(safeMax);
        if (Number(customMines.value) > safeMax)
            customMines.value = String(safeMax);
    });
    customCols.addEventListener("input", () => {
        const safeMax = Math.max(1, Number(customRows.value) * Number(customCols.value) - 1);
        customMines.max = String(safeMax);
        if (Number(customMines.value) > safeMax)
            customMines.value = String(safeMax);
    });
    customForm.addEventListener("submit", (event) => {
        event.preventDefault();
        const rows = Number(customRows.value);
        const cols = Number(customCols.value);
        const mines = Number(customMines.value);
        if (!Number.isInteger(rows) || !Number.isInteger(cols) || !Number.isInteger(mines) || rows < 5 || rows > 30 || cols < 5 || cols > 40 || mines < 1 || mines >= rows * cols) {
            fieldError.textContent = "Use 5–30 rows, 5–40 columns, and fewer mines than squares.";
            return;
        }
        const config = { rows, cols, mines, label: "custom" };
        const key = `custom-${rows}x${cols}-${mines}`;
        difficultySelect.value = "custom";
        if (typeof customDialog.close === "function")
            customDialog.close();
        else
            customDialog.removeAttribute("open");
        newGame(config, "custom", key);
    });
    document.addEventListener("keydown", (event) => {
        const dialogOpen = customDialog.open || scoresDialog.open || scoreEntryDialog.open || pauseDialog.open || hintConfirmDialog.open;
        if (event.key.toLowerCase() === "r" && !dialogOpen && !(event.target instanceof Element && event.target.matches("input, select, textarea"))) {
            newGame();
            startMusicLoop("menu");
        }
        if (event.key !== "Escape" || event.repeat)
            return;
        if (pauseDialog.open) {
            event.preventDefault();
            resumeGame();
        }
        else if (customDialog.open) {
            event.preventDefault();
            closeCustomDialog();
        }
        else if (!scoresDialog.open && !scoreEntryDialog.open && !hintConfirmDialog.open && state.status === "playing" && !(event.target instanceof Element && event.target.matches("input, select, textarea"))) {
            event.preventDefault();
            pauseGame();
        }
    });
    document.addEventListener("visibilitychange", () => {
        if (document.hidden)
            stopMusicLoop();
        else if (state.status === "playing")
            startMusicLoop("game");
        else if (state.status === "ready" && musicTrack === "menu")
            startMusicLoop("menu");
    });
    document.addEventListener("click", () => {
        const dialogOpen = customDialog.open || scoresDialog.open || scoreEntryDialog.open || pauseDialog.open || hintConfirmDialog.open;
        if (state.status === "ready" && !dialogOpen)
            startMusicLoop("menu");
    });
    window.addEventListener("resize", sizeBoardCells);
    updateSoundControl();
    newGame(PRESETS.beginner, "beginner", "");
})();
