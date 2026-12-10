import { BrowserRouter, Navigate, Route, Routes } from 'react-router'
import { Layout } from '@/components/Layout'
import { ProvedorUsuario } from '@/components/ProvedorUsuario'
import { EmConstrucao } from '@/pages/EmConstrucao'
import { Insumos } from '@/pages/Insumos'
import { Produtos } from '@/pages/Produtos'
import { Usuarios } from '@/pages/Usuarios'

function App() {
  return (
    <BrowserRouter>
      <ProvedorUsuario>
        <Routes>
          <Route element={<Layout />}>
            <Route index element={<Navigate to="/vendas" replace />} />
            <Route path="vendas" element={<EmConstrucao titulo="Vendas" />} />
            <Route path="vendas/nova" element={<EmConstrucao titulo="Nova venda" />} />
            <Route path="produtos" element={<Produtos />} />
            <Route path="insumos" element={<Insumos />} />
            <Route path="usuarios" element={<Usuarios />} />
            <Route path="*" element={<Navigate to="/vendas" replace />} />
          </Route>
        </Routes>
      </ProvedorUsuario>
    </BrowserRouter>
  )
}

export default App
