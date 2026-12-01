// Keyboard + mouse/pointer input. One rule: the charge hold must answer in
// the same frame it starts or ends, so the hold state is read straight from
// the event flags, never through a queued command.
//
//   readChargeHold()  true while SPACE or the pointer is held down
//   onKey(e)          keydown / keyup handler (arrows, WASD, R, M, SPACE)
//   onPointer(e)      pointerdown / pointerup handler
//   readSteer()       -1/0/+1 nudge on each axis from keys held now

var Input = {
  hold: false,
  left: false,
  right: false,
  up: false,
  down: false,
  restartPressed: false,
  mutePressed: false,
  startPressed: false,
};

// True while the player is holding charge (SPACE or pointer down).
function readChargeHold() {
  return Input.hold;
}

// -1, 0 or +1 on each axis from the movement keys held right now.
function readSteer() {
  return {
    x: (Input.right ? 1 : 0) - (Input.left ? 1 : 0),
    y: (Input.down ? 1 : 0) - (Input.up ? 1 : 0),
  };
}

function onKey(e) {
  var k = e.key;
  if (k === ' ' || k === 'Spacebar') {
    Input.hold = true;
    Input.startPressed = true;
    if (e.preventDefault) e.preventDefault();
    return;
  }
  if (k === 'ArrowLeft' || k === 'a' || k === 'A') Input.left = true;
  else if (k === 'ArrowRight' || k === 'd' || k === 'D') Input.right = true;
  else if (k === 'ArrowUp' || k === 'w' || k === 'W') Input.up = true;
  else if (k === 'ArrowDown' || k === 's' || k === 'S') Input.down = true;
  else if (k === 'r' || k === 'R') Input.restartPressed = true;
  else if (k === 'm' || k === 'M') Input.mutePressed = true;
  else if (k === 'Enter') Input.startPressed = true;
  if (k && k.indexOf('Arrow') === 0 && e.preventDefault) e.preventDefault();
}

function onKeyUp(e) {
  var k = e.key;
  if (k === ' ' || k === 'Spacebar') Input.hold = false;
  else if (k === 'ArrowLeft' || k === 'a' || k === 'A') Input.left = false;
  else if (k === 'ArrowRight' || k === 'd' || k === 'D') Input.right = false;
  else if (k === 'ArrowUp' || k === 'w' || k === 'W') Input.up = false;
  else if (k === 'ArrowDown' || k === 's' || k === 'S') Input.down = false;
}

function onPointer(e) {
  Input.hold = true;
  Input.startPressed = true;
  if (e.preventDefault) e.preventDefault();
}

function onPointerUp() {
  Input.hold = false;
}

// Clears one-shot flags after the game loop has consumed them.
function clearOneShotFlags() {
  Input.restartPressed = false;
  Input.mutePressed = false;
  Input.startPressed = false;
}

// Hooks the listeners onto the window and the canvas. Called once by startGame.
function bindInput(canvas) {
  window.addEventListener('keydown', onKey);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('pointerdown', onPointer);
  window.addEventListener('pointerup', onPointerUp);
  canvas.addEventListener('contextmenu', function (e) {
    if (e.preventDefault) e.preventDefault();
  });
}
