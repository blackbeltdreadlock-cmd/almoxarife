import React, { useState, useEffect } from 'react';
import api from '../services/api';

const InventoryList = () => {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [filters, setFilters] = useState({ search: '', categoria: '', local: '' });

  useEffect(() => {
    loadItems();
  }, [filters]); // Recarregar quando filtros mudarem

  const loadItems = async () => {
    setLoading(true);
    setError('');
    try {
      const response = await api.get('/api/itens', { params: filters });
      setItems(response.data.items);
    } catch (err) {
      setError(err.response?.data?.error || 'Erro ao carregar itens.');
    } finally {
      setLoading(false);
    }
  };

  const handleFilterChange = (e) => {
      setFilters({...filters, [e.target.name]: e.target.value});
  };

  if (loading) return <div>Carregando itens...</div>;
  if (error) return <div className="error">{error}</div>;

  return (
    <div className="inventory-list-container">
      <h3>Estoque Atual</h3>
      <div className="filters">
        <input
          type="text"
          name="search"
          placeholder="Buscar item..."
          value={filters.search}
          onChange={handleFilterChange}
        />
        <select name="categoria" value={filters.categoria} onChange={handleFilterChange}>
          <option value="">Todas as Categorias</option>
          {/* Options populadas dinamicamente */}
        </select>
        <select name="local" value={filters.local} onChange={handleFilterChange}>
          <option value="">Todos os Locais</option>
          {/* Options populadas dinamicamente */}
        </select>
      </div>
      <ul className="item-list">
        {items.map(item => (
          <li key={item.uuid} className="item-card">
            <div className="item-info">
              <h4>{item.nome} ({item.codigo_interno || item.codigo_barras})</h4>
              <p>Categoria: {item.categoria_nome}</p>
              <p>Local: {item.local_nome}</p>
              <p>Quantidade: <strong>{item.quantidade_atual}</strong> {item.unidade_sigla}</p>
            </div>
            <div className="item-actions">
              <button onClick={() => {/* Abrir modal de edição */}}>Editar</button>
              <button onClick={() => {/* Abrir modal de movimentação */}}>Mover</button>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
};

export default InventoryList;