import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import App from './App'
import { PlanProvider } from './plans/context'
import { ThemeProvider } from './theme/context'
import 'bootstrap/dist/css/bootstrap.min.css'
import '@fortawesome/fontawesome-free/css/all.min.css'
import './index.css'
import './styles.css'

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <BrowserRouter>
      <PlanProvider><ThemeProvider><App /></ThemeProvider></PlanProvider>
    </BrowserRouter>
  </React.StrictMode>,
)
