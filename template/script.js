const elements = {
  modeButtons: document.querySelectorAll("[data-mode]"),
  timerTitle: document.getElementById("timer-title"),
  mainTime: document.getElementById("main-time"),
  fractionTime: document.getElementById("fraction-time"),
  statusMessage: document.getElementById("status-message"),
  timerDisplay: document.querySelector(".timer-display"),
  countdownInputs: document.getElementById("countdown-inputs"),
  hoursInput: document.getElementById("hours-input"),
  minutesInput: document.getElementById("minutes-input"),
  secondsInput: document.getElementById("seconds-input"),
  startButton: document.getElementById("start-button"),
  pauseButton: document.getElementById("pause-button"),
  resetButton: document.getElementById("reset-button"),
};

const state = {
  mode: "stopwatch",
  animationFrameId: null,
  stopwatch: {
    status: "idle",
    elapsedMs: 0,
    startedAt: 0,
  },
  countdown: {
    status: "idle",
    durationMs: 0,
    remainingMs: 0,
    startedAt: 0,
    finished: false,
  },
};

function parseInputValue(input, max) {
  const numericValue = Number.parseInt(input.value, 10);

  if (!Number.isFinite(numericValue)) {
    return 0;
  }

  return Math.min(Math.max(numericValue, 0), max);
}

function getCountdownDurationFromInputs() {
  const hours = parseInputValue(elements.hoursInput, 99);
  const minutes = parseInputValue(elements.minutesInput, 59);
  const seconds = parseInputValue(elements.secondsInput, 59);

  elements.hoursInput.value = String(hours);
  elements.minutesInput.value = String(minutes);
  elements.secondsInput.value = String(seconds);

  return ((hours * 60 + minutes) * 60 + seconds) * 1000;
}

function splitTime(totalMs) {
  const safeMs = Math.max(totalMs, 0);
  const totalSeconds = Math.floor(safeMs / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const milliseconds = Math.floor(safeMs % 1000);

  return {
    hours,
    minutes,
    seconds,
    milliseconds,
  };
}

function pad(value, digits = 2) {
  return String(value).padStart(digits, "0");
}

function formatMainTime(totalMs) {
  const { hours, minutes, seconds } = splitTime(totalMs);
  return `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
}

function formatFraction(totalMs) {
  const { milliseconds } = splitTime(totalMs);
  return pad(milliseconds, 3);
}

function getStopwatchElapsed(now = performance.now()) {
  const stopwatch = state.stopwatch;

  if (stopwatch.status !== "running") {
    return stopwatch.elapsedMs;
  }

  return stopwatch.elapsedMs + (now - stopwatch.startedAt);
}

function getCountdownRemaining(now = performance.now()) {
  const countdown = state.countdown;

  if (countdown.status !== "running") {
    return countdown.remainingMs;
  }

  return Math.max(0, countdown.remainingMs - (now - countdown.startedAt));
}

function getActiveTimeParts(now = performance.now()) {
  if (state.mode === "stopwatch") {
    const elapsedMs = getStopwatchElapsed(now);
    return {
      main: formatMainTime(elapsedMs),
      fraction: formatFraction(elapsedMs),
    };
  }

  const remainingMs = getCountdownRemaining(now);
  return {
    main: formatMainTime(remainingMs),
    fraction: formatFraction(remainingMs),
  };
}

function getModeState(mode) {
  return mode === "stopwatch" ? state.stopwatch : state.countdown;
}

function clearFinishState() {
  elements.timerDisplay.classList.remove("is-finished");
  state.countdown.finished = false;
}

function getStatusMessage() {
  if (state.mode === "stopwatch") {
    switch (state.stopwatch.status) {
      case "running":
        return "Stopwatch is running.";
      case "paused":
        return "Paused and ready to resume.";
      default:
        return "Ready to start.";
    }
  }

  if (state.countdown.finished) {
    return "Countdown complete.";
  }

  switch (state.countdown.status) {
    case "running":
      return "Countdown is running.";
    case "paused":
      return "Paused with time remaining.";
    default:
      return state.countdown.durationMs > 0
        ? "Set your time and press start."
        : "Enter a duration to begin.";
  }
}

function renderButtons() {
  const activeState = getModeState(state.mode);
  const isPaused = activeState.status === "paused";
  const isRunning = activeState.status === "running";
  const countdownDuration = getCountdownDurationFromInputs();

  elements.startButton.textContent = isPaused ? "Resume" : "Start";
  elements.pauseButton.disabled = !isRunning;
  elements.resetButton.disabled =
    state.mode === "stopwatch"
      ? activeState.status === "idle" && activeState.elapsedMs === 0
      : activeState.status === "idle" && countdownDuration === 0;

  if (state.mode === "countdown") {
    elements.startButton.disabled =
      isRunning || (!isPaused && countdownDuration === 0);
  } else {
    elements.startButton.disabled = isRunning;
  }
}

function render(now = performance.now()) {
  const timeParts = getActiveTimeParts(now);

  elements.mainTime.textContent = timeParts.main;
  elements.fractionTime.textContent = timeParts.fraction;
  elements.timerTitle.textContent =
    state.mode === "stopwatch" ? "Stopwatch mode" : "Countdown mode";
  elements.statusMessage.textContent = getStatusMessage();
  elements.countdownInputs.classList.toggle(
    "is-hidden",
    state.mode !== "countdown"
  );

  elements.modeButtons.forEach((button) => {
    const isActive = button.dataset.mode === state.mode;
    button.classList.toggle("is-active", isActive);
    button.setAttribute("aria-selected", String(isActive));
  });

  renderButtons();
}

function stopAnimationLoop() {
  if (state.animationFrameId !== null) {
    cancelAnimationFrame(state.animationFrameId);
    state.animationFrameId = null;
  }
}

function tick(now) {
  if (state.stopwatch.status === "running" && state.mode === "stopwatch") {
    render(now);
    state.animationFrameId = requestAnimationFrame(tick);
    return;
  }

  if (state.countdown.status === "running" && state.mode === "countdown") {
    const remainingMs = getCountdownRemaining(now);

    if (remainingMs <= 0) {
      state.countdown.remainingMs = 0;
      state.countdown.status = "idle";
      state.countdown.finished = true;
      elements.timerDisplay.classList.add("is-finished");
      render(now);
      stopAnimationLoop();
      return;
    }

    render(now);
    state.animationFrameId = requestAnimationFrame(tick);
    return;
  }

  render(now);
  stopAnimationLoop();
}

function startAnimationLoop() {
  stopAnimationLoop();
  state.animationFrameId = requestAnimationFrame(tick);
}

function pauseCurrentMode() {
  const now = performance.now();

  if (state.mode === "stopwatch" && state.stopwatch.status === "running") {
    state.stopwatch.elapsedMs = getStopwatchElapsed(now);
    state.stopwatch.startedAt = 0;
    state.stopwatch.status = "paused";
  }

  if (state.mode === "countdown" && state.countdown.status === "running") {
    state.countdown.remainingMs = getCountdownRemaining(now);
    state.countdown.startedAt = 0;
    state.countdown.status = "paused";
  }

  render(now);
  stopAnimationLoop();
}

function resetStopwatch() {
  state.stopwatch.status = "idle";
  state.stopwatch.elapsedMs = 0;
  state.stopwatch.startedAt = 0;
}

function syncCountdownFromInputs() {
  const durationMs = getCountdownDurationFromInputs();
  state.countdown.durationMs = durationMs;
  state.countdown.remainingMs = durationMs;

  if (durationMs > 0) {
    clearFinishState();
  }
}

function resetCountdown() {
  state.countdown.status = "idle";
  state.countdown.startedAt = 0;
  syncCountdownFromInputs();
  clearFinishState();
}

function handleModeSwitch(nextMode) {
  if (nextMode === state.mode) {
    return;
  }

  pauseCurrentMode();
  clearFinishState();
  state.mode = nextMode;

  if (state.mode === "countdown" && state.countdown.status === "idle") {
    syncCountdownFromInputs();
  }

  render();
}

function handleStart() {
  const now = performance.now();

  if (state.mode === "stopwatch") {
    clearFinishState();

    if (state.stopwatch.status === "idle") {
      state.stopwatch.elapsedMs = 0;
    }

    state.stopwatch.startedAt = now;
    state.stopwatch.status = "running";
    startAnimationLoop();
    return;
  }

  clearFinishState();

  if (state.countdown.status === "idle") {
    const durationMs = getCountdownDurationFromInputs();

    if (durationMs <= 0) {
      render(now);
      return;
    }

    state.countdown.durationMs = durationMs;
    state.countdown.remainingMs = durationMs;
  }

  state.countdown.startedAt = now;
  state.countdown.status = "running";
  startAnimationLoop();
}

function handleReset() {
  stopAnimationLoop();

  if (state.mode === "stopwatch") {
    resetStopwatch();
  } else {
    resetCountdown();
  }

  render();
}

function handleCountdownInput() {
  if (state.countdown.status === "running") {
    return;
  }

  syncCountdownFromInputs();

  if (state.mode === "countdown") {
    render();
  }
}

function bindEvents() {
  elements.modeButtons.forEach((button) => {
    button.addEventListener("click", () => {
      handleModeSwitch(button.dataset.mode);
    });
  });

  elements.startButton.addEventListener("click", handleStart);
  elements.pauseButton.addEventListener("click", pauseCurrentMode);
  elements.resetButton.addEventListener("click", handleReset);

  [elements.hoursInput, elements.minutesInput, elements.secondsInput].forEach(
    (input) => {
      input.addEventListener("input", handleCountdownInput);
    }
  );
}

function init() {
  syncCountdownFromInputs();
  bindEvents();
  render();
}

init();
