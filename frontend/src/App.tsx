import { lazy, Suspense } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router'
import { Layout } from '@/components/Layout'
import { ProvedorUsuario } from '@/components/ProvedorUsuario'
import { Skeleton } from '@/components/ui/skeleton'

// Cada página vira um arquivo JS separado, baixado só quando a rota é aberta.
const Vendas = lazy(() => import('@/pages/Vendas').then((m) => ({ default: m.Vendas })))
const NovaVenda = lazy(() => import('@/pages/NovaVenda').then((m) => ({ default: m.NovaVenda })))
const Produtos = lazy(() => import('@/pages/Produtos').then((m) => ({ default: m.Produtos })))
const Insumos = lazy(() => import('@/pages/Insumos').then((m) => ({ default: m.Insumos })))
const Usuarios = lazy(() => import('@/pages/Usuarios').then((m) => ({ default: m.Usuarios })))

function CarregandoPagina() {
  return (
    <div className="space-y-4">
      <Skeleton className="h-8 w-48" />
      <Skeleton className="h-64 w-full" />
    </div>
  )
}

function App() {
  return (
    <BrowserRouter>
      <ProvedorUsuario>
        <Suspense fallback={<CarregandoPagina />}>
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
        </Suspense>
      </ProvedorUsuario>
    </BrowserRouter>
  )
}

export default App
