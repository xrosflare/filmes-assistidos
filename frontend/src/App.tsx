import { BrowserRouter, Navigate, Route, Routes } from 'react-router'
import { AuthProvider } from './auth/AuthProvider'
import { ChooseUserPage } from './pages/ChooseUserPage'
import { Home } from './pages/Home'
import { LoginProblemPage } from './pages/LoginProblemPage'
import { MenuPage } from './pages/MenuPage'
import { MoviesPage } from './pages/MoviesPage'
import { SignedOutPage } from './pages/SignedOutPage'
import { ToastProvider } from './toast/ToastProvider'

export default function App() {
  return (
    <ToastProvider>
      <BrowserRouter>
        <Routes>
          {/* Públicas e fora do AuthProvider: ele mandaria de volta para o login. */}
          <Route path="saiu" element={<SignedOutPage />} />
          <Route path="nao-entrou" element={<LoginProblemPage />} />
          <Route path="entrar" element={<ChooseUserPage />} />
          <Route
            element={
              <AuthProvider>
                <Home />
              </AuthProvider>
            }
          >
            {/* Seção nova: a rota aqui e o endereço em sections/sections.ts. */}
            <Route index element={<MenuPage />} />
            <Route path="filmes" element={<MoviesPage />} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </ToastProvider>
  )
}
