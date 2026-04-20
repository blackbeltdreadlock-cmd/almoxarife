const { DataTypes } = require('sequelize');
const sequelize = require('../config/database'); // Caminho para sua configuração do Sequelize
const Categoria = require('./Categoria');
const Local = require('./Local');
const UnidadeMedida = require('./UnidadeMedida');
const Fornecedor = require('./Fornecedor');

const Item = sequelize.define('Item', {
  uuid: {
    type: DataTypes.UUID,
    defaultValue: DataTypes.UUIDV4,
    primaryKey: true
  },
  nome: {
    type: DataTypes.STRING,
    allowNull: false
  },
  descricao: {
    type: DataTypes.TEXT
  },
  id_categoria: {
    type: DataTypes.INTEGER,
    references: {
      model: Categoria,
      key: 'id'
    }
  },
  id_unidade_medida: {
    type: DataTypes.INTEGER,
    references: {
      model: UnidadeMedida,
      key: 'id'
    }
  },
  id_fornecedor_padrao: {
    type: DataTypes.INTEGER,
    references: {
      model: Fornecedor,
      key: 'id'
    }
  },
  preco_unitario_medio: {
    type: DataTypes.DECIMAL(10, 2),
    defaultValue: 0.00
  },
  estoque_minimo: {
    type: DataTypes.INTEGER,
    defaultValue: 0
  },
  estoque_maximo: {
    type: DataTypes.INTEGER // Pode ser nulo
  },
  codigo_barras: {
    type: DataTypes.STRING,
    unique: true // Garante unicidade
  },
  codigo_interno: {
    type: DataTypes.STRING,
    unique: true // Garante unicidade
  },
  // Remover quantidade_atual do modelo Item, pois é calculada dinamicamente ou mantida em outra tabela
  // quantidade_atual: { type: DataTypes.INTEGER, defaultValue: 0 }
}, {
  tableName: 'itens',
  timestamps: true, // Adiciona createdAt e updatedAt automaticamente
  underscored: true // Usa snake_case para colunas
});

module.exports = Item;