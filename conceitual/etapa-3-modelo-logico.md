# Etapa 3 – Modelagem lógica do CafezesBI

Mapeamento conceitual-lógico a partir do diagrama ER da Etapa 2 ([`etapa-2-diagrama-er.png`](etapa-2-diagrama-er.png)).
O mapeamento visual, com as setas de chave estrangeira, está em [`etapa-3-mapeamento.pdf`](etapa-3-mapeamento.pdf).

Legenda: **PK** = chave primária, **FK** = chave estrangeira, `NN` = não nulo, `UQ` = único.

## 1. Esquema relacional

```
CLIENTE        (cpf PK, pnome, unome, premium)

FUNCIONARIO    (id PK, pnome, unome, cpf UQ, funcao)

FORNECEDOR     (id PK, nome, prazo_entrega)

PRODUTO        (codigo PK, nome, valor, qntd_estoque, estoque_min, validade)

VENDA          (codigo_venda PK, data,
                cpf_cliente     FK -> CLIENTE.cpf      NN,
                id_funcionario  FK -> FUNCIONARIO.id   NN)

PEDIDO         (numero PK, data_pedido, status)

VENDA_CONTEM_PRODUTO
               (codigo_venda  PK/FK -> VENDA.codigo_venda,
                codigo_produto PK/FK -> PRODUTO.codigo,
                qntd, preco_praticado)

PEDIDO_INCLUI_PRODUTO
               (numero_pedido  PK/FK -> PEDIDO.numero,
                codigo_produto PK/FK -> PRODUTO.codigo,
                qntd_produto)

PEDIDO_SOLICITA_FORNECEDOR
               (numero_pedido PK/FK -> PEDIDO.numero,
                id_fornecedor PK/FK -> FORNECEDOR.id)
```

Correspondência com os nomes do PDF de mapeamento: `V_CONTEM_P` = `VENDA_CONTEM_PRODUTO`, `P_INCLUI_P` = `PEDIDO_INCLUI_PRODUTO` e `P_SOLICITA_F` = `PEDIDO_SOLICITA_FORNECEDOR`.

## 2. Mapeamento dos relacionamentos

As cardinalidades do diagrama são lidas "do outro lado": o par ao lado de uma entidade diz quantas ocorrências dela se relacionam com cada ocorrência da outra entidade.

| Relacionamento | Cardinalidade | Tipo | Mapeamento |
|---|---|---|---|
| Realiza (Cliente – Venda) | Cliente (1,1), Venda (0,n) | 1:N | `cpf_cliente` em VENDA, NN |
| Registra (Funcionário – Venda) | Funcionário (1,1), Venda (0,n) | 1:N | `id_funcionario` em VENDA, NN |
| Contém (Venda – Produto) | Venda (0,n), Produto (1,n) | N:N | tabela VENDA_CONTEM_PRODUTO, com `qntd` e `preco_praticado` |
| Inclui (Pedido – Produto) | Pedido (0,n), Produto (1,n) | N:N | tabela PEDIDO_INCLUI_PRODUTO, com `qntd_produto` |
| Solicita (Pedido – Fornecedor) | Pedido (1,n), Fornecedor (1,n) | N:N | tabela PEDIDO_SOLICITA_FORNECEDOR |

Regras usadas:
- relacionamento 1:N: a chave estrangeira vai para o lado N;
- relacionamento N:N: vira uma tabela própria, com chave primária composta pelas chaves das duas entidades e com os atributos do relacionamento.

## 3. Domínios e restrições

**CLIENTE**

| Coluna | Tipo | Restrição |
|---|---|---|
| cpf | CHAR(11) | PK |
| pnome | VARCHAR(50) | NN |
| unome | VARCHAR(50) | NN |
| premium | BOOLEAN | NN, padrão falso |

**FUNCIONARIO**

| Coluna | Tipo | Restrição |
|---|---|---|
| id | INTEGER (serial) | PK |
| pnome | VARCHAR(50) | NN |
| unome | VARCHAR(50) | NN |
| cpf | CHAR(11) | NN, UQ |
| funcao | VARCHAR(10) | NN, `CHECK` em {`estoquista`, `vendedor`} |

**FORNECEDOR**

| Coluna | Tipo | Restrição |
|---|---|---|
| id | INTEGER (serial) | PK |
| nome | VARCHAR(100) | NN, UQ |
| prazo_entrega | INTEGER | NN, `CHECK` >= 0 (em dias) |

**PRODUTO**

| Coluna | Tipo | Restrição |
|---|---|---|
| codigo | INTEGER (serial) | PK |
| nome | VARCHAR(100) | NN, UQ |
| valor | NUMERIC(10,2) | NN, `CHECK` > 0 |
| qntd_estoque | INTEGER | NN, padrão 0, `CHECK` >= 0 |
| estoque_min | INTEGER | NN, padrão 0, `CHECK` >= 0 |
| validade | DATE | aceita nulo |

**VENDA**

| Coluna | Tipo | Restrição |
|---|---|---|
| codigo_venda | INTEGER (serial) | PK |
| data | DATE | NN, padrão data atual |
| cpf_cliente | CHAR(11) | NN, FK para CLIENTE(cpf) |
| id_funcionario | INTEGER | NN, FK para FUNCIONARIO(id) |

**PEDIDO**

| Coluna | Tipo | Restrição |
|---|---|---|
| numero | INTEGER (serial) | PK |
| data_pedido | DATE | NN, padrão data atual |
| status | VARCHAR(10) | NN, padrão `pendente`, `CHECK` em {`pendente`, `enviado`, `recebido`} |

**VENDA_CONTEM_PRODUTO**

| Coluna | Tipo | Restrição |
|---|---|---|
| codigo_venda | INTEGER | PK, FK para VENDA |
| codigo_produto | INTEGER | PK, FK para PRODUTO |
| qntd | INTEGER | NN, `CHECK` > 0 |
| preco_praticado | NUMERIC(10,2) | NN, `CHECK` > 0 |

**PEDIDO_INCLUI_PRODUTO**

| Coluna | Tipo | Restrição |
|---|---|---|
| numero_pedido | INTEGER | PK, FK para PEDIDO |
| codigo_produto | INTEGER | PK, FK para PRODUTO |
| qntd_produto | INTEGER | NN, `CHECK` > 0 |

**PEDIDO_SOLICITA_FORNECEDOR**

| Coluna | Tipo | Restrição |
|---|---|---|
| numero_pedido | INTEGER | PK, FK para PEDIDO |
| id_fornecedor | INTEGER | PK, FK para FORNECEDOR |

## 4. Regras de negócio

Regras que o banco não impõe só com chaves e `CHECK`, e que serão implementadas com *trigger* ou transação:

- Participação mínima 1 nos relacionamentos N:N: uma venda precisa ter ao menos um item, e um pedido precisa ter ao menos um produto e um fornecedor. A aplicação cria o cabeçalho e os itens na mesma transação.
- Não permitir venda de produto sem estoque suficiente (`qntd` maior que `qntd_estoque`).
- Ao registrar um item de venda, diminuir `qntd_estoque` do produto.
- Ao marcar um pedido como `recebido`, aumentar `qntd_estoque` com as quantidades de PEDIDO_INCLUI_PRODUTO.
- Alertar quando `qntd_estoque` for menor que `estoque_min` e sugerir reposição com base na média de vendas.
- Não repetir cadastros: CPF de cliente e de funcionário, nome de produto e nome de fornecedor são únicos.

## 5. Observações

- `PRODUTO.validade` guarda uma única data por produto. Para registrar uma validade para cada recebimento, a data passaria a ser atributo de PEDIDO_INCLUI_PRODUTO.
- *Solicita* é N:N : um pedido pode estar relacionado a um ou a vários fornecedores, ou seja, pode ser realizado por mais de um. Por isso existe a tabela PEDIDO_SOLICITA_FORNECEDOR.
- Em FUNCIONARIO, `id` é a chave primária e `cpf` é chave candidata (`UQ`): o `id` é o que se digita ao registrar a venda, e o `cpf` único impede cadastrar a mesma pessoa duas vezes.
- `cpf_cliente` é NN porque Cliente está (1,1) em *Realiza*: toda venda exige um cliente cadastrado.
