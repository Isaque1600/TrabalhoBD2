import { BrowserRouter, Navigate, Route, Routes } from 'react-router'
import { Layout } from '@/components/Layout'
import { ProvedorUsuario } from '@/components/ProvedorUsuario'
import { EmConstrucao } from '@/pages/EmConstrucao'

function App() {
  return (
    <BrowserRouter>
      <ProvedorUsuario>
        <Routes>
          <Route element={<Layout />}>
            <Route index element={<Navigate to="/vendas" replace />} />
            <Route path="vendas" element={<EmConstrucao titulo="Vendas" />} />
            <Route path="vendas/nova" element={<EmConstrucao titulo="Nova venda" />} />
            <Route path="produtos" element={<EmConstrucao titulo="Produtos" />} />
            <Route path="insumos" element={<EmConstrucao titulo="Insumos" />} />
            <Route path="usuarios" element={<EmConstrucao titulo="Usuários" />} />
            <Route path="*" element={<Navigate to="/vendas" replace />} />
          </Route>
        </Routes>
      </ProvedorUsuario>
    </BrowserRouter>
  )
}

export default App
