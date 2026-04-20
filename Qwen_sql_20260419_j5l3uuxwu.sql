-- Índices para otimizar buscas comuns
CREATE INDEX idx_itens_nome ON itens (nome);
CREATE INDEX idx_itens_categoria ON itens (id_categoria);
CREATE INDEX idx_itens_codigo_interno ON itens (codigo_interno);
CREATE INDEX idx_itens_codigo_barras ON itens (codigo_barras);
CREATE INDEX idx_movimentacoes_data_tipo ON movimentacoes (data_movimentacao, tipo);
CREATE INDEX idx_lotes_validade ON lotes (data_validade);

-- Visão para facilitar consulta de estoque atual por item/lote/local
CREATE VIEW vw_estoque_atual AS
SELECT
    i.id AS id_item,
    i.uuid AS uuid_item,
    i.nome AS nome_item,
    l.id AS id_lote,
    l.numero_lote,
    l.quantidade_atual AS saldo_atual,
    l.data_validade,
    loc.id AS id_local,
    loc.nome AS nome_local
FROM itens i
JOIN lotes l ON i.id = l.id_item
JOIN movimentacoes m ON l.id = m.id_lote -- Pega a última movimentação de cada lote para o saldo
JOIN locais loc ON m.id_local_destino = loc.id -- Assume que o destino da última movimentação define o local atual
-- Esta visão é um exemplo simplificado. Em prática, requer lógica mais complexa ou uma tabela de estoque agregado.
-- Uma abordagem mais robusta é manter uma tabela 'estoque_atual' atualizada por triggers.

-- Tabela de Log de Auditoria (exemplo)
CREATE TABLE auditoria (
    id SERIAL PRIMARY KEY,
    tabela_afetada VARCHAR(100),
    operacao VARCHAR(10), -- 'INSERT', 'UPDATE', 'DELETE'
    dados_antigos JSONB, -- Armazena o estado antigo do registro
    dados_novos JSONB,   -- Armazena o estado novo do registro (para UPDATE/INSERT)
    id_usuario_logado INT REFERENCES usuarios(id),
    timestamp_log TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Trigger para popular a tabela de auditoria (exemplo para a tabela 'itens')
CREATE OR REPLACE FUNCTION log_audit_trigger()
RETURNS TRIGGER AS $$
BEGIN
    IF TG_OP = 'DELETE' THEN
        INSERT INTO auditoria (tabela_afetada, operacao, dados_antigos, id_usuario_logado)
        VALUES (TG_TABLE_NAME, TG_OP, to_jsonb(OLD), OLD.id_usuario_responsavel); -- Supondo um campo de usuário em OLD
        RETURN OLD;
    ELSIF TG_OP = 'UPDATE' THEN
        INSERT INTO auditoria (tabela_afetada, operacao, dados_antigos, dados_novos, id_usuario_logado)
        VALUES (TG_TABLE_NAME, TG_OP, to_jsonb(OLD), to_jsonb(NEW), NEW.id_usuario_responsavel); -- Supondo um campo de usuário em NEW
        RETURN NEW;
    ELSIF TG_OP = 'INSERT' THEN
        INSERT INTO auditoria (tabela_afetada, operacao, dados_novos, id_usuario_logado)
        VALUES (TG_TABLE_NAME, TG_OP, to_jsonb(NEW), NEW.id_usuario_responsavel); -- Supondo um campo de usuário em NEW
        RETURN NEW;
    END IF;
    RETURN NULL; -- Para eventos de gatilho
END;
$$ LANGUAGE plpgsql;

-- Aplica a trigger à tabela 'itens' (precisa de um campo de usuário em cada operação para rastrear)
-- CREATE TRIGGER itens_audit_trg
--     AFTER INSERT OR UPDATE OR DELETE ON itens
--     FOR EACH ROW EXECUTE PROCEDURE log_audit_trigger();
