'use strict';
/*
 * Client-side decryption only. No external requests, no third-party code,
 * no persistence of the password, the derived key, or the decrypted content.
 */
(function () {
  var ENC_URL = './encrypted/site.enc.json';
  var ERROR_MESSAGE = '密码错误或加密内容已损坏。';
  var MIN_ITER = 100000;
  var MAX_ITER = 2000000;
  var MIN_SALT = 16;
  var MAX_SALT = 64;
  var MAX_CIPHERTEXT = 8 * 1024 * 1024;

  var form = document.getElementById('unlock-form');
  var passwordInput = document.getElementById('password');
  var toggleBtn = document.getElementById('toggle-visibility');
  var unlockBtn = document.getElementById('unlock-btn');
  var clearBtn = document.getElementById('clear-btn');
  var errorEl = document.getElementById('error-msg');
  var statusEl = document.getElementById('status-msg');
  var loginView = document.getElementById('login-view');
  var content = document.getElementById('content');
  var lockBtn = document.getElementById('lock-btn');

  var busy = false;

  function fromBase64(value) {
    if (typeof value !== 'string' || value.length === 0 || value.length % 4 !== 0 ||
        !/^[A-Za-z0-9+/]+={0,2}$/.test(value)) {
      throw new Error('invalid base64');
    }
    var binary = atob(value);
    var bytes = new Uint8Array(binary.length);
    for (var i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return bytes;
  }

  function validateEnvelope(raw) {
    if (!raw || typeof raw !== 'object') throw new Error('bad envelope');
    if (raw.version !== 1) throw new Error('bad version');
    if (raw.algorithm !== 'AES-256-GCM' || raw.kdf !== 'PBKDF2-HMAC-SHA-256') {
      throw new Error('bad algorithm');
    }
    if (!Number.isInteger(raw.iterations) || raw.iterations < MIN_ITER || raw.iterations > MAX_ITER) {
      throw new Error('bad iterations');
    }
    var salt = fromBase64(raw.salt);
    var iv = fromBase64(raw.iv);
    var ciphertext = fromBase64(raw.ciphertext);
    if (salt.length < MIN_SALT || salt.length > MAX_SALT) throw new Error('bad salt');
    if (iv.length !== 12) throw new Error('bad iv');
    if (ciphertext.length < 17 || ciphertext.length > MAX_CIPHERTEXT) throw new Error('bad ciphertext');
    return { iterations: raw.iterations, salt: salt, iv: iv, ciphertext: ciphertext };
  }

  async function loadEnvelope() {
    var response = await fetch(ENC_URL, { cache: 'no-store', credentials: 'same-origin' });
    if (!response.ok) throw new Error('envelope unavailable');
    return validateEnvelope(await response.json());
  }

  async function unlock(event) {
    event.preventDefault();
    if (busy) return;
    if (!passwordInput.value) {
      errorEl.textContent = ERROR_MESSAGE;
      passwordInput.focus();
      return;
    }
    busy = true;
    errorEl.textContent = '';
    statusEl.textContent = '正在解密，请稍候……';
    unlockBtn.disabled = true;
    clearBtn.disabled = true;
    toggleBtn.disabled = true;
    passwordInput.disabled = true;

    var password = passwordInput.value;
    passwordInput.value = '';
    var envelopePromise = loadEnvelope();

    try {
      var envelope = await envelopePromise;
      if (!window.crypto || !window.crypto.subtle) throw new Error('no web crypto');
      var encoder = new TextEncoder();
      var keyMaterial = await crypto.subtle.importKey(
        'raw', encoder.encode(password), 'PBKDF2', false, ['deriveKey']
      );
      password = null;
      var key = await crypto.subtle.deriveKey(
        { name: 'PBKDF2', hash: 'SHA-256', salt: envelope.salt, iterations: envelope.iterations },
        keyMaterial,
        { name: 'AES-GCM', length: 256 },
        false,
        ['decrypt']
      );
      var plainBuffer = await crypto.subtle.decrypt(
        { name: 'AES-GCM', iv: envelope.iv }, key, envelope.ciphertext
      );
      var html = new TextDecoder('utf-8', { fatal: true }).decode(plainBuffer);

      // Authenticated content only. It stays in this page's DOM/memory.
      content.innerHTML = html;
      document.body.classList.add('bm-unlocked');
      content.hidden = false;
      loginView.hidden = true;
      lockBtn.hidden = false;
      statusEl.textContent = '';
      errorEl.textContent = '';
      Array.prototype.forEach.call(content.querySelectorAll('[data-lock]'), function (btn) {
        btn.addEventListener('click', lock);
      });
      var firstHeading = content.querySelector('h1');
      if (firstHeading) {
        firstHeading.setAttribute('tabindex', '-1');
        firstHeading.focus();
      }
    } catch (err) {
      // Uniform error: never expose the reason, stack, key, or plaintext.
      lock();
      errorEl.textContent = ERROR_MESSAGE;
    } finally {
      password = null;
      busy = false;
      unlockBtn.disabled = false;
      clearBtn.disabled = false;
      toggleBtn.disabled = false;
      passwordInput.disabled = false;
      if (errorEl.textContent) passwordInput.focus();
    }
  }

  function lock() {
    // Remove every decrypted node from the DOM.
    while (content.firstChild) content.removeChild(content.firstChild);
    document.body.classList.remove('bm-unlocked');
    content.hidden = true;
    loginView.hidden = false;
    lockBtn.hidden = true;
    passwordInput.value = '';
    errorEl.textContent = '';
    statusEl.textContent = '';
  }

  form.addEventListener('submit', unlock);
  lockBtn.addEventListener('click', function () { lock(); passwordInput.focus(); });

  toggleBtn.addEventListener('click', function () {
    var show = passwordInput.type === 'password';
    passwordInput.type = show ? 'text' : 'password';
    toggleBtn.textContent = show ? '隐藏' : '显示';
    toggleBtn.setAttribute('aria-pressed', String(show));
    toggleBtn.setAttribute('aria-label', show ? '隐藏密码' : '显示密码');
    passwordInput.focus();
  });

  clearBtn.addEventListener('click', function () {
    passwordInput.value = '';
    errorEl.textContent = '';
    statusEl.textContent = '';
    passwordInput.focus();
  });

  // Refreshing the page always starts locked: nothing is persisted anywhere.
  lock();
})();
