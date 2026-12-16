import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { FlightsApp } from './FlightsApp'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <FlightsApp />
  </StrictMode>,
)
