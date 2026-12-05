import { StrictMode } from 'react'
import './i18n'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'

// Admin email links (password reset, invite, sign-in) land on the home page when
// Supabase doesn't redirect them to /admin. Send them on, keeping the sign-in part.
{
  const { pathname, hash } = window.location
  if (!pathname.startsWith('/admin') && /[#&](access_token|error_code)=/.test(hash) && /type=(recovery|invite|magiclink)|error_code=/.test(hash)) {
    window.location.replace(`/admin${hash}`)
  }
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
