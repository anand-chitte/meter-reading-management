import { useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import AuthLayout from '../components/AuthLayout'
import { useAuthStore } from '../store/authStore'
import { getErrorMessage } from '../utils/errors'

function LoginPage() {
  const login = useAuthStore((state) => state.login)
  const location = useLocation()
  const navigate = useNavigate()
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const registered = (location.state as { registered?: boolean } | null)?.registered

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setLoading(true)
    try {
      await login(username, password)
      navigate('/divisions', { replace: true })
    } catch (requestError) {
      setError(getErrorMessage(requestError))
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthLayout>
      <div className="auth-content">
        <span className="eyebrow">WELCOME BACK</span>
        <h2>Sign in to your account</h2>
        <p className="auth-intro">Enter your details to access your operations workspace.</p>
        {registered && <div className="notice-success">Your account is ready. Sign in to continue.</div>}
        {error && <div className="notice-error" role="alert">{error}</div>}
        <form className="form-stack" onSubmit={handleSubmit}>
          <label className="field">
            <span>Username</span>
            <input autoComplete="username" value={username} onChange={(event) => setUsername(event.target.value)} placeholder="Your username" required />
          </label>
          <label className="field">
            <span>Password</span>
            <input autoComplete="current-password" type="password" value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Enter your password" required />
          </label>
          <button className="button button-primary button-wide" disabled={loading} type="submit">
            {loading ? 'Signing in…' : 'Sign in'} <span aria-hidden="true">→</span>
          </button>
        </form>
        <p className="auth-switch">New to Metering Platform? <Link to="/register">Create an account</Link></p>
      </div>
      <div className="auth-copyright">© 2026 Metering Platform <span>·</span> Built for better operations</div>
    </AuthLayout>
  )
}

export default LoginPage
