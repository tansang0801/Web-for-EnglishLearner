import { createRoot } from 'react-dom/client'
import { App } from './App.tsx'
import './styles.css'
import { followClock } from './theme.ts'

followClock()
createRoot(document.getElementById('root')!).render(<App />)
