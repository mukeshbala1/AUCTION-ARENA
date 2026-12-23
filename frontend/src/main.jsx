import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import App from './App'
import ChristmasThemeProvider from './components/christmas/ChristmasThemeProvider'
import './index.css'
import './styles/christmas.css'

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter>
      <ChristmasThemeProvider>
        <App />
      </ChristmasThemeProvider>
    </BrowserRouter>
  </React.StrictMode>
)
