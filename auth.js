import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.4';
import { SUPABASE_URL, SUPABASE_ANON_KEY } from './supabase-config.js';

const $ = (id) => document.getElementById(id);
const msg = $('authMessage');
const configured = /^https:\/\//.test(SUPABASE_URL) && Boolean(SUPABASE_ANON_KEY) && !SUPABASE_ANON_KEY.includes('YOUR_');

// Read the URL before Supabase processes and clears it.
const urlParams = new URLSearchParams(location.hash.slice(1));
const isRecoveryLink = urlParams.get('type') === 'recovery';
let mode = 'signin';

function show(text, isError = false) {
  msg.textContent = text;
  msg.className = isError ? 'message error' : 'message';
}

function friendly(err) {
  const text = err?.message || '';
  if (/invalid login credentials/i.test(text)) return 'Email or password is incorrect.';
  if (/email not confirmed/i.test(text)) return 'Please confirm your email address first. Check your inbox.';
  if (/rate limit|too many/i.test(text)) return 'Too many attempts. Please wait a few minutes and try again.';
  if (/password/i.test(text) && /6|8|least/i.test(text)) return 'Password must be at least 8 characters.';
  console.error('Auth error:', err);
  return text || 'Something went wrong. Please try again.';
}

function setMode(next) {
  mode = next;
  $('signinTab').classList.toggle('active', mode === 'signin');
  $('signupTab').classList.toggle('active', mode === 'signup');
  $('authSubmit').textContent = mode === 'signin' ? 'Sign in →' : 'Create account →';
  $('password').autocomplete = mode === 'signin' ? 'current-password' : 'new-password';
  show('');
}

function showUpdatePasswordForm() {
  $('authHeading').textContent = 'Choose a new password';
  $('authIntro').textContent = 'Enter a new password for your account.';
  $('authForm').classList.add('hidden');
  $('tabs').classList.add('hidden');
  $('resetPassword').classList.add('hidden');
  $('updateForm').classList.remove('hidden');
  $('newPassword').focus();
}

// Surface errors from email links (expired or already-used confirmation links).
if (urlParams.get('error_description')) {
  show(urlParams.get('error_description').replace(/\+/g, ' '), true);
  history.replaceState(null, '', location.pathname);
}

if (!configured) {
  show('Sign-in is temporarily unavailable. Please try again later.', true);
  document.querySelectorAll('#authForm input, #authForm button, #resetPassword').forEach((el) => { el.disabled = true; });
} else {
  const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

  supabase.auth.onAuthStateChange((event) => {
    if (event === 'PASSWORD_RECOVERY') showUpdatePasswordForm();
  });

  // Already signed in (and not in the middle of a password reset): go to the workspace.
  if (!isRecoveryLink) {
    supabase.auth.getSession().then(({ data }) => {
      if (data.session) location.replace('dashboard.html');
    });
  }

  $('signinTab').onclick = () => setMode('signin');
  $('signupTab').onclick = () => setMode('signup');

  $('authForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = $('email').value.trim();
    const password = $('password').value;
    if (password.length < 8) return show('Password must be at least 8 characters.', true);

    const submit = $('authSubmit');
    submit.disabled = true;
    show('Please wait…');
    try {
      if (mode === 'signup') {
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: { emailRedirectTo: `${location.origin}/dashboard.html` },
        });
        if (error) throw error;
        if (!data.session) show('Account created. Check your email to confirm your address, then sign in.');
        else location.replace('dashboard.html');
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        location.replace('dashboard.html');
      }
    } catch (err) {
      show(friendly(err), true);
    } finally {
      submit.disabled = false;
    }
  });

  $('resetPassword').addEventListener('click', async () => {
    const email = $('email').value.trim();
    if (!email) return show('Enter your email address first.', true);
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${location.origin}/auth.html`,
    });
    if (error) return show('Could not send the reset email. Please try again in a few minutes.', true);
    // Same message whether or not the account exists, so the form cannot be used to discover accounts.
    show('If an account exists for that address, a reset link has been sent. Check your inbox.');
  });

  $('updateForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const password = $('newPassword').value;
    if (password.length < 8) return show('Password must be at least 8 characters.', true);
    const btn = $('updateSubmit');
    btn.disabled = true;
    const { error } = await supabase.auth.updateUser({ password });
    btn.disabled = false;
    if (error) return show(friendly(error), true);
    show('Password updated. Redirecting…');
    location.replace('dashboard.html');
  });
}
