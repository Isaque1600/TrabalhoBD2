import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@/index.css'
import App from '@/App.tsx'
import { ErroConfiguracao } from '@/components/ErroConfiguracao'
import { Toaster } from '@/components/ui/sonner'
import { variaveisFaltando } from '@/lib/env'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {variaveisFaltando.length > 0 ? <ErroConfiguracao /> : <App />}
    <Toaster />
  </StrictMode>,
)
