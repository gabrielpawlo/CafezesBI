--CRIAÇÃO DAS TABELAS

DROP TABLE IF EXISTS CLIENTE CASCADE;
CREATE TABLE CLIENTE
    (
        cpf 				CHAR(11) 			NOT NULL,
        pnome				VARCHAR(50)			NOT NULL,
        unome 				VARCHAR(50)			NOT NULL,
        premium				BOOLEAN				NOT NULL DEFAULT FALSE,
        
		PRIMARY KEY (cpf)
    );

DROP TABLE IF EXISTS FUNCIONARIO CASCADE;
CREATE TABLE FUNCIONARIO
    (
        id	 				SERIAL			 	NOT NULL,
        pnome				VARCHAR(50)			NOT NULL,
        unome 				VARCHAR(50)			NOT NULL,
		cpf 				CHAR(11) 			NOT NULL,
        funcao				VARCHAR(10)			NOT NULL CHECK(funcao IN ('estoquista', 'vendedor')),
        
		PRIMARY KEY (id),
		UNIQUE (cpf)
    );

DROP TABLE IF EXISTS FORNECEDOR CASCADE;
CREATE TABLE FORNECEDOR
    (
        id	 				SERIAL			 	NOT NULL,
        nome				VARCHAR(100)		NOT NULL,
        prazo_entrega		INTEGER				NOT NULL CHECK(prazo_entrega >= 0),
	
        PRIMARY KEY (id),
		UNIQUE (nome)
    );

DROP TABLE IF EXISTS PRODUTO CASCADE;
CREATE TABLE PRODUTO
    (
        codigo	 			SERIAL			 	NOT NULL,
        nome				VARCHAR(100)		NOT NULL,
        valor 				NUMERIC(10,2)		NOT NULL CHECK(valor > 0),
        qntd_estoque 		INTEGER				NOT NULL DEFAULT 0 CHECK(qntd_estoque >= 0),
        estoque_min 		INTEGER				NOT NULL DEFAULT 0 CHECK(estoque_min >= 0),
        validade 			DATE,				

        PRIMARY KEY (codigo),
		UNIQUE (nome)
    );

DROP TABLE IF EXISTS VENDA CASCADE;
CREATE TABLE VENDA
    (
        codigo_venda	 	SERIAL			 	NOT NULL,
        data				DATE				NOT NULL DEFAULT CURRENT_DATE,
        cpf_cliente 		CHAR(11)			NOT NULL,
        id_funcionario 		INTEGER				NOT NULL,		

        PRIMARY KEY (codigo_venda),
		FOREIGN KEY (cpf_cliente) REFERENCES CLIENTE (cpf)
		ON UPDATE CASCADE ON DELETE RESTRICT,
		FOREIGN KEY (id_funcionario) REFERENCES FUNCIONARIO (id)
		ON UPDATE CASCADE ON DELETE RESTRICT
    );

DROP TABLE IF EXISTS PEDIDO CASCADE;
CREATE TABLE PEDIDO
    (
        numero			 	SERIAL			 	NOT NULL,
        data_pedido			DATE				NOT NULL DEFAULT CURRENT_DATE,
        status		 		VARCHAR(10)			NOT NULL CHECK(status IN ('pendente', 'enviado', 'recebido')) DEFAULT 'pendente',
        
		PRIMARY KEY (numero)
    );

DROP TABLE IF EXISTS VENDA_CONTEM_PRODUTO CASCADE;
CREATE TABLE VENDA_CONTEM_PRODUTO
    (
        codigo_venda	 	INTEGER			 	NOT NULL,
        codigo_produto		INTEGER				NOT NULL,
        qntd		 		INTEGER				NOT NULL CHECK(qntd > 0),
        preco_praticado		NUMERIC(10,2)		NOT NULL CHECK(preco_praticado > 0),

		PRIMARY KEY (codigo_venda,codigo_produto),
		FOREIGN KEY (codigo_venda) REFERENCES VENDA (codigo_venda)
		ON UPDATE CASCADE ON DELETE CASCADE,
		FOREIGN KEY (codigo_produto) REFERENCES PRODUTO (codigo)
		ON UPDATE CASCADE ON DELETE RESTRICT
    );

DROP TABLE IF EXISTS PEDIDO_INCLUI_PRODUTO CASCADE;
CREATE TABLE PEDIDO_INCLUI_PRODUTO
    (
        numero_pedido	 	INTEGER			 	NOT NULL,
        codigo_produto		INTEGER				NOT NULL, 
        qntd_produto		INTEGER				NOT NULL CHECK(qntd_produto > 0),

		PRIMARY KEY (numero_pedido,codigo_produto),
		FOREIGN KEY (numero_pedido) REFERENCES PEDIDO (numero)
		ON UPDATE CASCADE ON DELETE CASCADE,
		FOREIGN KEY (codigo_produto) REFERENCES PRODUTO (codigo)
		ON UPDATE CASCADE ON DELETE RESTRICT
    );

DROP TABLE IF EXISTS PEDIDO_SOLICITA_FORNECEDOR CASCADE;
CREATE TABLE PEDIDO_SOLICITA_FORNECEDOR
    (
        numero_pedido	 	INTEGER			 	NOT NULL,
        id_fornecedor		INTEGER				NOT NULL,

		PRIMARY KEY (numero_pedido,id_fornecedor),
		FOREIGN KEY (numero_pedido) REFERENCES PEDIDO (numero)
		ON UPDATE CASCADE ON DELETE CASCADE,
		FOREIGN KEY (id_fornecedor) REFERENCES FORNECEDOR (id)
		ON UPDATE CASCADE ON DELETE RESTRICT
    );

-- INSERÇÃO DE TUPLAS

INSERT INTO CLIENTE (cpf, pnome, unome, premium) VALUES
    ('00000000001', 'Ana',      'Souza',    TRUE),
    ('00000000002', 'Bruno',    'Lima',     FALSE),
    ('00000000003', 'Carla',    'Mendes',   TRUE),
    ('00000000004', 'Diego',    'Rocha',    FALSE),
    ('00000000005', 'Elisa',    'Martins',  FALSE),
    ('00000000006', 'Felipe',   'Andrade',  TRUE);

INSERT INTO FUNCIONARIO (pnome, unome, cpf, funcao) VALUES
    ('Gabriela', 'Nunes',    '00000000101', 'vendedor'),
    ('Henrique', 'Alves',    '00000000102', 'vendedor'),
    ('Isabela',  'Costa',    '00000000103', 'estoquista'),
    ('Joao',     'Pereira',  '00000000104', 'estoquista'),
    ('Larissa',  'Gomes',    '00000000105', 'vendedor');

INSERT INTO FORNECEDOR (nome, prazo_entrega) VALUES
    ('Fazenda Jacu das Montanhas', 7),
    ('Importadora Civeta Rara',    30),
    ('Monkey Coffee Importacoes',  25),
    ('Black Ivory Trading',        45),
    ('Sitio Safra Especial',       5);

INSERT INTO PRODUTO (nome, valor, qntd_estoque, estoque_min, validade) VALUES
    -- bebidas
    ('Cappuccino',              14.00, 50, 10, NULL),
    ('Affogato',                18.00, 30, 10, NULL),
    ('Cold Brew',               15.00, 25,  8, NULL),
    ('Frape de Cafe',           22.00, 30, 10, NULL),
    ('Flat White',              16.00, 40, 10, NULL),
    ('Irish Coffee',            30.00, 20,  5, NULL),
    ('Espresso Tonic',          19.00, 30,  8, NULL),
    -- cafes raros
    ('Cafe de Jacu 1kg',      1640.00,  6,  2, '2027-06-30'),
    ('Kopi Luwak 1kg',        6725.00,  1,  2, '2027-05-31'),
    ('Monkey Coffee 1kg',     4136.51,  3,  1, '2027-04-30'),
    ('Black Ivory 1kg',       7091.16,  1,  2, '2027-07-31'),
    -- sazonais
    ('Frape de Natal',          26.00, 35, 10, '2026-12-31'),
    ('Microlote de Natal 250g', 95.00, 12,  5, '2027-01-15');

INSERT INTO PEDIDO (data_pedido, status) VALUES
    ('2026-10-28', 'recebido'),
    ('2026-11-10', 'recebido'),
    ('2026-11-20', 'enviado'),
    ('2026-11-25', 'recebido'),
    ('2026-12-07', 'pendente');

INSERT INTO PEDIDO_INCLUI_PRODUTO (numero_pedido, codigo_produto, qntd_produto) VALUES
    (1, 10,  3),
    (2,  8,  5),
    (3,  9,  3),
    (4, 13, 20),
    (5, 11,  2);

INSERT INTO PEDIDO_SOLICITA_FORNECEDOR (numero_pedido, id_fornecedor) VALUES
    (1, 3),
    (2, 1),
    (3, 2),
    (4, 5),
    (5, 4);

INSERT INTO VENDA (data, cpf_cliente, id_funcionario) VALUES
    ('2026-12-01', '00000000001', 1),
    ('2026-12-02', '00000000002', 2),
    ('2026-12-03', '00000000003', 5),
    ('2026-12-04', '00000000004', 1),
    ('2026-12-05', '00000000005', 2),
    ('2026-12-07', '00000000006', 5),
    ('2026-12-08', '00000000001', 1);

INSERT INTO VENDA_CONTEM_PRODUTO (codigo_venda, codigo_produto, qntd, preco_praticado) VALUES
    (1,  9, 1, 6725.00),
    (1,  1, 2,   14.00),
    (2,  4, 1,   22.00),
    (2, 12, 1,   26.00),
    (3, 11, 1, 7091.16),
    (4,  5, 2,   16.00),
    (4,  2, 1,   18.00),
    (5, 13, 2,   95.00),
    (6,  8, 1, 1640.00),
    (6,  6, 1,   30.00),
    (7, 12, 3,   26.00);