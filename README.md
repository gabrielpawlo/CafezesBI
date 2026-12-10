# CafezesBI

Sistema para o gerenciamento de estoque da cafeteria **CaFezes**.

Projeto de implementação da disciplina **CSI602 – Banco de Dados I**.

Universidade Federal de Ouro Preto (UFOP) – Instituto de Ciências Exatas e Aplicadas  
Departamento de Computação e Sistemas

## Participantes

| Nome completo | Matrícula |
|---|---|
| Fernanda Bergami | 25.1.8108 |
| Gabriel Pawlowski | 25.1.8123 |
| Wendel Salgado | 25.1.8131 |

## Tecnologias

- **Banco de dados:** PostgreSQL
- **Backend:** Python com Flask e consultas SQL escritas manualmente, sem ORM.
- **Interface:** HTML, CSS e JavaScript.

## Estrutura do repositório

```text
CafezesBI/
├── conceitual/
├── implementacao/
│   ├── app/
│   │   ├── static/
│   │   │   ├── app.js
│   │   │   ├── index.html
│   │   │   └── style.css
│   │   ├── .env.example
│   │   ├── .gitignore
│   │   ├── app.py
│   │   ├── db.py
│   │   └── requirements.txt
│   ├── README.md
│   ├── etapa-4-criar_e_povoar.sql
│   ├── etapa-4-criar_tabelas.sql
│   └── etapa-4-povoar.sql
└── README.md
```

| Pasta | Conteúdo |
|---|---|
| [`conceitual`](./conceitual) | Etapas 1, 2 e 3: definição do problema, requisitos e modelagem do banco de dados. |
| [`implementacao`](./implementacao) | Etapas 4 e 5: criação e povoamento do banco de dados e desenvolvimento da aplicação web. |
| [`implementacao/app`](./implementacao/app) | Código-fonte da aplicação, incluindo backend, interface e arquivos de configuração. |

## Aplicação

A aplicação permite gerenciar produtos, estoque, vendas, pedidos, clientes, funcionários e fornecedores, além de consultar dados do banco pela interface.

**Acesso:** [CafezesBI – Aplicação online](https://cafezesbi.onrender.com)

Para instruções de instalação, configuração do banco e execução local, consulte o [README da implementação](./implementacao/README.md).
