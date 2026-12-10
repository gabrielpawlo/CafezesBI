# CafezesBI – Implementação (Etapas 4 e 5)

Banco de dados e aplicação do sistema de controle de estoque da cafeteria **CaFezes**.

- **Etapa 4:** scripts SQL que criam e povoam o banco de dados (PostgreSQL).
- **Etapa 5:** aplicação web (backend Flask + frontend HTML/CSS/JavaScript) que acessa o banco com SQL escrito à mão, sem ORM.

**Aplicação online:** https://cafezesbi.onrender.com
*(hospedada em plano gratuito: se ficar um tempo sem acesso, a primeira visita pode levar cerca de 1 minuto para carregar)*

---

## Etapa 4 – Banco de dados

Scripts SQL para **PostgreSQL** (testados no PostgreSQL 19).

### Arquivos

| Arquivo | O que faz |
|---|---|
| [`etapa-4-criar_tabelas.sql`](https://github.com/gabrielpawlo/CafezesBI/blob/main/implementacao/etapa-4-criar_tabelas.sql) | Apaga (se existirem) e cria as 9 tabelas, com chaves primárias, estrangeiras e restrições (`CHECK`, `UNIQUE`, `NOT NULL`) |
| [`etapa-4-povoar.sql`](https://github.com/gabrielpawlo/CafezesBI/blob/main/implementacao/etapa-4-povoar.sql) | Insere os dados de exemplo em todas as tabelas |
| [`etapa-4-criar_e_povoar.sql`](https://github.com/gabrielpawlo/CafezesBI/blob/main/implementacao/etapa-4-criar_e_povoar.sql) | Cria e insere os dados direto (junção dos dois scripts anteriores) |

### Dados de exemplo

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

### Consultas para testar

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

---

## Etapa 5 – Aplicação

Sistema web que permite **inserir, consultar, alterar e excluir** dados do banco por uma interface gráfica, como exige o enunciado. Todo acesso ao banco é feito com comandos SQL escritos à mão e parametrizados; o `psycopg2` é usado apenas como driver de conexão.

### Tecnologias

| Camada | Tecnologia |
|---|---|
| Banco de dados | PostgreSQL (local ou [Neon](https://neon.tech) na nuvem) |
| Backend | Python 3 + Flask, driver `psycopg2` (sem ORM) |
| Frontend | HTML, CSS e JavaScript puros (gráfico em SVG, sem bibliotecas) |
| Hospedagem | Render (aplicação) + Neon (banco) |

### Telas e funcionalidades

| Tela | O que faz |
|---|---|
| **Painel** | Resumo (produtos, clientes, pedidos em aberto, faturamento dos últimos 30 dias), gráfico do nível de estoque de cada produto em relação ao mínimo, produtos abaixo do mínimo, validade próxima e mais vendidos |
| **Alertas** | Produtos abaixo do estoque mínimo com sugestão de reposição, quantidade já pedida e quanto ainda falta pedir; botões **Pedir** e **Pedir todos**; fornecedores ordenados por prazo; passo a passo de reposição. O menu mostra um contador de alertas |
| **Vendas** | Lista vendas com itens e total; registra nova venda (cliente, vendedor responsável e itens) e baixa o estoque |
| **Produtos** | Cadastra produto, edita preço, estoque mínimo e validade, e exclui |
| **Pedidos** | Cria pedido de reposição (produtos e fornecedores) e avança o status: pendente → enviado → recebido (ao receber, o estoque é atualizado) |
| **Clientes, Funcionários, Fornecedores** | Cadastro, listagem e exclusão |
| **Consulta SQL** | Campo para consultas `SELECT` livres, somente leitura |

### Regras de negócio e onde estão implementadas

| Regra | Implementação |
|---|---|
| Não vender sem estoque suficiente | `POST /api/vendas`: `UPDATE ... WHERE qntd_estoque >= qtd`; se falhar, a transação inteira é desfeita |
| Estoque baixa a cada venda | Na mesma transação da venda |
| Registrar o funcionário responsável pela venda | Campo obrigatório; só funcionários com função `vendedor` podem registrar vendas |
| Venda com ao menos 1 item; pedido com ao menos 1 produto e 1 fornecedor | Validação na rota, com cabeçalho e itens gravados na mesma transação |
| Receber pedido soma ao estoque | `PATCH /api/pedidos/<n>/status` |
| Não repetir clientes, funcionários, produtos e fornecedores | Restrições `UNIQUE` do banco, com mensagem amigável na tela |
| Editar preços de produtos | `PUT /api/produtos/<codigo>` |
| Alertar estoque abaixo do mínimo e sugerir reposição | `GET /api/alertas` e `GET /api/painel` |
| Excluir produto, cliente, funcionário ou fornecedor | `DELETE /api/<cadastro>/<id>`; se houver vendas ou pedidos vinculados, a chave estrangeira `RESTRICT` bloqueia e a tela explica o motivo |
| Tela de consulta SQL | `POST /api/sql`: aceita só `SELECT`, roda em transação `READ ONLY` com limite de 5 s e de 500 linhas |

**Sugestão de reposição** = maior valor entre `2 × estoque mínimo − estoque atual` e a média mensal vendida (vendas dos últimos 90 dias ÷ 3). O que **falta pedir** é a sugestão menos o que já está em pedidos ainda não recebidos.

### Como front, back e banco se conectam

```
Navegador (static/app.js) --fetch JSON--> Flask (app.py) --SQL via psycopg2 (db.py)--> PostgreSQL
```

- `static/app.js` desenha as telas e chama as rotas `/api/...` com `fetch()`. O frontend nunca acessa o banco diretamente.
- `app.py` recebe o JSON, valida, executa SQL parametrizado (`%s`, nunca concatenando texto) e devolve JSON.
- `db.py` abre a conexão e faz commit/rollback automático. Ele lê a variável `DATABASE_URL` (Neon, produção ou local) ou, se ela não existir, as variáveis `DB_*` (PostgreSQL instalado na máquina).

### Estrutura

```
implementacao/
├── README.md                        (este arquivo)
├── etapa-4-criar_tabelas.sql
├── etapa-4-povoar.sql
├── etapa-4-criar_e_povoar.sql
└── app/
    ├── app.py                       (rotas da API e regras de negócio)
    ├── db.py                        (conexão com o PostgreSQL)
    ├── requirements.txt
    ├── .env.example                 (modelo de configuração, sem dados reais)
    ├── DEPLOY.md                    (passo a passo detalhado do deploy)
    └── static/
        ├── index.html
        ├── style.css
        └── app.js
```

---

## Como executar

Pré-requisitos: **Python 3.10+** e **Git**. Para o banco, escolha uma das opções (Neon na nuvem ou PostgreSQL instalado).

### 1. Obter o código

```
git clone https://github.com/gabrielpawlo/CafezesBI.git
cd CafezesBI/implementacao/app
```

### 2. Criar e povoar o banco de dados

Faça **uma** das opções. O script apaga e recria as tabelas, então rodá-lo de novo restaura os dados de exemplo.

**Opção A – PostgreSQL instalado na sua máquina:**

```
createdb -U postgres cafezesbi
psql -U postgres -d cafezesbi -f ../etapa-4-criar_e_povoar.sql
```

**Opção B – Neon (nuvem):**

1. Crie uma conta em https://neon.tech e um projeto (por exemplo, `cafezesbi`).
2. Em **Connect**, copie a *connection string* (começa com `postgresql://` e termina com `?sslmode=require`).
3. Rode o script no banco do Neon:
   ```
   psql "SUA_CONNECTION_STRING" -f ../etapa-4-criar_e_povoar.sql
   ```
   Sem `psql`, abra o **SQL Editor** do Neon, cole o conteúdo de `etapa-4-criar_e_povoar.sql` e execute.
4. Confira com `SELECT COUNT(*) FROM PRODUTO;`: deve retornar **13**.

### 3. Executar localmente

**3.1. Configurar a conexão.** Copie `.env.example` para `.env` (na pasta `app`) e preencha **uma** destas opções. O arquivo `.env` é secreto e não vai para o GitHub.

Para usar o PostgreSQL local:

```
DB_HOST=localhost
DB_PORT=5432
DB_NAME=cafezesbi
DB_USER=postgres
DB_PASSWORD=sua_senha
```

Se `DATABASE_URL` existir, ela tem prioridade sobre as variáveis `DB_*`. Salve o arquivo em **UTF-8**.

**3.2. Instalar as dependências e iniciar** (Windows, PowerShell):

```
python -m venv venv
venv\Scripts\activate
pip install -r requirements.txt
python app.py
```

No Linux ou macOS, troque a ativação por `source venv/bin/activate`.

**3.3.** Abra **http://localhost:5000** no navegador.

### 4. Executar online (Neon + Render)

A aplicação foi publicada em https://cafezesbi.onrender.com/

### Problemas comuns

| Sintoma | Causa provável |
|---|---|
| "Não foi possível conectar ao banco de dados" | `DATABASE_URL` ausente, mal formatada ou com senha desatualizada; ou `.env` vazio |
| Erro de decodificação (`UnicodeDecodeError`) ao conectar local | O `.env` não foi lido (arquivo vazio, nome errado, como `.env.txt`, ou codificação diferente de UTF-8) e o programa tentou o `localhost` |
| Telas com erro depois de conectar | O banco não foi povoado: rode de novo o `etapa-4-criar_e_povoar.sql` |
| Site online demora a abrir | O plano gratuito suspende o serviço quando ocioso; aguarde cerca de 1 minuto |
