import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import AuthLayout from '../components/AuthLayout'
import { api } from '../lib/api'
import { getErrorMessage } from '../utils/errors'

function RegisterPage() {
  const navigate = useNavigate()
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setLoading(true)
    try {
      await api.post('/auth/register', { username, password })
      navigate('/login', { replace: true, state: { registered: true } })
    } catch (requestError) {
      setError(getErrorMessage(requestError))
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthLayout>
      <div className="auth-content">
        <span className="eyebrow">GET STARTED</span>
        <h2>Create your account</h2>
        <p className="auth-intro">Set up your account to access your operations workspace.</p>
        {error && <div className="notice-error" role="alert">{error}</div>}
        <form className="form-stack" onSubmit={handleSubmit}>
          <label className="field">
            <span>Username</span>
            <input autoComplete="username" minLength={3} maxLength={50} value={username} onChange={(event) => setUsername(event.target.value)} placeholder="Choose a username" required />
            <small>Use 3–50 characters.</small>
          </label>
          <label className="field">
            <span>Password</span>
            <input autoComplete="new-password" minLength={6} maxLength={100} type="password" value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Create a password" required />
            <small>Use at least 6 characters.</small>
          </label>
          <button className="button button-primary button-wide" disabled={loading} type="submit">
            {loading ? 'Creating account…' : 'Create account'} <span aria-hidden="true">→</span>
          </button>
        </form>
        <p className="auth-switch">Already have an account? <Link to="/login">Sign in</Link></p>
      </div>
      <div className="auth-copyright">© 2026 Metering Platform <span>·</span> Built for better operations</div>
    </AuthLayout>
  )
}

export default RegisterPage
