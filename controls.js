"use strict";
(() => {
  const activePointers = new Map();
  function input(code, down) {
    const event = { code, repeat: false, preventDefault() {} };
    if (down) keyDownHandler(event); else keyUpHandler(event);
  }
  document.querySelectorAll("[data-key]").forEach(button => {
    button.addEventListener("pointerdown", event => {
      event.preventDefault();
      const code = button.dataset.key;
      if (activePointers.has(event.pointerId)) return;
      activePointers.set(event.pointerId, { button, code });
      button.classList.add("is-active");
      if (button.setPointerCapture) button.setPointerCapture(event.pointerId);
      input(code, true);
    });
    function release(event) {
      const pressed = activePointers.get(event.pointerId);
      if (!pressed || pressed.button !== button) return;
      activePointers.delete(event.pointerId);
      button.classList.remove("is-active");
      input(pressed.code, false);
    }
    button.addEventListener("pointerup", release);
    button.addEventListener("pointercancel", release);
    button.addEventListener("lostpointercapture", release);
    button.addEventListener("contextmenu", event => event.preventDefault());
  });

  // 8-direction tactile joystick; use SNES-style digital directions, not
  // fake analog movement. Pointer capture makes diagonal drags reliable.
  const joystick = typeof document.querySelector === "function" ?
    document.querySelector("#touch-joystick") : null;
  let joystickPointer = null;
  let joystickPressed = new Set();
  const directions = ["ArrowLeft","ArrowRight","ArrowUp","ArrowDown"];
  function joystickRelease() {
    for (const code of joystickPressed) input(code, false);
    joystickPressed.clear();
    joystickPointer = null;
    if (joystick) {
      joystick.style.setProperty("--stick-x", "0px");
      joystick.style.setProperty("--stick-y", "0px");
    }
  }
  function joystickUpdate(event) {
    if (!joystick || joystickPointer !== event.pointerId) return;
    const box = joystick.getBoundingClientRect();
    const cx = box.left + box.width / 2, cy = box.top + box.height / 2;
    const radius = Math.max(1, Math.min(box.width, box.height) / 2 - 8);
    const dx = (event.clientX - cx) / radius, dy = (event.clientY - cy) / radius;
    const magnitude = Math.hypot(dx, dy);
    const scale = Math.min(1, magnitude) / (magnitude || 1);
    const thumbTravel = Math.min(box.width, box.height) * 0.31;
    joystick.style.setProperty("--stick-x", (dx * scale * thumbTravel).toFixed(1) + "px");
    joystick.style.setProperty("--stick-y", (dy * scale * thumbTravel).toFixed(1) + "px");
    const next = new Set();
    if (magnitude > 0.22) {
      const nx = dx / magnitude, ny = dy / magnitude;
      // A 45-degree diagonal presses two SNES directions.
      if (nx < -0.38) next.add("ArrowLeft");
      if (nx > 0.38) next.add("ArrowRight");
      if (ny < -0.38) next.add("ArrowUp");
      if (ny > 0.38) next.add("ArrowDown");
    }
    for (const code of joystickPressed) if (!next.has(code)) input(code, false);
    for (const code of next) if (!joystickPressed.has(code)) input(code, true);
    joystickPressed = next;
  }
  if (joystick) {
    joystick.addEventListener("pointerdown", event => {
      if (joystickPointer !== null) return;
      event.preventDefault();
      joystickPointer = event.pointerId;
      if (joystick.setPointerCapture) joystick.setPointerCapture(event.pointerId);
      joystickUpdate(event);
    });
    joystick.addEventListener("pointermove", joystickUpdate);
    for (const name of ["pointerup","pointercancel","lostpointercapture"]) {
      joystick.addEventListener(name, event => {
        if (event.pointerId === joystickPointer) joystickRelease();
      });
    }
    joystick.addEventListener("contextmenu", event => event.preventDefault());
  }

  // Standard browser Gamepad API: SNES-like A (attack), B (item), Start (menu),
  // d-pad or left analog stick (movement). Edge-triggered buttons, held axes.
  const previous = new Map();
  let previousStatus = "";
  function gamepadFrame() {
    const getPads = navigator.getGamepads;
    const pads = typeof getPads === "function" ? getPads.call(navigator) : [];
    const pad = pads && Array.from(pads).find(value => value && value.connected !== false);
    const status = pad ? "🎮 Manette : " + pad.id : "Clavier / tactile — connectez une manette si vous le souhaitez.";
    if (status !== previousStatus) {
      const label = document.getElementById("controller-status");
      if (label) label.textContent = status;
      previousStatus = status;
    }
    const pressed = new Set();
    if (pad) {
      const isDown = index => Boolean(pad.buttons[index] && pad.buttons[index].pressed);
      const x = pad.axes && Number.isFinite(pad.axes[0]) ? pad.axes[0] : 0;
      const y = pad.axes && Number.isFinite(pad.axes[1]) ? pad.axes[1] : 0;
      if (isDown(14) || x < -0.4) pressed.add("ArrowLeft");
      if (isDown(15) || x > 0.4) pressed.add("ArrowRight");
      if (isDown(12) || y < -0.4) pressed.add("ArrowUp");
      if (isDown(13) || y > 0.4) pressed.add("ArrowDown");
      if (isDown(0)) pressed.add("Space");
      if (isDown(1)) pressed.add("KeyB");
      if (isDown(9)) pressed.add("Enter");
    }
    const now = new Map(Array.from(pressed, key => [key, true]));
    for (const key of now.keys()) if (!previous.has(key)) input(key, true);
    for (const key of previous.keys()) if (!now.has(key)) input(key, false);
    previous.clear();
    for (const [key, value] of now) previous.set(key, value);
    requestAnimationFrame(gamepadFrame);
  }
  if (typeof requestAnimationFrame === "function") requestAnimationFrame(gamepadFrame);
  window.addEventListener("blur", () => {
    joystickRelease();
    for (const {button, code} of activePointers.values()) {
      button.classList.remove("is-active");
      input(code, false);
    }
    activePointers.clear();
    for (const key of previous.keys()) input(key, false);
    previous.clear();
  });
})();
