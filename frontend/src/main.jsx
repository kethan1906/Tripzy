import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { QueryClientProvider } from '@tanstack/react-query'
import { Toaster } from 'react-hot-toast'
import '@fontsource-variable/bricolage-grotesque/index.css'
import '@fontsource-variable/figtree/index.css'
import './styles/globals.css'
import App from './App'
import { queryClient } from './services/queryClient'

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => navigator.serviceWorker.register('/sw.js'))
}

const toastStyle = {
  background: 'var(--ink)', color: '#fff', borderRadius: 10, boxShadow: 'var(--shadow)', fontWeight: 600,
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
