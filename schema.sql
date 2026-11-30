-- =====================================================================
-- Sistema de Gestão de Fazenda - Esquema PostgreSQL
-- Escopo: cadastro de usuário (login) + caso de uso do Fazendeiro:
--         "Criar, atribuir e notificar tarefas"
-- Regras cobertas: RN-001, RN-002, RN-003, RN-009
-- Requisitos cobertos: RF-001, RF-002, RF-004, RF-005, RF-006, RNF-001, RNF-005
-- Execução: psql -U postgres -d fazenda -f schema.sql
-- =====================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;   -- usado apenas no seed (crypt/gen_salt)

-- ---------------------------------------------------------------------
-- Limpeza (permite reexecutar o script em ambiente de desenvolvimento)
-- ---------------------------------------------------------------------
DROP TABLE IF EXISTS notificacoes CASCADE;
DROP TABLE IF EXISTS tarefas CASCADE;
DROP TABLE IF EXISTS funcionarios CASCADE;
DROP TABLE IF EXISTS fazendas CASCADE;
DROP TABLE IF EXISTS usuarios CASCADE;
DROP TYPE  IF EXISTS perfil_acesso CASCADE;
DROP TYPE  IF EXISTS status_tarefa CASCADE;

-- ---------------------------------------------------------------------
-- Tipos enumerados
-- ---------------------------------------------------------------------
CREATE TYPE perfil_acesso AS ENUM (
    'fazendeiro',
    'funcionario',
    'administrador',
    'gerente_financeiro',
    'estoquista'
);

CREATE TYPE status_tarefa AS ENUM (
    'pendente',
    'em_andamento',
    'concluida',
    'cancelada'
);

-- ---------------------------------------------------------------------
-- USUARIOS  (RN-001: um único perfil por usuário | RN-009: autenticação)
-- A senha NUNCA é guardada em texto puro: a API grava o hash (bcrypt).
-- ---------------------------------------------------------------------
CREATE TABLE usuarios (
    id            SERIAL PRIMARY KEY,
    nome          VARCHAR(120)  NOT NULL,
    email         VARCHAR(160)  NOT NULL,
    senha_hash    VARCHAR(255)  NOT NULL,
    perfil        perfil_acesso NOT NULL,          -- RN-001: coluna única = perfil único
    ativo         BOOLEAN       NOT NULL DEFAULT TRUE,   -- RF-001: bloquear usuário inativo
    criado_em     TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_usuarios_email UNIQUE (email),
    CONSTRAINT ck_usuarios_email CHECK (email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$')
);

CREATE INDEX idx_usuarios_perfil ON usuarios (perfil);

-- ---------------------------------------------------------------------
-- FAZENDAS (um fazendeiro é dono de uma fazenda)
-- ---------------------------------------------------------------------
CREATE TABLE fazendas (
    id             SERIAL PRIMARY KEY,
    nome           VARCHAR(120) NOT NULL,
    localizacao    VARCHAR(200),
    fazendeiro_id  INTEGER      NOT NULL UNIQUE REFERENCES usuarios (id) ON DELETE RESTRICT,
    criado_em      TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

-- ---------------------------------------------------------------------
-- FUNCIONARIOS (RF-004: cadastro feito pelo Fazendeiro - RN-002)
-- Liga um usuário de perfil 'funcionario' a uma fazenda.
-- ---------------------------------------------------------------------
CREATE TABLE funcionarios (
    usuario_id   INTEGER PRIMARY KEY REFERENCES usuarios (id) ON DELETE CASCADE,
    fazenda_id   INTEGER      NOT NULL REFERENCES fazendas (id) ON DELETE CASCADE,
    cargo        VARCHAR(80),
    telefone     VARCHAR(30),
    criado_por   INTEGER      NOT NULL REFERENCES usuarios (id),
    criado_em    TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_funcionarios_fazenda ON funcionarios (fazenda_id);

-- ---------------------------------------------------------------------
-- TAREFAS (RF-005 / RN-003)
-- ---------------------------------------------------------------------
CREATE TABLE tarefas (
    id              SERIAL PRIMARY KEY,
    titulo          VARCHAR(150)  NOT NULL,
    descricao       TEXT          NOT NULL,
    prazo           DATE          NOT NULL,
    status          status_tarefa NOT NULL DEFAULT 'pendente',  -- status inicial automático
    criador_id      INTEGER       NOT NULL REFERENCES usuarios (id),
    responsavel_id  INTEGER       NOT NULL REFERENCES funcionarios (usuario_id),
    criado_em       TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
    atualizado_em   TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
    CONSTRAINT ck_tarefas_titulo CHECK (LENGTH(TRIM(titulo)) > 0)
);

CREATE INDEX idx_tarefas_responsavel ON tarefas (responsavel_id, status);
CREATE INDEX idx_tarefas_criador     ON tarefas (criador_id);

-- ---------------------------------------------------------------------
-- NOTIFICACOES (RF-006)
-- ---------------------------------------------------------------------
CREATE TABLE notificacoes (
    id          SERIAL PRIMARY KEY,
    usuario_id  INTEGER     NOT NULL REFERENCES usuarios (id) ON DELETE CASCADE,
    tarefa_id   INTEGER     REFERENCES tarefas (id) ON DELETE CASCADE,
    mensagem    VARCHAR(300) NOT NULL,
    lida        BOOLEAN     NOT NULL DEFAULT FALSE,
    criada_em   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_notificacoes_usuario ON notificacoes (usuario_id, lida, criada_em DESC);

-- =====================================================================
-- REGRAS DE NEGÓCIO NO BANCO (defesa em profundidade - RNF-001 / RNF-005)
-- =====================================================================

-- RN-002: somente Fazendeiro (ou Administrador, exceção da regra) cadastra funcionário.
-- Também garante que o usuário vinculado tem perfil 'funcionario'.
CREATE OR REPLACE FUNCTION fn_valida_funcionario() RETURNS TRIGGER AS $$
DECLARE
    v_perfil_alvo   perfil_acesso;
    v_perfil_criador perfil_acesso;
BEGIN
    SELECT perfil INTO v_perfil_alvo    FROM usuarios WHERE id = NEW.usuario_id;
    SELECT perfil INTO v_perfil_criador FROM usuarios WHERE id = NEW.criado_por;

    IF v_perfil_alvo IS DISTINCT FROM 'funcionario' THEN
        RAISE EXCEPTION 'Usuário % não possui perfil funcionario', NEW.usuario_id
            USING ERRCODE = 'check_violation';
    END IF;

    IF v_perfil_criador NOT IN ('fazendeiro', 'administrador') THEN
        RAISE EXCEPTION 'Somente Fazendeiro ou Administrador pode cadastrar funcionários (RN-002)'
            USING ERRCODE = 'insufficient_privilege';
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_valida_funcionario
    BEFORE INSERT ON funcionarios
    FOR EACH ROW EXECUTE FUNCTION fn_valida_funcionario();

-- RN-003: somente Fazendeiro cria tarefas; responsável precisa ser funcionário ATIVO.
CREATE OR REPLACE FUNCTION fn_valida_tarefa() RETURNS TRIGGER AS $$
DECLARE
    v_perfil_criador perfil_acesso;
    v_criador_ativo  BOOLEAN;
    v_resp_ativo     BOOLEAN;
    v_fazenda_criador INTEGER;
    v_fazenda_resp    INTEGER;
BEGIN
    SELECT perfil, ativo INTO v_perfil_criador, v_criador_ativo
      FROM usuarios WHERE id = NEW.criador_id;

    IF v_perfil_criador IS DISTINCT FROM 'fazendeiro' OR v_criador_ativo IS NOT TRUE THEN
        RAISE EXCEPTION 'Somente um Fazendeiro ativo pode criar tarefas (RN-003)'
            USING ERRCODE = 'insufficient_privilege';
    END IF;

    SELECT u.ativo INTO v_resp_ativo FROM usuarios u WHERE u.id = NEW.responsavel_id;
    IF v_resp_ativo IS NOT TRUE THEN
        RAISE EXCEPTION 'Funcionário responsável inexistente ou inativo (RF-005)'
            USING ERRCODE = 'check_violation';
    END IF;

    -- o funcionário deve pertencer à fazenda do fazendeiro criador
    SELECT id INTO v_fazenda_criador FROM fazendas WHERE fazendeiro_id = NEW.criador_id;
    SELECT fazenda_id INTO v_fazenda_resp FROM funcionarios WHERE usuario_id = NEW.responsavel_id;

    IF v_fazenda_criador IS NULL OR v_fazenda_criador IS DISTINCT FROM v_fazenda_resp THEN
        RAISE EXCEPTION 'Funcionário não pertence à fazenda do fazendeiro'
            USING ERRCODE = 'check_violation';
    END IF;

    IF TG_OP = 'INSERT' AND NEW.prazo < CURRENT_DATE THEN
        RAISE EXCEPTION 'O prazo da tarefa não pode estar no passado'
            USING ERRCODE = 'check_violation';
    END IF;

    NEW.atualizado_em := NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_valida_tarefa
    BEFORE INSERT OR UPDATE OF responsavel_id ON tarefas
    FOR EACH ROW EXECUTE FUNCTION fn_valida_tarefa();

-- RF-006: notifica o funcionário imediatamente após criar/reatribuir a tarefa.
-- A tarefa existe na lista do funcionário mesmo que a notificação falhe,
-- pois a notificação é uma linha separada na tabela notificacoes.
CREATE OR REPLACE FUNCTION fn_notifica_tarefa() RETURNS TRIGGER AS $$
BEGIN
    -- em UPDATE, só notifica se o responsável realmente mudou
    IF TG_OP = 'UPDATE' AND OLD.responsavel_id IS NOT DISTINCT FROM NEW.responsavel_id THEN
        RETURN NEW;
    END IF;

    INSERT INTO notificacoes (usuario_id, tarefa_id, mensagem)
    VALUES (
        NEW.responsavel_id,
        NEW.id,
        'Nova tarefa atribuída: ' || NEW.titulo || ' (prazo ' || TO_CHAR(NEW.prazo, 'DD/MM/YYYY') || ')'
    );
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_notifica_tarefa
    AFTER INSERT OR UPDATE OF responsavel_id ON tarefas
    FOR EACH ROW EXECUTE FUNCTION fn_notifica_tarefa();

-- =====================================================================
-- FUNÇÕES DE APOIO AO CASO DE USO (chamadas pela API)
-- =====================================================================

-- Cadastro de usuário (login). O hash é gerado na API (bcrypt) e passado aqui.
-- Se o perfil for 'fazendeiro', cria também a fazenda dele.
CREATE OR REPLACE FUNCTION cadastrar_usuario(
    p_nome         VARCHAR,
    p_email        VARCHAR,
    p_senha_hash   VARCHAR,
    p_perfil       perfil_acesso,
    p_nome_fazenda VARCHAR DEFAULT NULL
) RETURNS INTEGER AS $$
DECLARE
    v_id INTEGER;
BEGIN
    INSERT INTO usuarios (nome, email, senha_hash, perfil)
    VALUES (p_nome, LOWER(p_email), p_senha_hash, p_perfil)
    RETURNING id INTO v_id;

    IF p_perfil = 'fazendeiro' THEN
        INSERT INTO fazendas (nome, fazendeiro_id)
        VALUES (COALESCE(p_nome_fazenda, 'Fazenda de ' || p_nome), v_id);
    END IF;

    RETURN v_id;
END;
$$ LANGUAGE plpgsql;

-- Cadastro de funcionário pelo fazendeiro (RF-004). Cria usuário + vínculo.
CREATE OR REPLACE FUNCTION cadastrar_funcionario(
    p_fazendeiro_id INTEGER,
    p_nome          VARCHAR,
    p_email         VARCHAR,
    p_senha_hash    VARCHAR,
    p_cargo         VARCHAR DEFAULT NULL,
    p_telefone      VARCHAR DEFAULT NULL
) RETURNS INTEGER AS $$
DECLARE
    v_fazenda_id INTEGER;
    v_id         INTEGER;
BEGIN
    SELECT id INTO v_fazenda_id FROM fazendas WHERE fazendeiro_id = p_fazendeiro_id;
    IF v_fazenda_id IS NULL THEN
        RAISE EXCEPTION 'Fazendeiro % não possui fazenda cadastrada', p_fazendeiro_id
            USING ERRCODE = 'insufficient_privilege';
    END IF;

    v_id := cadastrar_usuario(p_nome, p_email, p_senha_hash, 'funcionario');

    INSERT INTO funcionarios (usuario_id, fazenda_id, cargo, telefone, criado_por)
    VALUES (v_id, v_fazenda_id, p_cargo, p_telefone, p_fazendeiro_id);

    RETURN v_id;
END;
$$ LANGUAGE plpgsql;

-- Caso de uso principal: criar + atribuir + notificar (RF-005 e RF-006).
-- Tudo em uma única transação implícita: ou grava a tarefa e a notificação, ou nada.
CREATE OR REPLACE FUNCTION criar_tarefa(
    p_fazendeiro_id  INTEGER,
    p_titulo         VARCHAR,
    p_descricao      TEXT,
    p_prazo          DATE,
    p_responsavel_id INTEGER
) RETURNS INTEGER AS $$
DECLARE
    v_id INTEGER;
BEGIN
    INSERT INTO tarefas (titulo, descricao, prazo, criador_id, responsavel_id)
    VALUES (TRIM(p_titulo), p_descricao, p_prazo, p_fazendeiro_id, p_responsavel_id)
    RETURNING id INTO v_id;

    RETURN v_id;   -- a notificação é gerada pelo trigger trg_notifica_tarefa
END;
$$ LANGUAGE plpgsql;

-- =====================================================================
-- VIEWS ÚTEIS PARA A API / DASHBOARD
-- =====================================================================

-- Funcionários ativos da fazenda de um fazendeiro (para o <select> de atribuição)
CREATE OR REPLACE VIEW vw_funcionarios_fazenda AS
SELECT f.fazenda_id,
       fz.fazendeiro_id,
       u.id    AS id,
       u.nome,
       u.email,
       f.cargo,
       f.criado_em
FROM funcionarios f
JOIN usuarios u  ON u.id = f.usuario_id AND u.ativo
JOIN fazendas fz ON fz.id = f.fazenda_id;

-- Tarefas criadas pelo fazendeiro, com nome do responsável
CREATE OR REPLACE VIEW vw_tarefas_detalhe AS
SELECT t.id,
       t.titulo,
       t.descricao,
       t.prazo,
       t.status,
       t.criador_id,
       t.responsavel_id,
       u.nome AS responsavel_nome,
       t.criado_em,
       t.atualizado_em
FROM tarefas t
JOIN usuarios u ON u.id = t.responsavel_id;

-- =====================================================================
-- SEED DE DESENVOLVIMENTO (senha de todos: "Senha@123")
-- Remover em produção.
-- =====================================================================
DO $$
DECLARE
    v_fazendeiro INTEGER;
    v_func1      INTEGER;
    v_func2      INTEGER;
    v_hash       TEXT := crypt('Senha@123', gen_salt('bf', 10));
BEGIN
    v_fazendeiro := cadastrar_usuario('João Fazendeiro', 'joao@fazenda.com', v_hash, 'fazendeiro', 'Fazenda Boa Vista');
    v_func1      := cadastrar_funcionario(v_fazendeiro, 'Maria Silva',  'maria@fazenda.com',  v_hash, 'Tratorista', '(44) 99999-0001');
    v_func2      := cadastrar_funcionario(v_fazendeiro, 'Carlos Souza', 'carlos@fazenda.com', v_hash, 'Veterinário', '(44) 99999-0002');

    PERFORM criar_tarefa(v_fazendeiro, 'Revisar cercas do pasto 3', 'Verificar arames rompidos e mourões soltos.', CURRENT_DATE + 7, v_func1);
    PERFORM criar_tarefa(v_fazendeiro, 'Vacinação do lote B', 'Aplicar vacina contra febre aftosa.', CURRENT_DATE + 3, v_func2);
END $$;

-- Conferência rápida:
-- SELECT * FROM vw_tarefas_detalhe;
-- SELECT * FROM notificacoes;
