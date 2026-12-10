# CafezesBI – Aplicação (Etapa 5)

Backend em **Python/Flask** + frontend em **HTML/CSS/JavaScript**, acessando o **PostgreSQL** com SQL escrito à mão
(`psycopg2` é usado só como driver de conexão, sem ORM).

## Como executar

1. **Criar o banco** (uma vez), no PostgreSQL local:
   ```
   createdb -U postgres cafezesbi
   psql -U postgres -d cafezesbi -f ../etapa-4-criar_e_povoar.sql
   ```
2. **Configurar a conexão:** copie `.env.example` para `.env` e coloque usuário/senha do seu PostgreSQL.
3. **Instalar dependências e rodar:**
   ```
   cd implementacao/app
   python -m venv venv
   venv\Scripts\activate          # Linux/Mac: source venv/bin/activate
   pip install -r requirements.txt
   python app.py
   ```
4. Abra **http://localhost:5000**.

## Como front, back e banco se conectam

```
Navegador (static/app.js) --fetch JSON--> Flask (app.py) --SQL via psycopg2 (db.py)--> PostgreSQL
```

- `db.py`: abre a conexão com as variáveis do `.env` e fornece `cursor()`, que faz commit/rollback automático.
- `app.py`: cada rota `/api/...` recebe JSON, valida, executa SQL parametrizado (`%s`, nunca concatenando texto) e devolve JSON.
- `static/app.js`: chama as rotas com `fetch()` e desenha as telas. O frontend nunca fala com o banco diretamente.

## Regras de negócio e onde estão

| Regra | Onde |
|---|---|
| Venda só com estoque suficiente | `POST /api/vendas`: `UPDATE ... WHERE qntd_estoque >= qtd`; se falhar, rollback da venda inteira |
| Estoque baixa a cada venda | mesma transação da venda |
| Receber pedido soma estoque | `PATCH /api/pedidos/<n>/status` (pendente → enviado → recebido) |
| Venda/pedido com ao menos 1 item (e 1 fornecedor) | validação na rota + inserção na mesma transação |
| Sem duplicados (CPF, nome de produto/fornecedor) | `UNIQUE` do banco → erro 409 amigável |
| Alerta de estoque mínimo + sugestão | `GET /api/painel` |
| Editar preço | `PUT /api/produtos/<codigo>` |
| Excluir produto, cliente, funcionário ou fornecedor | `DELETE /api/<tabela>/<id>`: se houver vendas/pedidos vinculados, a FK `RESTRICT` do banco bloqueia e a tela mostra o motivo |
| Aba Alertas (abaixo do mínimo, "já pedido", "falta pedir", fornecedores e validade) | `GET /api/alertas` |
| Consulta SQL | `POST /api/sql`: só SELECT, transação `READ ONLY`, timeout 5 s |

**Sugestão de reposição** = maior valor entre `2 × estoque_min − estoque` e a média mensal vendida (últimos 90 dias ÷ 3).
