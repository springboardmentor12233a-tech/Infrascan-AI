import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { ThemeProvider } from './context/ThemeContext'
import { ToastProvider } from './context/ToastContext'
import { DemoRoleProvider } from './context/DemoRoleContext'

const savedTheme = localStorage.getItem('infrascan-theme')
document.documentElement.dataset.theme = savedTheme === 'dark' ? 'dark' : 'light'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ThemeProvider>
      <ToastProvider>
        <DemoRoleProvider><App /></DemoRoleProvider>
      </ToastProvider>
    </ThemeProvider>
  </StrictMode>,
)
