import React, { useState, useEffect } from 'react';
import { Card, Statistic, Row, Col, Table, Tag, Progress } from 'antd'; // Biblioteca de UI Ant Design
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts'; // Biblioteca de gráficos Recharts
import api from '../services/api';

const Dashboard = () => {
  const [stats, setStats] = useState({ totalItens: 0, valorTotal: 0, itensBaixaQuantidade: 0 });
  const [estoqueData, setEstoqueData] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchData = async () => {
      try {
        // Suponha que a API tenha endpoints para estatísticas e dados de gráfico
        const statsRes = await api.get('/api/dashboard/stats');
        const chartRes = await api.get('/api/dashboard/chart-data');

        setStats(statsRes.data);
        setEstoqueData(chartRes.data);
      } catch (err) {
        console.error('Erro ao carregar dados do dashboard:', err);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, []);

  const columns = [
    {
      title: 'Item',
      dataIndex: 'nome',
      key: 'nome',
    },
    {
      title: 'Quantidade',
      dataIndex: 'quantidade',
      key: 'quantidade',
      render: (quantidade, record) => (
        <>
          <span>{quantidade} {record.unidade_sigla}</span>
          {record.quantidade <= record.estoque_minimo && (
            <Tag color="orange" style={{ marginLeft: 8 }}>Baixa Quantidade</Tag>
          )}
        </>
      ),
    },
    {
      title: 'Localização',
      dataIndex: 'local_nome',
      key: 'local_nome',
    },
    {
      title: 'Status',
      key: 'status',
      render: (_, record) => {
        let color = 'green';
        if (record.quantidade <= 0) color = 'red';
        else if (record.quantidade <= record.estoque_minimo) color = 'orange';
        return <Tag color={color}>{record.quantidade <= 0 ? 'Indisponível' : record.quantidade <= record.estoque_minimo ? 'Baixa Qtde' : 'Disponível'}</Tag>;
      },
    },
  ];

  if (loading) {
    return <div>Carregando dashboard...</div>;
  }

  return (
    <div>
      <Row gutter={16}>
        <Col span={8}>
          <Card>
            <Statistic title="Itens Cadastrados" value={stats.totalItens} />
          </Card>
        </Col>
        <Col span={8}>
          <Card>
            <Statistic title="Valor Estoque (Est.)" value={stats.valorTotal} precision={2} prefix="R$" />
          </Card>
        </Col>
        <Col span={8}>
          <Card>
            <Statistic title="Itens com Baixa Qtde" value={stats.itensBaixaQuantidade} valueStyle={{ color: '#cf1322' }} />
          </Card>
        </Col>
      </Row>

      <Row gutter={16} style={{ marginTop: 16 }}>
        <Col span={16}>
          <Card title="Distribuição de Estoque por Categoria">
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={estoqueData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="categoria" />
                <YAxis />
                <Tooltip />
                <Legend />
                <Bar dataKey="quantidade" name="Quantidade" fill="#1890ff" />
              </BarChart>
            </ResponsiveContainer>
          </Card>
        </Col>
        <Col span={8}>
          <Card title="Itens com Baixa Quantidade">
            <Table
              size="small"
              dataSource={stats.itensBaixaQuantidadeList || []} // Supondo que a API retorne esta lista
              columns={columns}
              rowKey="uuid"
              pagination={{ pageSize: 5 }}
            />
          </Card>
        </Col>
      </Row>
    </div>
  );
};

export default Dashboard;