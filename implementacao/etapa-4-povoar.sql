-- CafezesBI - Etapa 4 (parte 2): inserção de dados de exemplo (fictícios)
-- Executar depois de criar_tabelas.sql, de uma vez só.
-- Os códigos usados nas tabelas de ligação dependem da ordem dos INSERT (colunas SERIAL).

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
