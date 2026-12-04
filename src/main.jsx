import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import { preloadDashboardData } from './services/dataService'

// Start downloading the Google Sheets data immediately, in parallel with
// Firebase sign-in, instead of waiting until the dashboard mounts.
preloadDashboardData()

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
