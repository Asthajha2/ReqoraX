
import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { useApp } from '../store/AppContext.jsx';
import Brand from '../components/Brand.jsx';
import ThemeToggle from '../components/ThemeToggle.jsx';

export default function Auth() {
  const { user, login, signup } = useApp();
  const nav = useNavigate();

  const [up, setUp] = useState(false);
  const [f, setF] = useState({
    name: '',
    email: '',
    password: '',
  });
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  if (user) return <Navigate to="/" replace />;

  const field = (k) => ({
    value: f[k],
    onChange: (e) =>
      setF({ ...f, [k]: e.target.value }),
    onKeyDown: (e) =>
      e.key === 'Enter' && submit(),
  });

  async function submit(c = f, signingUp = up) {
    setErr('');
    setBusy(true);

    try {
      await (signingUp ? signup(c) : login(c));
      nav('/');
    } catch (e) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  }

  const mode = (b) => {
    setUp(b);
    setErr('');
  };

  return (
    <div className="land">
      <header className="lh">
        <Brand />
        <span className="tag">
          Evidence-first requirements audit
        </span>
        <ThemeToggle />
      </header>

      <div className="hero">
        <div>
          <p className="eyebrow">
            AI-powered project intelligence
          </p>

          <h1>
            Sign in to open your <em>case file</em>.
          </h1>

          <p className="lead">
            Manage your project requirements, audits and
            decisions in one workspace. Your project data
            is securely saved to your ReqoraX account.
          </p>

          <ol className="how">
            <li>
              <b>01</b>
              <span>Paste</span>
              One client message, wording preserved.
            </li>

            <li>
              <b>02</b>
              <span>Audit</span>
              Confirmed, Unclear and Missing, each with a quote.
            </li>

            <li>
              <b>03</b>
              <span>Ask</span>
              Prioritised questions ready to send.
            </li>
          </ol>
        </div>

        <div className="sheet">
          <div className="sh1">
            <span>Access</span>
            <span>{up ? 'Sign up' : 'Sign in'}</span>
          </div>

          <div className="seg">
            <button
              type="button"
              className={up ? '' : 'on'}
              onClick={() => mode(false)}
            >
              Sign in
            </button>

            <button
              type="button"
              className={up ? 'on' : ''}
              onClick={() => mode(true)}
            >
              Sign up
            </button>
          </div>

          {up && (
            <label className="fld">
              Full name
              <input
                autoComplete="name"
                {...field('name')}
              />
            </label>
          )}

          <label className="fld">
            Email
            <input
              type="email"
              autoComplete="email"
              {...field('email')}
            />
          </label>

          <label className="fld">
            Password
            <input
              type="password"
              autoComplete={
                up ? 'new-password' : 'current-password'
              }
              {...field('password')}
            />
          </label>

          <p
            className="note"
            role="alert"
            style={{
              color: 'var(--ms)',
              minHeight: 22,
            }}
          >
            {err}
          </p>

          <button
            className="p big"
            style={{ marginTop: 0 }}
            disabled={busy}
            onClick={() => submit()}
          >
            {busy
              ? 'Please wait...'
              : up
                ? 'Create account →'
                : 'Sign in →'}
          </button>

          {!up && (
            <div className="demo judge-demo">
              <span className="eyebrow">
                Judge Demo Account
              </span>

              <p className="note">
                <strong>Email:</strong>{' '}
                reqorax.judge@gmail.com
              </p>

              <p className="note">
                <strong>Password:</strong>{' '}
                ReqoraX@Judge2026!
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
