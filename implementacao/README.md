# CafezesBI – Banco de dados (Etapa 4)

Scripts SQL que criam e povoam o banco de dados do sistema, para **PostgreSQL** (testados no PostgreSQL 16).

## Arquivos

| Arquivo | O que faz |
|---|---|
| [`etapa-4-criar_tabelas.sql`](https://github.com/gabrielpawlo/CafezesBI/blob/main/implementacao/etapa-4-criar_tabelas.sql) | Apaga (se existirem) e cria as 9 tabelas, com chaves primárias, estrangeiras e restrições (`CHECK`, `UNIQUE`, `NOT NULL`) |
| [`etapa-4-povoar.sql`](https://github.com/gabrielpawlo/CafezesBI/blob/main/implementacao/etapa-4-povoar.sql) | Insere os dados de exemplo (fictícios) em todas as tabelas |

## Como executar

1. Criar o banco de dados (no pgAdmin, ou pelo terminal):

   ```
   createdb -U postgres cafezesbi
   ```

2. Criar as tabelas e depois povoar, nessa ordem:

   ```
   psql -U postgres -d cafezesbi -f criar_tabelas.sql
   psql -U postgres -d cafezesbi -f povoar.sql
   ```

   Também funciona abrir cada arquivo na ferramenta de consulta do pgAdmin e executar.

Observações:

- Execute o `povoar.sql` **inteiro, de uma vez**. As tabelas de ligação usam códigos gerados pelas colunas `SERIAL`, que dependem da ordem dos `INSERT`.
- Rodar `criar_tabelas.sql` de novo **apaga todos os dados** e recria as tabelas. As mensagens `NOTICE` sobre `drop cascades` são normais.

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

## Gerar um backup da base

Depois de criar e povoar, para gerar um arquivo com a base completa:

```
pg_dump -U postgres --no-owner -f cafezesbi_backup.sql cafezesbi
```

Para restaurar em outro banco vazio:

```
psql -U postgres -d cafezesbi_novo -f cafezesbi_backup.sql
```
