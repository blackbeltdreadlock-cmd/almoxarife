import React, { useState, useEffect } from 'react';
import './App.css'; // Importar o CSS
import api from './services/api'; // Serviço para chamadas à API
import Login from './components/Login';
import Dashboard from './components/Dashboard';
import InventoryList from './components/InventoryList';
import MovementForm from './components/MovementForm';

function App() {
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Verificar token no localStorage ou cookie
    const token = localStorage.getItem('authToken');
    if (token) {
      api.defaults.headers.common['Authorization'] = `Bearer ${token}`;
      // Validar token com o backend (opcional, mas recomendado)
      api.get('/api/auth/me') // Endpoint para pegar dados do usuário logado
        .then(response => {
          setUser(response.data.usuario);
          setIsLoggedIn(true);
        })
        .catch(() => {
          // Token inválido ou expirado
          localStorage.removeItem('authToken');
        })
        .finally(() => setLoading(false));
    } else {
        setLoading(false);
    }
  }, []);

  const handleLogin = (userData, token) => {
    localStorage.setItem('authToken', token);
    setUser(userData);
    setIsLoggedIn(true);
    api.defaults.headers.common['Authorization'] = `Bearer ${token}`;
  };

  const handleLogout = () => {
    localStorage.removeItem('authToken');
    delete api.defaults.headers.common['Authorization'];
    setUser(null);
    setIsLoggedIn(false);
  };

  if (loading) {
    return <div className="loader">Carregando...</div>;
  }

  if (!isLoggedIn) {
    return <Login onLogin={handleLogin} />;
  }

  return (
    <div className="App">
      <nav className="navbar">
        <h2>Almoxarifado Pro v2</h2>
        <div>
          <span>Olá, {user?.nome}</span>
          <button onClick={handleLogout}>Sair</button>
        </div>
      </nav>
      <main>
        <Dashboard />
        <InventoryList />
        {/* <MovementForm /> */}
        {/* Outros componentes */}
      </main>
    </div>
  );
}

export default App;