import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import App from './App.jsx'
import './index.css'

// Τα στατικά SEO tags του index.html και του prerender (scripts/prerender.mjs) είναι για όσους δεν τρέχουν JavaScript.
// Εδώ τα αφαιρούμε: από εδώ και πέρα τα γράφει κάθε σελίδα μόνη της (components/common/SEO.jsx), χωρίς διπλότυπα.
document.querySelectorAll('[data-static-seo]').forEach((n) => n.remove())

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </React.StrictMode>,
)