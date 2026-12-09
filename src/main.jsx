import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App.jsx'
import AvisosBarbeiro from './AvisosBarbeiro.jsx'
import './styles.css'

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    {/* BETA7_PORTAL_AVISOS_2026 */}{new URLSearchParams(window.location.search).get('avisos') === '1' ? <AvisosBarbeiro /> : <App />}
  </React.StrictMode>,
)
