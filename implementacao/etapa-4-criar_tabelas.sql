-- CafezesBI - Etapa 4 (parte 1): criação das tabelas
-- SGBD: PostgreSQL
-- Atenção: este script apaga e recria as tabelas, então todos os dados são perdidos.

DROP TABLE IF EXISTS CLIENTE CASCADE;
CREATE TABLE CLIENTE
    (
        cpf                 CHAR(11)            NOT NULL,
        pnome               VARCHAR(50)         NOT NULL,
        unome               VARCHAR(50)         NOT NULL,
        premium             BOOLEAN             NOT NULL DEFAULT FALSE,

        PRIMARY KEY (cpf)
    );

DROP TABLE IF EXISTS FUNCIONARIO CASCADE;
CREATE TABLE FUNCIONARIO
    (
        id                  SERIAL              NOT NULL,
        pnome               VARCHAR(50)         NOT NULL,
        unome               VARCHAR(50)         NOT NULL,
        cpf                 CHAR(11)            NOT NULL,
        funcao              VARCHAR(10)         NOT NULL CHECK(funcao IN ('estoquista', 'vendedor')),

        PRIMARY KEY (id),
        UNIQUE (cpf)
    );

DROP TABLE IF EXISTS FORNECEDOR CASCADE;
CREATE TABLE FORNECEDOR
    (
        id                  SERIAL              NOT NULL,
        nome                VARCHAR(100)        NOT NULL,
        prazo_entrega       INTEGER             NOT NULL CHECK(prazo_entrega >= 0),

        PRIMARY KEY (id),
        UNIQUE (nome)
    );

DROP TABLE IF EXISTS PRODUTO CASCADE;
CREATE TABLE PRODUTO
    (
        codigo              SERIAL              NOT NULL,
        nome                VARCHAR(100)        NOT NULL,
        valor               NUMERIC(10,2)       NOT NULL CHECK(valor > 0),
        qntd_estoque        INTEGER             NOT NULL DEFAULT 0 CHECK(qntd_estoque >= 0),
        estoque_min         INTEGER             NOT NULL DEFAULT 0 CHECK(estoque_min >= 0),
        validade            DATE,

        PRIMARY KEY (codigo),
        UNIQUE (nome)
    );

DROP TABLE IF EXISTS VENDA CASCADE;
CREATE TABLE VENDA
    (
        codigo_venda        SERIAL              NOT NULL,
        data                DATE                NOT NULL DEFAULT CURRENT_DATE,
        cpf_cliente         CHAR(11)            NOT NULL,
        id_funcionario      INTEGER             NOT NULL,

        PRIMARY KEY (codigo_venda),
        FOREIGN KEY (cpf_cliente) REFERENCES CLIENTE (cpf)
            ON UPDATE CASCADE ON DELETE RESTRICT,
        FOREIGN KEY (id_funcionario) REFERENCES FUNCIONARIO (id)
            ON UPDATE CASCADE ON DELETE RESTRICT
    );

DROP TABLE IF EXISTS PEDIDO CASCADE;
CREATE TABLE PEDIDO
    (
        numero              SERIAL              NOT NULL,
        data_pedido         DATE                NOT NULL DEFAULT CURRENT_DATE,
        status              VARCHAR(10)         NOT NULL CHECK(status IN ('pendente', 'enviado', 'recebido')) DEFAULT 'pendente',

        PRIMARY KEY (numero)
    );

DROP TABLE IF EXISTS VENDA_CONTEM_PRODUTO CASCADE;
CREATE TABLE VENDA_CONTEM_PRODUTO
    (
        codigo_venda        INTEGER             NOT NULL,
        codigo_produto      INTEGER             NOT NULL,
        qntd                INTEGER             NOT NULL CHECK(qntd > 0),
        preco_praticado     NUMERIC(10,2)       NOT NULL CHECK(preco_praticado > 0),

        PRIMARY KEY (codigo_venda, codigo_produto),
        FOREIGN KEY (codigo_venda) REFERENCES VENDA (codigo_venda)
            ON UPDATE CASCADE ON DELETE CASCADE,
        FOREIGN KEY (codigo_produto) REFERENCES PRODUTO (codigo)
            ON UPDATE CASCADE ON DELETE RESTRICT
    );

DROP TABLE IF EXISTS PEDIDO_INCLUI_PRODUTO CASCADE;
CREATE TABLE PEDIDO_INCLUI_PRODUTO
    (
        numero_pedido       INTEGER             NOT NULL,
        codigo_produto      INTEGER             NOT NULL,
        qntd_produto        INTEGER             NOT NULL CHECK(qntd_produto > 0),

        PRIMARY KEY (numero_pedido, codigo_produto),
        FOREIGN KEY (numero_pedido) REFERENCES PEDIDO (numero)
            ON UPDATE CASCADE ON DELETE CASCADE,
        FOREIGN KEY (codigo_produto) REFERENCES PRODUTO (codigo)
            ON UPDATE CASCADE ON DELETE RESTRICT
    );

DROP TABLE IF EXISTS PEDIDO_SOLICITA_FORNECEDOR CASCADE;
CREATE TABLE PEDIDO_SOLICITA_FORNECEDOR
    (
        numero_pedido       INTEGER             NOT NULL,
        id_fornecedor       INTEGER             NOT NULL,

        PRIMARY KEY (numero_pedido, id_fornecedor),
        FOREIGN KEY (numero_pedido) REFERENCES PEDIDO (numero)
            ON UPDATE CASCADE ON DELETE CASCADE,
        FOREIGN KEY (id_fornecedor) REFERENCES FORNECEDOR (id)
            ON UPDATE CASCADE ON DELETE RESTRICT
    );
