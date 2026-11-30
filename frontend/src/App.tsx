import { useState, useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import Login from './pages/Login';
import Cadastro from './pages/Cadastro';
import DashboardFazendeiro from './pages/DashboardFazendeiro';
import NovaTarefa from './pages/NovaTarefa';
import CadastroFuncionario from './pages/CadastroFuncionario';
import DashboardOutrosPerfis from './pages/DashboardOutrosPerfis';
import { api } from './api/client';
import { Usuario } from './types';

function App() {
  const [usuario, setUsuario] = useState<Usuario | null>(null);
  const [carregando, setCarregando] = useState(true);

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token) {
      setCarregando(false);
      return;
    }
    api
      .get<Usuario>('/auth/me')
      .then(setUsuario)
      .catch(() => localStorage.removeItem('token'))
      .finally(() => setCarregando(false));
  }, []);

  if (carregando) {
    return <div className="page">Carregando...</div>;
  }

  const autenticado = !!usuario;
  const ehFazendeiro = usuario?.perfil === 'fazendeiro';

  return (
    <BrowserRouter>
      {autenticado ? (
        <Routes>
          <Route path="/" element={<Navigate to="/dashboard" replace />} />
          <Route
            path="/dashboard"
            element={ehFazendeiro ? <DashboardFazendeiro /> : <DashboardOutrosPerfis />}
          />
          <Route
            path="/nova-tarefa"
            element={ehFazendeiro ? <NovaTarefa /> : <Navigate to="/dashboard" replace />}
          />
          <Route
            path="/cadastro-funcionario"
            element={
              ehFazendeiro ? <CadastroFuncionario /> : <Navigate to="/dashboard" replace />
            }
          />
        </Routes>
      ) : (
        <Routes>
          <Route path="/" element={<Navigate to="/login" replace />} />
          <Route path="/login" element={<Login />} />
          <Route path="/cadastro" element={<Cadastro />} />
        </Routes>
      )}
    </BrowserRouter>
  );
}

export default App;
