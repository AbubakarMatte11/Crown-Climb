// On-screen touch controls. Each button maps to a keyboard key and dispatches
// real keydown/keyup events, so the game handles them exactly like a keyboard.
// Fingers can slide between buttons (e.g. from left to right) without lifting.
(function () {
  var root = document.querySelector('.touch-controls');
  if (!root) return;

  var KEYS = {
    ArrowLeft: 'ArrowLeft',
    ArrowRight: 'ArrowRight',
    Space: ' ',
    Escape: 'Escape',
    KeyW: 'w',
    KeyS: 's',
    Enter: 'Enter',
  };

  var pointerCodes = new Map(); // pointerId -> code currently held
  var heldCounts = new Map(); // code -> number of pointers holding it

  function send(type, code) {
    window.dispatchEvent(
      new KeyboardEvent(type, { code: code, key: KEYS[code] || code, bubbles: true, cancelable: true })
    );
  }

  function buttonFor(code) {
    return root.querySelector('[data-code="' + code + '"]');
  }

  function press(code) {
    var n = heldCounts.get(code) || 0;
    heldCounts.set(code, n + 1);
    if (n === 0) {
      send('keydown', code);
      var btn = buttonFor(code);
      if (btn) btn.classList.add('is-active');
    }
  }

  function release(code) {
    var n = heldCounts.get(code) || 0;
    if (n <= 1) {
      heldCounts.delete(code);
      if (n === 1) {
        send('keyup', code);
        var btn = buttonFor(code);
        if (btn) btn.classList.remove('is-active');
      }
    } else {
      heldCounts.set(code, n - 1);
    }
  }

  function codeAt(x, y) {
    var el = document.elementFromPoint(x, y);
    var btn = el && el.closest ? el.closest('.touch-btn') : null;
    return btn && root.contains(btn) ? btn.getAttribute('data-code') : null;
  }

  function slides(code) {
    var btn = code && buttonFor(code);
    return !!(btn && btn.hasAttribute('data-slide'));
  }

  function update(e) {
    var prev = pointerCodes.get(e.pointerId) || null;
    // Menu buttons stay pressed until the finger lifts; only movement buttons slide.
    if (prev && !slides(prev)) return;
    var next = codeAt(e.clientX, e.clientY);
    if (!slides(next)) next = null;
    if (next === prev) return;
    if (prev) release(prev);
    if (next) press(next);
    pointerCodes.set(e.pointerId, next);
  }

  function end(e) {
    var prev = pointerCodes.get(e.pointerId);
    if (prev) release(prev);
    pointerCodes.delete(e.pointerId);
  }

  root.addEventListener('pointerdown', function (e) {
    if (!e.target.closest('.touch-btn')) return;
    e.preventDefault();
    // Let the document track this pointer even after it leaves the button.
    if (e.target.releasePointerCapture) {
      try { e.target.releasePointerCapture(e.pointerId); } catch (_) {}
    }
    var code = codeAt(e.clientX, e.clientY);
    if (code) {
      pointerCodes.set(e.pointerId, code);
      press(code);
    }
  });
  document.addEventListener('pointermove', function (e) {
    if (pointerCodes.has(e.pointerId)) update(e);
  });
  document.addEventListener('pointerup', end);
  document.addEventListener('pointercancel', end);

  // Block the long-press menu and double-tap zoom on the controls.
  root.addEventListener('contextmenu', function (e) { e.preventDefault(); });
  root.addEventListener('touchstart', function (e) { e.preventDefault(); }, { passive: false });

  // If the page loses focus, let go of everything so nothing stays held.
  function releaseAll() {
    pointerCodes.clear();
    heldCounts.forEach(function (_, code) {
      send('keyup', code);
      var btn = buttonFor(code);
      if (btn) btn.classList.remove('is-active');
    });
    heldCounts.clear();
  }
  window.addEventListener('blur', releaseAll);
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) releaseAll();
  });
})();