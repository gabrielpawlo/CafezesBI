"""CafezesBI - backend (Flask + PostgreSQL, SQL puro, sem ORM)."""
import re
import os
from decimal import Decimal
from datetime import date

import psycopg2
from psycopg2 import errors
from flask import Flask, jsonify, request, send_from_directory
from flask.json.provider import DefaultJSONProvider

from db import cursor


class Provider(DefaultJSONProvider):
    def default(self, o):
        if isinstance(o, Decimal):
            return float(o)
        if isinstance(o, date):
            return o.isoformat()
        return super().default(o)


app = Flask(__name__, static_folder="static", static_url_path="/static")
app.json = Provider(app)


class Erro(Exception):
    def __init__(self, msg, status=400):
        self.msg, self.status = msg, status


@app.errorhandler(Erro)
def _erro(e):
    return jsonify(erro=e.msg), e.status


@app.errorhandler(errors.UniqueViolation)
def _unique(e):
    return jsonify(erro="Registro duplicado: já existe um cadastro com esses dados."), 409


@app.errorhandler(errors.ForeignKeyViolation)
def _fk(e):
    return jsonify(erro="Referência inválida ou registro em uso por outra tabela."), 409


@app.errorhandler(errors.CheckViolation)
def _check(e):
    return jsonify(erro="Valor inválido (viola uma restrição do banco)."), 400


@app.errorhandler(psycopg2.OperationalError)
def _conn(e):
    usando = "DATABASE_URL" if os.getenv("DATABASE_URL") else "DB_* (localhost)"
    app.logger.error("Falha de conexão (usando %s): %s", usando, e)
    return jsonify(erro="Não foi possível conectar ao banco de dados."), 503


def _json():
    d = request.get_json(silent=True)
    if not isinstance(d, dict):
        raise Erro("Corpo da requisição inválido.")
    return d


def _txt(d, campo, maximo):
    v = str(d.get(campo, "")).strip()
    if not v:
        raise Erro(f"Campo obrigatório: {campo}.")
    if len(v) > maximo:
        raise Erro(f"Campo {campo} muito longo (máx. {maximo}).")
    return v


def _cpf(d):
    v = re.sub(r"\D", "", str(d.get("cpf", "")))
    if len(v) != 11:
        raise Erro("CPF deve ter 11 dígitos.")
    return v


def _int(v, campo, minimo=0):
    try:
        n = int(v)
    except (TypeError, ValueError):
        raise Erro(f"{campo} deve ser um número inteiro.")
    if n < minimo:
        raise Erro(f"{campo} deve ser >= {minimo}.")
    return n


def _preco(v, campo="valor"):
    try:
        n = Decimal(str(v).replace(",", "."))
    except Exception:
        raise Erro(f"{campo} inválido.")
    if n <= 0:
        raise Erro(f"{campo} deve ser maior que zero.")
    return n


# ------------------------------------------------------------------ páginas
@app.get("/")
def index():
    return send_from_directory(app.static_folder, "index.html")


# ------------------------------------------------------------------ painel
def _alertas(cur):
    """Produtos abaixo do mínimo + sugestão de reposição.

    média mensal = vendido nos últimos 90 dias / 3
    sugestão     = maior valor entre (2 x mínimo - estoque) e a média mensal
    a_caminho    = quantidade já pedida em pedidos ainda não recebidos
    falta        = o que ainda precisa ser pedido (sugestão - a caminho)
    """
    cur.execute("""
        SELECT p.codigo, p.nome, p.qntd_estoque, p.estoque_min,
               COALESCE(v.vendido, 0)::int AS vendido_90d,
               GREATEST(p.estoque_min * 2 - p.qntd_estoque,
                        CEIL(COALESCE(v.vendido, 0) / 3.0))::int AS sugestao,
               COALESCE(c.qtd, 0)::int AS a_caminho
        FROM PRODUTO p
        LEFT JOIN (
            SELECT vc.codigo_produto, SUM(vc.qntd) AS vendido
            FROM VENDA_CONTEM_PRODUTO vc
            JOIN VENDA ve ON ve.codigo_venda = vc.codigo_venda
            WHERE ve.data >= CURRENT_DATE - 90
            GROUP BY vc.codigo_produto
        ) v ON v.codigo_produto = p.codigo
        LEFT JOIN (
            SELECT i.codigo_produto, SUM(i.qntd_produto) AS qtd
            FROM PEDIDO_INCLUI_PRODUTO i
            JOIN PEDIDO pe ON pe.numero = i.numero_pedido
            WHERE pe.status <> 'recebido'
            GROUP BY i.codigo_produto
        ) c ON c.codigo_produto = p.codigo
        WHERE p.qntd_estoque < p.estoque_min
        ORDER BY p.qntd_estoque - p.estoque_min, p.nome
    """)
    linhas = cur.fetchall()
    for a in linhas:
        a["falta"] = max(a["sugestao"] - a["a_caminho"], 0)
    return linhas


def _validade(cur):
    cur.execute("""
        SELECT codigo, nome, validade, validade - CURRENT_DATE AS dias
        FROM PRODUTO
        WHERE validade IS NOT NULL AND validade <= CURRENT_DATE + 60
        ORDER BY validade
    """)
    return cur.fetchall()


@app.get("/api/alertas")
def alertas_listar():
    with cursor() as cur:
        alertas = _alertas(cur)
        validade = _validade(cur)
        cur.execute("SELECT id, nome, prazo_entrega FROM FORNECEDOR ORDER BY prazo_entrega, nome")
        fornecedores = cur.fetchall()
    return jsonify(abaixo_minimo=alertas, validade=validade, fornecedores=fornecedores)


@app.get("/api/painel")
def painel():
    with cursor() as cur:
        alertas = _alertas(cur)

        validade = _validade(cur)

        cur.execute("""
            SELECT
              (SELECT COUNT(*) FROM PRODUTO) AS produtos,
              (SELECT COUNT(*) FROM CLIENTE) AS clientes,
              (SELECT COUNT(*) FROM PEDIDO WHERE status <> 'recebido') AS pedidos_abertos,
              (SELECT COALESCE(SUM(qntd * preco_praticado), 0)
                 FROM VENDA_CONTEM_PRODUTO vc JOIN VENDA v USING (codigo_venda)
                 WHERE v.data >= CURRENT_DATE - 30) AS faturamento_30d
        """)
        resumo = cur.fetchone()

        cur.execute("""
            SELECT p.nome, SUM(vc.qntd) AS qntd
            FROM VENDA_CONTEM_PRODUTO vc JOIN PRODUTO p ON p.codigo = vc.codigo_produto
            GROUP BY p.nome ORDER BY qntd DESC, p.nome LIMIT 5
        """)
        top = cur.fetchall()
        # Nível de estoque de cada produto (para o gráfico), do mais crítico ao mais folgado
        cur.execute("""
            SELECT nome, qntd_estoque, estoque_min
            FROM PRODUTO
            ORDER BY CASE WHEN estoque_min = 0 THEN 9999
                          ELSE qntd_estoque::numeric / estoque_min END, nome
        """)
        niveis = cur.fetchall()
    return jsonify(alertas=alertas, validade=validade, resumo=resumo, top=top, niveis=niveis)


# ------------------------------------------------------------------ produtos
@app.get("/api/produtos")
def produtos_listar():
    with cursor() as cur:
        cur.execute("""SELECT codigo, nome, valor, qntd_estoque, estoque_min, validade
                       FROM PRODUTO ORDER BY nome""")
        return jsonify(cur.fetchall())


@app.post("/api/produtos")
def produtos_criar():
    d = _json()
    nome = _txt(d, "nome", 100)
    valor = _preco(d.get("valor"))
    qtd = _int(d.get("qntd_estoque", 0), "Estoque")
    minimo = _int(d.get("estoque_min", 0), "Estoque mínimo")
    validade = d.get("validade") or None
    with cursor() as cur:
        cur.execute("""INSERT INTO PRODUTO (nome, valor, qntd_estoque, estoque_min, validade)
                       VALUES (%s, %s, %s, %s, %s) RETURNING codigo""",
                    (nome, valor, qtd, minimo, validade))
        return jsonify(codigo=cur.fetchone()["codigo"]), 201


@app.put("/api/produtos/<int:codigo>")
def produtos_editar(codigo):
    """Edita preço (obrigatório) e opcionalmente estoque mínimo e validade."""
    d = _json()
    valor = _preco(d.get("valor"))
    minimo = _int(d.get("estoque_min", 0), "Estoque mínimo")
    validade = d.get("validade") or None
    with cursor() as cur:
        cur.execute("""UPDATE PRODUTO SET valor = %s, estoque_min = %s, validade = %s
                       WHERE codigo = %s""", (valor, minimo, validade, codigo))
        if cur.rowcount == 0:
            raise Erro("Produto não encontrado.", 404)
    return jsonify(ok=True)


# ------------------------------------------------------------------ clientes
@app.get("/api/clientes")
def clientes_listar():
    with cursor() as cur:
        cur.execute("SELECT cpf, pnome, unome, premium FROM CLIENTE ORDER BY pnome, unome")
        return jsonify(cur.fetchall())


@app.post("/api/clientes")
def clientes_criar():
    d = _json()
    with cursor() as cur:
        cur.execute("INSERT INTO CLIENTE (cpf, pnome, unome, premium) VALUES (%s, %s, %s, %s)",
                    (_cpf(d), _txt(d, "pnome", 50), _txt(d, "unome", 50), bool(d.get("premium"))))
    return jsonify(ok=True), 201


# -------------------------------------------------------------- funcionários
@app.get("/api/funcionarios")
def funcionarios_listar():
    with cursor() as cur:
        cur.execute("SELECT id, pnome, unome, cpf, funcao FROM FUNCIONARIO ORDER BY pnome, unome")
        return jsonify(cur.fetchall())


@app.post("/api/funcionarios")
def funcionarios_criar():
    d = _json()
    funcao = str(d.get("funcao", ""))
    if funcao not in ("estoquista", "vendedor"):
        raise Erro("Função deve ser 'estoquista' ou 'vendedor'.")
    with cursor() as cur:
        cur.execute("""INSERT INTO FUNCIONARIO (pnome, unome, cpf, funcao)
                       VALUES (%s, %s, %s, %s) RETURNING id""",
                    (_txt(d, "pnome", 50), _txt(d, "unome", 50), _cpf(d), funcao))
        return jsonify(id=cur.fetchone()["id"]), 201


# --------------------------------------------------------------- fornecedores
@app.get("/api/fornecedores")
def fornecedores_listar():
    with cursor() as cur:
        cur.execute("SELECT id, nome, prazo_entrega FROM FORNECEDOR ORDER BY nome")
        return jsonify(cur.fetchall())


@app.post("/api/fornecedores")
def fornecedores_criar():
    d = _json()
    with cursor() as cur:
        cur.execute("INSERT INTO FORNECEDOR (nome, prazo_entrega) VALUES (%s, %s) RETURNING id",
                    (_txt(d, "nome", 100), _int(d.get("prazo_entrega"), "Prazo de entrega")))
        return jsonify(id=cur.fetchone()["id"]), 201


def _excluir(sql, params, rotulo, vinculos):
    """DELETE com mensagem amigável quando o registro é referenciado (FK RESTRICT)."""
    try:
        with cursor() as cur:
            cur.execute(sql, params)
            if cur.rowcount == 0:
                raise Erro(f"{rotulo} não encontrado.", 404)
    except errors.ForeignKeyViolation:
        raise Erro(f"Não é possível excluir: o {rotulo.lower()} está sendo usado em {vinculos}.", 409)
    return jsonify(ok=True)


@app.delete("/api/produtos/<int:codigo>")
def produtos_excluir(codigo):
    return _excluir("DELETE FROM PRODUTO WHERE codigo = %s", (codigo,), "Produto", "vendas ou pedidos")


@app.delete("/api/clientes/<cpf>")
def clientes_excluir(cpf):
    return _excluir("DELETE FROM CLIENTE WHERE cpf = %s", (re.sub(r"\D", "", cpf),), "Cliente", "vendas")


@app.delete("/api/funcionarios/<int:id>")
def funcionarios_excluir(id):
    return _excluir("DELETE FROM FUNCIONARIO WHERE id = %s", (id,), "Funcionário", "vendas")


@app.delete("/api/fornecedores/<int:id>")
def fornecedores_excluir(id):
    return _excluir("DELETE FROM FORNECEDOR WHERE id = %s", (id,), "Fornecedor", "pedidos")


# -------------------------------------------------------------------- vendas
@app.get("/api/vendas")
def vendas_listar():
    with cursor() as cur:
        cur.execute("""
            SELECT v.codigo_venda, v.data,
                   c.pnome || ' ' || c.unome AS cliente,
                   f.pnome || ' ' || f.unome AS vendedor,
                   SUM(i.qntd * i.preco_praticado) AS total
            FROM VENDA v
            JOIN CLIENTE c ON c.cpf = v.cpf_cliente
            JOIN FUNCIONARIO f ON f.id = v.id_funcionario
            JOIN VENDA_CONTEM_PRODUTO i ON i.codigo_venda = v.codigo_venda
            GROUP BY v.codigo_venda, v.data, c.pnome, c.unome, f.pnome, f.unome
            ORDER BY v.codigo_venda DESC
        """)
        vendas = cur.fetchall()
        cur.execute("""
            SELECT i.codigo_venda, p.nome, i.qntd, i.preco_praticado
            FROM VENDA_CONTEM_PRODUTO i JOIN PRODUTO p ON p.codigo = i.codigo_produto
            ORDER BY i.codigo_venda, p.nome
        """)
        itens = {}
        for r in cur.fetchall():
            itens.setdefault(r["codigo_venda"], []).append(r)
        for v in vendas:
            v["itens"] = itens.get(v["codigo_venda"], [])
        return jsonify(vendas)


@app.post("/api/vendas")
def vendas_criar():
    """Registra venda + itens e baixa o estoque, tudo na MESMA transação.

    A baixa é um UPDATE condicional (qntd_estoque >= qntd). Se não houver
    estoque suficiente, nenhuma linha é afetada, levantamos erro e o rollback
    desfaz a venda inteira. Isso evita venda sem estoque mesmo com acessos
    simultâneos.
    """
    d = _json()
    cpf = _cpf({"cpf": d.get("cpf_cliente")})
    id_func = _int(d.get("id_funcionario"), "Funcionário", 1)
    itens = d.get("itens")
    if not isinstance(itens, list) or not itens:
        raise Erro("A venda precisa ter ao menos um item.")

    agregados = {}  # junta linhas repetidas do mesmo produto
    for it in itens:
        cod = _int(it.get("codigo_produto"), "Produto", 1)
        agregados[cod] = agregados.get(cod, 0) + _int(it.get("qntd"), "Quantidade", 1)

    with cursor() as cur:
        cur.execute("SELECT 1 FROM CLIENTE WHERE cpf = %s", (cpf,))
        if not cur.fetchone():
            raise Erro("Cliente não cadastrado.", 404)
        cur.execute("SELECT funcao FROM FUNCIONARIO WHERE id = %s", (id_func,))
        func = cur.fetchone()
        if not func:
            raise Erro("Funcionário não encontrado.", 404)
        if func["funcao"] != "vendedor":
            raise Erro("Apenas funcionários com função 'vendedor' registram vendas.")

        cur.execute("""INSERT INTO VENDA (cpf_cliente, id_funcionario)
                       VALUES (%s, %s) RETURNING codigo_venda""", (cpf, id_func))
        cod_venda = cur.fetchone()["codigo_venda"]

        total = Decimal(0)
        for cod, qtd in sorted(agregados.items()):
            cur.execute("""UPDATE PRODUTO SET qntd_estoque = qntd_estoque - %s
                           WHERE codigo = %s AND qntd_estoque >= %s
                           RETURNING nome, valor""", (qtd, cod, qtd))
            p = cur.fetchone()
            if not p:
                cur.execute("SELECT nome, qntd_estoque FROM PRODUTO WHERE codigo = %s", (cod,))
                x = cur.fetchone()
                if not x:
                    raise Erro(f"Produto {cod} não encontrado.", 404)
                raise Erro(f"Estoque insuficiente de '{x['nome']}': "
                           f"disponível {x['qntd_estoque']}, pedido {qtd}.", 409)
            cur.execute("""INSERT INTO VENDA_CONTEM_PRODUTO
                           (codigo_venda, codigo_produto, qntd, preco_praticado)
                           VALUES (%s, %s, %s, %s)""", (cod_venda, cod, qtd, p["valor"]))
            total += p["valor"] * qtd
    return jsonify(codigo_venda=cod_venda, total=total), 201


# ------------------------------------------------------------------- pedidos
@app.get("/api/pedidos")
def pedidos_listar():
    with cursor() as cur:
        cur.execute("SELECT numero, data_pedido, status FROM PEDIDO ORDER BY numero DESC")
        pedidos = cur.fetchall()
        cur.execute("""SELECT i.numero_pedido, p.nome, i.qntd_produto
                       FROM PEDIDO_INCLUI_PRODUTO i JOIN PRODUTO p ON p.codigo = i.codigo_produto
                       ORDER BY p.nome""")
        itens = {}
        for r in cur.fetchall():
            itens.setdefault(r["numero_pedido"], []).append(r)
        cur.execute("""SELECT s.numero_pedido, f.nome, f.prazo_entrega
                       FROM PEDIDO_SOLICITA_FORNECEDOR s JOIN FORNECEDOR f ON f.id = s.id_fornecedor
                       ORDER BY f.nome""")
        forn = {}
        for r in cur.fetchall():
            forn.setdefault(r["numero_pedido"], []).append(r)
        for p in pedidos:
            p["itens"] = itens.get(p["numero"], [])
            p["fornecedores"] = forn.get(p["numero"], [])
        return jsonify(pedidos)


@app.post("/api/pedidos")
def pedidos_criar():
    d = _json()
    itens, forn = d.get("itens"), d.get("fornecedores")
    if not isinstance(itens, list) or not itens:
        raise Erro("O pedido precisa ter ao menos um produto.")
    if not isinstance(forn, list) or not forn:
        raise Erro("O pedido precisa ter ao menos um fornecedor.")

    agregados = {}
    for it in itens:
        cod = _int(it.get("codigo_produto"), "Produto", 1)
        agregados[cod] = agregados.get(cod, 0) + _int(it.get("qntd_produto"), "Quantidade", 1)
    ids_forn = sorted({_int(f, "Fornecedor", 1) for f in forn})

    with cursor() as cur:
        cur.execute("INSERT INTO PEDIDO DEFAULT VALUES RETURNING numero")
        num = cur.fetchone()["numero"]
        for cod, qtd in agregados.items():
            cur.execute("""INSERT INTO PEDIDO_INCLUI_PRODUTO (numero_pedido, codigo_produto, qntd_produto)
                           VALUES (%s, %s, %s)""", (num, cod, qtd))
        for fid in ids_forn:
            cur.execute("""INSERT INTO PEDIDO_SOLICITA_FORNECEDOR (numero_pedido, id_fornecedor)
                           VALUES (%s, %s)""", (num, fid))
    return jsonify(numero=num), 201


@app.patch("/api/pedidos/<int:numero>/status")
def pedidos_status(numero):
    """pendente -> enviado -> recebido. Ao receber, soma as quantidades ao estoque."""
    novo = str(_json().get("status", ""))
    ordem = ["pendente", "enviado", "recebido"]
    if novo not in ordem:
        raise Erro("Status inválido.")
    with cursor() as cur:
        cur.execute("SELECT status FROM PEDIDO WHERE numero = %s FOR UPDATE", (numero,))
        p = cur.fetchone()
        if not p:
            raise Erro("Pedido não encontrado.", 404)
        if ordem.index(novo) != ordem.index(p["status"]) + 1:
            raise Erro(f"Não é possível mudar de '{p['status']}' para '{novo}'.", 409)
        cur.execute("UPDATE PEDIDO SET status = %s WHERE numero = %s", (novo, numero))
        if novo == "recebido":
            cur.execute("""UPDATE PRODUTO p SET qntd_estoque = p.qntd_estoque + i.qntd_produto
                           FROM PEDIDO_INCLUI_PRODUTO i
                           WHERE i.numero_pedido = %s AND i.codigo_produto = p.codigo""", (numero,))
    return jsonify(ok=True)


# ----------------------------------------------------------- consulta SQL livre
_PROIBIDAS = re.compile(
    r"\b(insert|update|delete|drop|alter|create|truncate|grant|revoke|copy|call|do|"
    r"vacuum|set|reset|lock|pg_sleep|pg_read_file|lo_import|lo_export)\b", re.I)


@app.post("/api/sql")
def consulta_sql():
    """Tela de consulta SQL (requisito do projeto). Somente leitura.

    Camadas de proteção: (1) só aceita um comando começando com SELECT/WITH;
    (2) bloqueia palavras de escrita; (3) roda em transação READ ONLY com
    statement_timeout - o próprio PostgreSQL recusa qualquer escrita.
    """
    q = str(_json().get("sql", "")).strip().rstrip(";").strip()
    if not q:
        raise Erro("Digite uma consulta.")
    if ";" in q:
        raise Erro("Envie apenas um comando por vez.")
    if not re.match(r"^(select|with)\b", q, re.I):
        raise Erro("Somente consultas SELECT são permitidas.")
    if _PROIBIDAS.search(q):
        raise Erro("Comando não permitido: a tela aceita apenas leitura.")
    try:
        with cursor(dict_rows=False) as cur:
            cur.execute("SET TRANSACTION READ ONLY")
            cur.execute("SET LOCAL statement_timeout = 5000")
            cur.execute(q)
            colunas = [c.name for c in cur.description]
            linhas = cur.fetchmany(500)
    except psycopg2.Error as e:
        raise Erro((e.pgerror or str(e)).strip().splitlines()[0])
    return jsonify(colunas=colunas, linhas=linhas, truncado=len(linhas) == 500)


if __name__ == "__main__":  # só para rodar local; em produção o gunicorn importa "app"
    app.run(debug=True, port=5000)
