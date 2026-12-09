# CafezesBI – Banco de dados (Etapa 4)

Scripts SQL que criam e povoam o banco de dados do sistema, para **PostgreSQL** (testados no PostgreSQL 19).

## Arquivos

| Arquivo | O que faz |
|---|---|
| [`etapa-4-criar_tabelas.sql`](https://github.com/gabrielpawlo/CafezesBI/blob/main/implementacao/etapa-4-criar_tabelas.sql) | Apaga (se existirem) e cria as 9 tabelas, com chaves primárias, estrangeiras e restrições (`CHECK`, `UNIQUE`, `NOT NULL`) |
| [`etapa-4-povoar.sql`](https://github.com/gabrielpawlo/CafezesBI/blob/main/implementacao/etapa-4-povoar.sql) | Insere os dados de exemplo em todas as tabelas |
| [`etapa-4-criar_e_povoar.sql`](https://github.com/gabrielpawlo/CafezesBI/blob/main/implementacao/etapa-4-povoar.sql) | Cria e insere os dados direto (junção de todos scripts) |

## Como executar

```
ESCREVER COMO USUARIO PODE FAZER A CRIACAO E POVOAMENTO DO BD NA SUA MAQUINA LOCALMENTE

```


## Dados de exemplo

| Tabela | Linhas |
|---|---|
| CLIENTE | 6 |
| FUNCIONARIO | 5 |
| FORNECEDOR | 5 |
| PRODUTO | 13 |
| VENDA | 7 |
| PEDIDO | 5 |
| VENDA_CONTEM_PRODUTO | 11 |
| PEDIDO_INCLUI_PRODUTO | 5 |
| PEDIDO_SOLICITA_FORNECEDOR | 5 |

Os dados respeitam as cardinalidades do diagrama: toda venda tem ao menos um produto, todo pedido tem ao menos um produto e um fornecedor, e todo fornecedor tem ao menos um pedido.

## Consultas para testar

Produtos abaixo do estoque mínimo:

```sql
SELECT nome, qntd_estoque, estoque_min
FROM PRODUTO
WHERE qntd_estoque < estoque_min;
```

Total de cada venda:

```sql
SELECT v.codigo_venda, c.pnome AS cliente, f.pnome AS vendedor,
       SUM(i.qntd * i.preco_praticado) AS total
FROM VENDA v
JOIN CLIENTE c ON c.cpf = v.cpf_cliente
JOIN FUNCIONARIO f ON f.id = v.id_funcionario
JOIN VENDA_CONTEM_PRODUTO i ON i.codigo_venda = v.codigo_venda
GROUP BY v.codigo_venda, c.pnome, f.pnome
ORDER BY v.codigo_venda;
```
