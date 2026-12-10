# CafezesBI – Implementação (Etapas 4 e 5)

Banco de dados e aplicação do sistema de controle de estoque da cafeteria **CaFezes**.

- **Etapa 4:** scripts SQL que criam e povoam o banco de dados PostgreSQL.
- **Etapa 5:** aplicação web com backend Flask e frontend HTML, CSS e JavaScript, utilizando comandos SQL escritos manualmente, sem ORM.

**Aplicação online:** https://cafezesbi.onrender.com

*Hospedada em plano gratuito: se ficar um tempo sem acesso, a primeira visita pode levar cerca de 1 minuto para carregar.*

---

## Etapa 4 – Banco de dados

Scripts SQL para **PostgreSQL**.

### Arquivos

| Arquivo | O que faz |
|---|---|
| `etapa-4-criar_tabelas.sql` | Apaga (se existirem) e cria as 9 tabelas, com chaves primárias, estrangeiras e restrições (`CHECK`, `UNIQUE`, `NOT NULL`). |
| `etapa-4-povoar.sql` | Insere os dados de exemplo em todas as tabelas. |
| `etapa-4-criar_e_povoar.sql` | Cria as tabelas e insere os dados diretamente, reunindo os dois scripts anteriores. |

### Dados de exemplo

| Tabela | Linhas |
|---|---:|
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

**Produtos abaixo do estoque mínimo:**

```sql
SELECT nome, qntd_estoque, estoque_min
FROM PRODUTO
WHERE qntd_estoque < estoque_min;
```

**Total de cada venda:**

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

Sistema web que permite **inserir, consultar, alterar e excluir** dados do banco por meio de uma interface gráfica.

Todo o acesso ao banco é realizado por comandos SQL escritos manualmente e parametrizados. O `psycopg2` é utilizado somente como driver para conexão com o PostgreSQL, sem utilização de ORM.

### Tecnologias

| Camada | Tecnologia |
|---|---|
| Banco de dados | PostgreSQL (local ou Neon na nuvem) |
| Backend | Python 3 + Flask + `psycopg2` |
| Frontend | HTML, CSS e JavaScript puros |
| Hospedagem | Render (aplicação) + Neon (banco de dados) |

### Telas e funcionalidades

| Tela | O que faz |
|---|---|
| **Painel** | Resumo de produtos, clientes, pedidos em aberto e faturamento dos últimos 30 dias. Apresenta gráfico do nível de estoque em relação ao mínimo, produtos abaixo do mínimo, validade próxima e produtos mais vendidos. |
| **Alertas** | Apresenta produtos abaixo do estoque mínimo, sugestões de reposição, quantidades já pedidas e quanto ainda falta pedir. Permite realizar pedidos individualmente ou em conjunto. |
| **Vendas** | Lista vendas com seus itens e totais. Permite registrar novas vendas, selecionando cliente, vendedor e produtos, com baixa automática no estoque. |
| **Produtos** | Permite cadastrar produtos, editar preço, estoque mínimo e validade, além de excluir registros. |
| **Pedidos** | Permite criar pedidos de reposição e atualizar seus status: pendente, enviado e recebido. Ao receber um pedido, o estoque é atualizado. |
| **Clientes, Funcionários e Fornecedores** | Permite cadastrar, listar e excluir registros. |
| **Consulta SQL** | Permite executar consultas `SELECT` personalizadas, em modo somente leitura. |

### Regras de negócio e onde estão implementadas

| Regra | Implementação |
|---|---|
| Não vender sem estoque suficiente | A venda verifica a quantidade disponível antes de atualizar o estoque. |
| Baixar o estoque a cada venda | Atualização realizada na mesma transação da venda. |
| Registrar o funcionário responsável pela venda | Campo obrigatório; somente funcionários com função `vendedor` podem registrar vendas. |
| Venda com ao menos um item | Validação na rota, com cabeçalho e itens gravados na mesma transação. |
| Pedido com ao menos um produto e um fornecedor | Validação antes de registrar o pedido. |
| Receber pedido soma ao estoque | Atualização realizada ao alterar o status do pedido para recebido. |
| Não repetir cadastros | Restrições `UNIQUE` no banco de dados. |
| Editar preços de produtos | Rota `PUT /api/produtos/<codigo>`. |
| Alertar sobre estoque baixo | Rotas `GET /api/alertas` e `GET /api/painel`. |
| Impedir exclusão de registros vinculados | Chaves estrangeiras com restrição `RESTRICT`. |
| Consulta SQL somente leitura | Rota `POST /api/sql`, que aceita apenas consultas `SELECT`, com transação `READ ONLY`, limite de 5 segundos e de 500 linhas. |

**Sugestão de reposição:** utiliza o maior valor entre `2 × estoque mínimo − estoque atual` e a média mensal vendida (vendas dos últimos 90 dias divididas por 3). A quantidade que falta pedir considera os pedidos que ainda não foram recebidos.

---

## Comunicação entre frontend, backend e banco de dados

A aplicação possui duas etapas distintas de comunicação:

```text
Navegador (JavaScript)
        |
        | HTTP / JSON (fetch)
        v
Backend (Flask)
        |
        | SQL via psycopg2
        v
Banco de dados (PostgreSQL)
```

- **Frontend → Backend:** o arquivo `static/app.js` utiliza `fetch()` para enviar requisições HTTP às rotas `/api/...` do Flask. Essas rotas permitem que a interface envie e receba dados em formato JSON.
- **Backend → Banco de dados:** o arquivo `app.py` recebe as requisições, realiza as validações necessárias e executa comandos SQL escritos manualmente por meio do `psycopg2`.
- **Conexão com o banco:** o arquivo `db.py` gerencia a conexão com o PostgreSQL e as operações de `commit` e `rollback`.

### Atendimento ao requisito de SQL manual

O enunciado determina que a comunicação entre a linguagem de programação e o SGBD não utilize ORM, APIs ou outras bibliotecas que substituam a escrita de consultas e comandos SQL.

Nesse projeto, essa exigência é atendida da seguinte maneira:

- Não utilizamos ORM, como SQLAlchemy.
- Os comandos `SELECT`, `INSERT`, `UPDATE` e `DELETE` são escritos manualmente no código Python.
- O `psycopg2` é utilizado exclusivamente como driver de conexão com o PostgreSQL, sem gerar ou substituir as consultas SQL.
- Os valores enviados às consultas são parametrizados com `%s`, evitando a concatenação direta de dados nas instruções SQL.

**Sobre as rotas `/api/...`:** elas são endpoints HTTP internos da aplicação, utilizados exclusivamente para a comunicação entre o frontend e o backend. Não substituem os comandos SQL nem fazem a comunicação direta com o SGBD. O acesso ao PostgreSQL continua sendo realizado pelo Python, utilizando `psycopg2` e consultas SQL escritas manualmente.

### Estrutura

```text
implementacao/
├── README.md
├── etapa-4-criar_tabelas.sql
├── etapa-4-povoar.sql
├── etapa-4-criar_e_povoar.sql
└── app/
    ├── app.py
    ├── db.py
    ├── requirements.txt
    ├── .env.example
    ├── DEPLOY.md
    └── static/
        ├── index.html
        ├── style.css
        └── app.js
```

---

## Como executar

### Pré-requisitos

- Python 3.10 ou superior.
- Git.
- PostgreSQL instalado localmente ou uma conta no Neon.

### 1. Obter o código

```bash
git clone https://github.com/gabrielpawlo/CafezesBI.git
cd CafezesBI/implementacao
```

### 2. Criar e povoar o banco de dados

Escolha uma das opções abaixo.

**Opção A – PostgreSQL instalado na máquina**

Pelo terminal:

```bash
createdb -U postgres cafezesbi
psql -U postgres -d cafezesbi -f etapa-4-criar_e_povoar.sql
```

Ou pelo pgAdmin:

1. Abra o pgAdmin e conecte-se ao servidor PostgreSQL.
2. Clique com o botão direito em **Databases** e selecione **Create → Database**.
3. Informe `cafezesbi` como nome do banco e salve.
4. Selecione o banco criado e abra o **Query Tool**.
5. Abra o arquivo `etapa-4-criar_e_povoar.sql`, localizado na pasta `implementacao`.
6. Execute o script pressionando `F5`.

### 3. Executar localmente

Entre na pasta `app`:

```bash
cd app
```

**3.1. Configurar a conexão**

Copie o arquivo `.env.example` e renomeie a cópia para `.env`.

Preencha os dados da conexão com seu PostgreSQL local:

```env
DB_HOST=localhost
DB_PORT=5432
DB_NAME=cafezesbi
DB_USER=postgres
DB_PASSWORD=sua_senha
```

A porta `5432` é o padrão do PostgreSQL. Caso sua instalação utilize outra porta, informe a porta configurada no seu servidor.

Se a variável `DATABASE_URL` existir, ela terá prioridade sobre as variáveis `DB_*`.

O arquivo `.env` contém informações de acesso ao banco e não deve ser enviado ao GitHub.

**3.2. Criar o ambiente virtual e instalar as dependências**

No Windows, utilizando PowerShell:

```bash
python -m venv venv
venv\Scripts\activate
pip install -r requirements.txt
```

**3.3. Iniciar a aplicação**

```bash
python app.py
```

**3.4. Acessar o sistema**

Abra o navegador e acesse:

http://localhost:5000

No Linux ou macOS, a ativação do ambiente virtual deve ser feita com:

```bash
source venv/bin/activate
```

### 4. Executar online

A aplicação também está disponível em:

https://cafezesbi.onrender.com

O sistema utiliza o Render para hospedar a aplicação e o Neon para hospedar o banco de dados.

---
