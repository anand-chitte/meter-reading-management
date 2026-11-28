import type { ReactNode } from 'react'
import { NavLink, useNavigate } from 'react-router'
import { api } from '../lib/api'
import { useAuthStore } from '../store/authStore'
import { getErrorMessage } from '../utils/errors'

type WorkspaceLayoutProps = {
  children: ReactNode
  onError: (message: string) => void
}

function WorkspaceLayout({ children, onError }: WorkspaceLayoutProps) {
  const username = useAuthStore((state) => state.username)
  const clearSession = useAuthStore((state) => state.clearSession)
  const navigate = useNavigate()

  async function handleLogout() {
    try {
      await api.post('/auth/logout', { refreshToken: useAuthStore.getState().refreshToken })
      clearSession()
      navigate('/login', { replace: true })
    } catch (error) {
      onError(getErrorMessage(error))
    }
  }

  return (
    <div className="workspace">
      <header className="topbar">
        <NavLink className="brand brand-dark" to="/divisions">
          <span className="brand-mark">M</span>
          <span>Metering<span className="brand-muted">Platform</span></span>
        </NavLink>
        <div className="topbar-actions">
          <nav className="workspace-nav" aria-label="Workspace">
            <NavLink className={({ isActive }) => `workspace-nav-link${isActive ? ' workspace-nav-active' : ''}`} to="/divisions">Divisions</NavLink>
            <NavLink className={({ isActive }) => `workspace-nav-link${isActive ? ' workspace-nav-active' : ''}`} to="/areas">Areas</NavLink>
            <NavLink className={({ isActive }) => `workspace-nav-link${isActive ? ' workspace-nav-active' : ''}`} to="/zones">Zones</NavLink>
            <NavLink className={({ isActive }) => `workspace-nav-link${isActive ? ' workspace-nav-active' : ''}`} to="/monthly-uploads">Monthly upload</NavLink>
            <NavLink className={({ isActive }) => `workspace-nav-link${isActive ? ' workspace-nav-active' : ''}`} to="/monthly-data">Meter data</NavLink>
            <NavLink className={({ isActive }) => `workspace-nav-link${isActive ? ' workspace-nav-active' : ''}`} to="/field-readings">Field readings</NavLink>
            <NavLink className={({ isActive }) => `workspace-nav-link${isActive ? ' workspace-nav-active' : ''}`} to="/manager/field-readings">Manager review</NavLink>
          </nav>
          <span className="user-avatar">{(username || 'U').slice(0, 1).toUpperCase()}</span>
          <span className="user-name">{username}</span>
          <button className="button button-quiet" type="button" onClick={() => void handleLogout()}>Sign out</button>
        </div>
      </header>
      <main className="workspace-main">
        {children}
        <footer className="workspace-footer"><span>Metering Platform</span><span>Secure operations workspace</span></footer>
      </main>
    </div>
  )
}

export default WorkspaceLayout
