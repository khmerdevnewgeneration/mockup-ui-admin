(function () {
  const D = KDNG.data;
/* Sign in (id: login). Bare page: app.js renders it without the shell.
   Passkey path waits ~1.2 s then goes to #/overview. Authenticator path shows six digit inputs. */
KDNG.css('login', `
.pg-login { min-height: 100vh; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 20px; padding: 32px 16px; background: var(--bg); }
.pg-login .login-card { width: 400px; max-width: 100%; padding: 32px; }
.pg-login .login-brand { display: flex; flex-direction: column; align-items: center; text-align: center; gap: 6px; margin-bottom: 24px; }
.pg-login .login-brand .brand-mark { width: 44px; height: 44px; font-size: 15px; margin-bottom: 8px; }
.pg-login .login-brand h1 { font-size: var(--fs-xl); }
.pg-login .or-divider { display: flex; align-items: center; gap: 12px; margin: 18px 0; color: var(--text-3); font-size: var(--fs-sm); }
.pg-login .or-divider::before, .pg-login .or-divider::after { content: ""; flex: 1; height: 1px; background: var(--border); }
.pg-login .otp { display: flex; gap: 8px; justify-content: center; margin: 8px 0 4px; }
.pg-login .otp .input { width: 44px; height: 52px; padding: 0; text-align: center; font-family: var(--font-mono); font-size: 20px; }
.pg-login .pk-wait { display: flex; flex-direction: column; align-items: center; gap: 10px; padding: 20px 0 8px; text-align: center; color: var(--text-2); }
.pg-login .pk-wait .pk-ring { width: 64px; height: 64px; border-radius: 50%; display: grid; place-items: center; background: var(--brand-soft); color: var(--brand); }
.pg-login .login-foot { display: flex; flex-direction: column; align-items: center; gap: 6px; font-size: var(--fs-xs); color: var(--text-3); text-align: center; }
`);

const LOGIN_EMAIL = KDNG.data.me.email;

function loginStep1() {
  return `<form id="login-form" novalidate>
    <div class="field"><label for="lg-email">Work email</label>
      <input class="input" id="lg-email" type="email" autocomplete="username webauthn" value="${UI.esc(LOGIN_EMAIL)}" placeholder="name@kdng.dev"></div>
    <button type="button" class="btn btn--primary btn--lg btn--block" id="pk-btn" style="margin-top:16px">${UI.icon('fingerprint')}Continue with passkey</button>
    <div class="or-divider">or</div>
    <button type="button" class="btn btn--secondary btn--block" id="totp-btn">Use authenticator code</button>
  </form>`;
}

function loginStep2() {
  const digits = [1, 2, 3, 4, 5, 6].map((i) => `<input class="input input--mono" inputmode="numeric" autocomplete="${i === 1 ? 'one-time-code' : 'off'}" maxlength="1" data-digit aria-label="Digit ${i} of 6">`).join('');
  return `<form id="totp-form" novalidate>
    <p class="small text-2" style="text-align:center">Enter the 6-digit code from your authenticator app for <strong>${UI.esc(LOGIN_EMAIL)}</strong>.</p>
    <div class="otp" role="group" aria-label="Six-digit authenticator code">${digits}</div>
    <p class="small" id="otp-err" role="alert" style="color:var(--danger);text-align:center;min-height:20px;margin-top:6px"></p>
    <button type="submit" class="btn btn--primary btn--lg btn--block" id="verify-btn">Verify</button>
    <button type="button" class="btn btn--ghost btn--block" id="back-btn" style="margin-top:8px">${UI.icon('chevron-left')}Back</button>
  </form>`;
}

function bindStep1(root) {
  root.querySelector('#pk-btn').addEventListener('click', () => {
    root.querySelector('#login-step').innerHTML = `<div class="pk-wait" role="status" aria-live="polite">
      <span class="pk-ring" aria-hidden="true">${UI.icon('fingerprint', 'icon--xl')}</span>
      <strong>Waiting for your passkey…</strong>
      <span class="small muted">Confirm with Touch ID, Face ID or your security key.</span>
    </div>`;
    setTimeout(() => { location.hash = '#/overview'; }, 1200);
  });
  root.querySelector('#totp-btn').addEventListener('click', () => {
    root.querySelector('#login-step').innerHTML = loginStep2();
    bindStep2(root);
    root.querySelector('[data-digit]').focus();
  });
}

function bindStep2(root) {
  const inputs = [...root.querySelectorAll('[data-digit]')];
  const fill = (start, text) => {
    const chars = text.replace(/\D/g, '').split('');
    chars.forEach((c, k) => { if (start + k < inputs.length) inputs[start + k].value = c; });
    inputs[Math.min(inputs.length - 1, start + chars.length)].focus();
  };
  inputs.forEach((inp, i) => {
    inp.addEventListener('input', () => {
      inp.value = inp.value.replace(/\D/g, '').slice(-1);
      if (inp.value && i < inputs.length - 1) inputs[i + 1].focus();
    });
    inp.addEventListener('keydown', (e) => {
      if (e.key === 'Backspace' && !inp.value && i > 0) { inputs[i - 1].value = ''; inputs[i - 1].focus(); e.preventDefault(); }
      if (e.key === 'ArrowLeft' && i > 0) { inputs[i - 1].focus(); e.preventDefault(); }
      if (e.key === 'ArrowRight' && i < inputs.length - 1) { inputs[i + 1].focus(); e.preventDefault(); }
    });
    inp.addEventListener('paste', (e) => { e.preventDefault(); fill(i, e.clipboardData.getData('text')); });
    inp.addEventListener('focus', () => inp.select());
  });
  root.querySelector('#totp-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const code = inputs.map((x) => x.value).join('');
    const err = root.querySelector('#otp-err');
    if (code.length < 6) {
      err.textContent = 'Enter all six digits.';
      const empty = inputs.find((x) => !x.value);
      (empty || inputs[0]).focus();
      return;
    }
    err.textContent = '';
    location.hash = '#/overview';
  });
  root.querySelector('#back-btn').addEventListener('click', () => {
    root.querySelector('#login-step').innerHTML = loginStep1();
    bindStep1(root);
  });
}

KDNG.page('login', {
  bare: true,
  title: 'Sign in',
  render() {
    return `<div class="pg-login">
      <section class="card login-card" aria-labelledby="login-h">
        <div class="login-brand">
          <div class="brand-mark" aria-hidden="true">KD</div>
          <h1 id="login-h">Sign in to KDNG Admin</h1>
          <p class="small muted">Staff only · admin.kdng.com</p>
        </div>
        <div id="login-step">${loginStep1()}</div>
      </section>
      <div class="login-foot">
        <span>Protected by Cloudflare Access · Sessions expire after 30 min idle</span>
        <span>Lost your passkey? Ask another Super Admin.</span>
      </div>
    </div>`;
  },
  mount(root) {
    bindStep1(root);
  },
});
})();
