import { BrowserRouter, Navigate, Route, Routes } from 'react-router'
import { Layout } from '@/components/Layout'
import { ProvedorUsuario } from '@/components/ProvedorUsuario'
import { Insumos } from '@/pages/Insumos'
import { NovaVenda } from '@/pages/NovaVenda'
import { Produtos } from '@/pages/Produtos'
import { Usuarios } from '@/pages/Usuarios'
import { Vendas } from '@/pages/Vendas'

function App() {
  return (
    <BrowserRouter>
      <ProvedorUsuario>
        <Routes>
          <Route element={<Layout />}>
            <Route index element={<Navigate to="/vendas" replace />} />
            <Route path="vendas" element={<Vendas />} />
            <Route path="vendas/nova" element={<NovaVenda />} />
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
