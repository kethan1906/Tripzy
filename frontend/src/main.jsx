import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { QueryClientProvider } from '@tanstack/react-query'
import { Toaster } from 'react-hot-toast'
import '@fontsource/bowlby-one/latin-400.css'
import '@fontsource/atkinson-hyperlegible/latin-400.css'
import '@fontsource/atkinson-hyperlegible/latin-700.css'
import './styles/globals.css'
import App from './App'
import { queryClient } from './services/queryClient'

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => navigator.serviceWorker.register('/sw.js'))
}

const toastStyle = {
  background: 'var(--panel)', color: 'var(--ink)', border: '2px solid var(--ink)', borderRadius: 8,
  boxShadow: '3px 3px 0 var(--ink)', fontWeight: 700,
}

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <App />
        <Toaster position="bottom-right" toastOptions={{ style: toastStyle }} />
      </BrowserRouter>
    </QueryClientProvider>
  </React.StrictMode>
)
