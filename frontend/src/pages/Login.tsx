
import { useState } from 'react'

type LoginProps = {
  onBack: () => void
  onLogin: () => void
}

const API_URL = 'http://127.0.0.1:8001'

function Login({ onBack, onLogin }: LoginProps) {
  const [isRegister, setIsRegister] = useState(false)
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [message, setMessage] = useState('')
  const [loading, setLoading] = useState(false)
  const [rememberMe, setRememberMe] = useState(true)

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setMessage('')
    setLoading(true)

    try {
      const endpoint = isRegister ? '/auth/register' : '/auth/login'

      const response = await fetch(`${API_URL}${endpoint}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(
          isRegister
            ? {
                name: name.trim(),
                email: email.trim().toLowerCase(),
                password,
              }
            : {
                email: email.trim().toLowerCase(),
                password,
              }
        ),
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.detail || 'Request failed. Please try again.')
      }

      if (isRegister) {
        setMessage('Account created! Please log in.')
        setIsRegister(false)
        setPassword('')
      } else {
        localStorage.setItem('infrascan_token', data.access_token)
        localStorage.setItem('infrascan_role', data.role)
        localStorage.setItem('infrascan_name', data.name)

        setMessage('Login successful!')
        onLogin()
      }
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : 'Backend connection failed. Please try again.'
      )
    } finally {
      setLoading(false)
    }
  }

  return (
    <main className="auth-page">
      <section className="auth-layout">

        <div className="auth-visual">
          <div className="auth-decoration auth-decoration-one" />
          <div className="auth-decoration auth-decoration-two" />

          <div className="auth-robot">
            <span>✧</span>
            <span>◈</span>
            <span>✧</span>
          </div>

          <div className="auth-visual-content">
            <div className="auth-brand">
              <span className="auth-brand-icon">⬡</span>
              InfraScan
            </div>

            <div className="auth-copy">
              <h2>
                Smarter Infrastructure.
                <br />
                Safer Tomorrow.
              </h2>

              <p>
                InfraScan is an AI-powered infrastructure
                inspection platform designed to detect,
                analyze and monitor structural defects
                with intelligent precision.
              </p>
            </div>

            <div className="auth-visual-footer">
              <span>AI POWERED INSPECTION</span>
              <span>01 / 03</span>
            </div>
          </div>
        </div>

        <div className="auth-form-panel">
          <section className="auth-card">

            <div className="auth-logo">
              <span className="auth-logo-icon">⬡</span>
              <span>InfraScan</span>
            </div>

            <h2>
              {isRegister ? 'Create an Account' : 'Welcome Back!'}
            </h2>

            <p className="auth-subtitle">
              {isRegister
                ? 'Join InfraScan and inspect smarter.'
                : 'Sign in to continue to your dashboard.'}
            </p>

            <form onSubmit={handleSubmit}>

              {isRegister && (
                <label>
                  Full Name
                  <input
                    type="text"
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                    required
                    placeholder="Enter your full name"
                  />
                </label>
              )}

              <label>
                Email Address
                <input
                  type="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  required
                  placeholder="Enter your email"
                />
              </label>

              <label>
                Password
                <input
                  type="password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  required
                  minLength={8}
                  placeholder="Enter your password"
                />
              </label>

              {!isRegister && (
                <div className="auth-options">
                  <label className="remember-option">
                    <input
                      type="checkbox"
                      checked={rememberMe}
                      onChange={(event) =>
                        setRememberMe(event.target.checked)
                      }
                    />
                    <span>Remember Me</span>
                  </label>

                  <button
                    type="button"
                    className="forgot-link"
                    onClick={() =>
                      setMessage('Password recovery will be added next.')
                    }
                  >
                    Forgot Password?
                  </button>
                </div>
              )}

              <button type="submit" disabled={loading}>
                {loading
                  ? 'Please wait...'
                  : isRegister
                    ? 'Create Account'
                    : 'Login'}
              </button>
            </form>

            {message && (
              <p className="status-message">{message}</p>
            )}

            <p className="auth-register">
              {isRegister
                ? 'Already have an account?'
                : "Don't have an account?"}

              <button
                type="button"
                className="text-button"
                onClick={() => {
                  setIsRegister(!isRegister)
                  setMessage('')
                  setPassword('')
                }}
              >
                {isRegister ? 'Login' : 'Create an account'}
              </button>
            </p>

            <button
              type="button"
              className="back-button"
              onClick={onBack}
            >
              Back to Image Upload
            </button>

          </section>
        </div>

      </section>
    </main>
  )
}

export default Login
