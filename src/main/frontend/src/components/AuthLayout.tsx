import type { ReactNode } from 'react'

type AuthLayoutProps = {
  children: ReactNode
}

function AuthLayout({ children }: AuthLayoutProps) {
  return (
    <main className="auth-shell">
      <section className="auth-art">
        <div className="brand brand-light">
          <span className="brand-mark">M</span>
          <span>Metering<span className="brand-muted">Platform</span></span>
        </div>
        <div className="art-copy">
          <span className="eyebrow">OPERATIONS, IN CLEAR VIEW</span>
          <h1>Every division.<br />One connected view.</h1>
          <p>Manage your utility operations with a clearer picture of the teams and territories that keep everything moving.</p>
        </div>
        <div className="art-footer"><span className="status-dot" /> Secure access for your organization</div>
        <div className="art-orbit orbit-one" />
        <div className="art-orbit orbit-two" />
      </section>
      <section className="auth-panel">{children}</section>
    </main>
  )
}

export default AuthLayout
