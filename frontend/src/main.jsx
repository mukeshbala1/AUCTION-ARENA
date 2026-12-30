import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import App from './App'
import NewYearThemeProvider from './components/newyear/NewYearThemeProvider'
import './index.css'

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter>
      <NewYearThemeProvider>
        <App />
      </NewYearThemeProvider>
    </BrowserRouter>
  </React.StrictMode>
)
