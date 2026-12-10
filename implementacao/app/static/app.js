/* CafezesBI - frontend (JavaScript puro).*/
const $ = (s) => document.querySelector(s);
const brl = (n) => Number(n).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const data = (s) => (s ? String(s).slice(0, 10).split("-").reverse().join("/") : "—");
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const cpfFmt = (c) => c.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, "$1.$2.$3-$4");

async function api(url, method = "GET", body) {
  const r = await fetch(url, {
    method,
    headers: body ? { "Content-Type": "application/json" } : {},
    body: body ? JSON.stringify(body) : undefined,
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) {
    const err = new Error(j.erro || "Erro inesperado.");
    err.dados = j; // o servidor pode pedir confirmação (ex.: consulta SQL que altera dados)
    throw err;
  }
  return j;
}

function toast(msg) {
  const t = $("#toast");
  t.textContent = msg;
  t.classList.add("on");
  setTimeout(() => t.classList.remove("on"), 2600);
}

function tabela(cols, rows, vazio = "Nada cadastrado ainda.") {
  if (!rows.length) return `<p class="empty">${vazio}</p>`;
  const th = cols.map((c) => `<th class="${c.n ? "n" : ""}">${c.h}</th>`).join("");
  const tr = rows.map((r, i) => `<tr>${cols.map((c) => `<td class="${c.n ? "n" : ""}">${c.f(r, i)}</td>`).join("")}</tr>`).join("");
  return `<div class="tw"><table><thead><tr>${th}</tr></thead><tbody>${tr}</tbody></table></div>`;
}

/* ---------- diálogo genérico ---------- */
function abrirForm(titulo, corpo, aoEnviar, rotulo = "Salvar") {
  const f = $("#dlgForm");
  f.innerHTML = `<h2>${titulo}</h2>${corpo}<div class="err" id="dlgErr"></div>
    <div class="foot"><button type="button" class="btn sec" id="dlgCancel">Cancelar</button>
    <button class="btn" id="dlgOk">${rotulo}</button></div>`;
  $("#dlgCancel").onclick = () => $("#dlg").close();
  f.onsubmit = async (e) => {
    e.preventDefault();
    $("#dlgErr").textContent = "";
    try {
      await aoEnviar(new FormData(f));
      $("#dlg").close();
    } catch (err) {
      $("#dlgErr").textContent = err.message;
    }
  };
  $("#dlg").showModal();
}
const campo = (rot, nome, extra = "") => `<label>${rot}<input name="${nome}" ${extra}></label>`;

/* ---------- telas ---------- */
const telas = {
  painel: { titulo: "Painel", render: painel },
  reposicao: { titulo: "Alertas e reposição", nav: "Alertas", render: reposicao },
  vendas: { titulo: "Vendas", render: vendas },
  produtos: { titulo: "Produtos", render: produtos },
  pedidos: { titulo: "Pedidos de reposição", render: pedidos },
  clientes: { titulo: "Clientes", render: clientes },
  funcionarios: { titulo: "Funcionários", render: funcionarios },
  fornecedores: { titulo: "Fornecedores", render: fornecedores },
  sql: { titulo: "Consulta SQL", render: consultaSql },
};
let atual = "painel";
let nAlertas = 0;

function desenharNav() {
  $("#nav").innerHTML = Object.entries(telas)
    .map(([k, t]) => {
      const rotulo = t.nav || t.titulo.replace(" de reposição", "");
      const badge = k === "reposicao" && nAlertas ? ` <span class="tag red">${nAlertas}</span>` : "";
      return `<button data-k="${k}" ${k === atual ? 'aria-current="page"' : ""}>${rotulo}${badge}</button>`;
    })
    .join("");
}

function ir(nome) {
  atual = nome;
  desenharNav();
  // atualiza o contador de alertas no menu a cada navegação
  api("/api/alertas").then((a) => { nAlertas = a.abaixo_minimo.length; desenharNav(); }).catch(() => {});
  $("#titulo").textContent = telas[nome].titulo;
  $("#acoes").innerHTML = "";
  $("#view").onclick = null;
  $("#view").innerHTML = '<p class="empty">Carregando…</p>';
  telas[nome].render().catch((e) => ($("#view").innerHTML = `<p class="err">${esc(e.message)}</p>`));
}
$("#nav").onclick = (e) => e.target.dataset.k && ir(e.target.dataset.k);
const recarregar = () => ir(atual);
const botaoNovo = (txt, fn) => {
  $("#acoes").innerHTML = `<button class="btn" id="novo">${txt}</button>`;
  $("#novo").onclick = fn;
};

/* ---------- gráfico de nível de estoque (SVG puro) ----------
   Cada barra = estoque atual ÷ estoque mínimo. A linha tracejada marca 100% (o mínimo):
   barra que não chega nela = produto abaixo do mínimo. */
function graficoEstoque(prods) {
  const LIM = 3, linha = 24, ini = 8, esqL = 170, dirL = 70, W = 640;
  const area = W - esqL - dirL, H = ini + prods.length * linha + 26;
  const cor = (r) => (r < 1 ? "var(--cherry)" : r < 1.5 ? "var(--warn)" : "var(--ok)");
  const nome = (n) => esc(n.length > 24 ? n.slice(0, 23) + "…" : n);
  const rows = prods
    .map((p, i) => {
      const r = p.estoque_min ? p.qntd_estoque / p.estoque_min : LIM;
      const y = ini + i * linha;
      const w = Math.max(Math.min(r, LIM) / LIM * area, p.qntd_estoque ? 3 : 0);
      return `<g><title>${esc(p.nome)}: ${p.qntd_estoque} em estoque (mínimo ${p.estoque_min})</title>
        <text x="${esqL - 10}" y="${y + 14}" text-anchor="end" font-size="12" fill="var(--ink)">${nome(p.nome)}</text>
        <rect x="${esqL}" y="${y + 3}" width="${area}" height="14" rx="3" fill="var(--line)" opacity=".35"/>
        <rect x="${esqL}" y="${y + 3}" width="${w}" height="14" rx="3" fill="${cor(r)}"/>
        <text x="${esqL + area + 8}" y="${y + 14}" font-size="12" fill="var(--mute)">${p.qntd_estoque} / ${p.estoque_min}</text></g>`;
    })
    .join("");
  const x100 = esqL + area / LIM;
  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Estoque de cada produto em relação ao mínimo" style="width:100%;height:auto">
    ${rows}
    <line x1="${x100}" x2="${x100}" y1="${ini}" y2="${H - 24}" stroke="var(--ink)" stroke-dasharray="4 3"/>
    <text x="${x100}" y="${H - 8}" text-anchor="middle" font-size="11" fill="var(--mute)">estoque mínimo</text>
    <text x="${esqL + area + 8}" y="${H - 8}" font-size="11" fill="var(--mute)">qtd / mín.</text></svg>
    <p class="empty" style="margin:6px 0 0"><span class="tag red">abaixo do mínimo</span> <span class="tag warn">até 1,5× o mínimo</span> <span class="tag ok">folgado</span></p>`;
}

/* ---------- painel ---------- */
async function painel() {
  const p = await api("/api/painel");
  const r = p.resumo;
  const alertas = tabela(
    [
      { h: "Produto", f: (a) => `<b>${esc(a.nome)}</b>` },
      { h: "Estoque", n: 1, f: (a) => `<span class="tag red">${a.qntd_estoque} / mín. ${a.estoque_min}</span>` },
      { h: "Vendido (90 d)", n: 1, f: (a) => a.vendido_90d },
      { h: "Sugestão", n: 1, f: (a) => `<b>${a.sugestao}</b>` },
      { h: "", f: (a) => `<button class="btn sm" data-rep="${a.codigo}:${a.sugestao}">Pedir</button>` },
    ],
    p.alertas,
    "Nenhum produto abaixo do estoque mínimo."
  );
  const val = tabela(
    [
      { h: "Produto", f: (v) => esc(v.nome) },
      { h: "Validade", f: (v) => data(v.validade) },
      { h: "", f: (v) => (v.dias < 0 ? '<span class="tag red">vencido</span>' : `<span class="tag warn">${v.dias} dias</span>`) },
    ],
    p.validade,
    "Nada vence nos próximos 60 dias."
  );
  const top = tabela([{ h: "Produto", f: (t) => esc(t.nome) }, { h: "Unidades", n: 1, f: (t) => t.qntd }], p.top, "Sem vendas.");
  $("#view").innerHTML = `
    <div class="kpis">
      <div class="kpi"><span>Produtos</span><b>${r.produtos}</b></div>
      <div class="kpi"><span>Clientes</span><b>${r.clientes}</b></div>
      <div class="kpi"><span>Pedidos em aberto</span><b>${r.pedidos_abertos}</b></div>
      <div class="kpi"><span>Faturamento (30 dias)</span><b>${brl(r.faturamento_30d)}</b></div>
    </div>
    <div class="grid2">
      <div><div class="card"><h2>Estoque abaixo do mínimo</h2>${alertas}
        <details><summary>Como a sugestão é calculada</summary><p>Maior valor entre (2 × estoque mínimo − estoque atual) e a média mensal de vendas dos últimos 90 dias.</p></details></div>
      <div class="card"><h2>Nível de estoque por produto</h2>${graficoEstoque(p.niveis)}</div></div>
      <div><div class="card"><h2>Validade (60 dias)</h2>${val}</div>
      <div class="card"><h2>Mais vendidos</h2>${top}</div></div>
    </div>`;
}

/* ---------- produtos ---------- */
async function produtos() {
  const ps = await api("/api/produtos");
  botaoNovo("Novo produto", () =>
    abrirForm(
      "Novo produto",
      campo("Nome", "nome", "required maxlength=100") +
        campo("Valor (R$)", "valor", 'required inputmode="decimal"') +
        `<div class="row">${campo("Estoque inicial", "qntd_estoque", 'type=number min=0 value=0')}${campo("Estoque mínimo", "estoque_min", "type=number min=0 value=0")}</div>` +
        campo("Validade (opcional)", "validade", "type=date"),
      async (f) => {
        await api("/api/produtos", "POST", Object.fromEntries(f));
        toast("Produto cadastrado.");
        recarregar();
      }
    )
  );
  $("#view").innerHTML = `<div class="card">${tabela(
    [
      { h: "Cód.", f: (p) => p.codigo },
      { h: "Produto", f: (p) => `<b>${esc(p.nome)}</b>` },
      { h: "Preço", n: 1, f: (p) => brl(p.valor) },
      { h: "Estoque", n: 1, f: (p) => (p.qntd_estoque < p.estoque_min ? `<span class="tag red">${p.qntd_estoque}</span>` : p.qntd_estoque) },
      { h: "Mínimo", n: 1, f: (p) => p.estoque_min },
      { h: "Validade", f: (p) => data(p.validade) },
      { h: "", f: (p) => `<button class="btn sec sm" data-ed="${p.codigo}">Editar preço</button> <button class="btn sec sm" data-del="/api/produtos/${p.codigo}" data-nome="${esc(p.nome)}">Excluir</button>` },
    ],
    ps
  )}</div>`;
  $("#view").onclick = (e) => {
    const b = e.target.closest("[data-ed]");
    if (!b) return;
    const p = ps.find((x) => x.codigo == b.dataset.ed);
    abrirForm(
      `Editar ${esc(p.nome)}`,
      campo("Valor (R$)", "valor", `required inputmode="decimal" value="${p.valor}"`) +
        campo("Estoque mínimo", "estoque_min", `type=number min=0 value="${p.estoque_min}"`) +
        campo("Validade", "validade", `type=date value="${(p.validade || "").slice(0, 10)}"`),
      async (f) => {
        await api(`/api/produtos/${p.codigo}`, "PUT", Object.fromEntries(f));
        toast("Produto atualizado.");
        recarregar();
      }
    );
  };
}

/* ---------- linhas dinâmicas de itens (vendas e pedidos) ---------- */
function linhaItem(prods, nomeQtd, sel = {}) {
  const opts = prods.map((p) => `<option value="${p.codigo}" ${p.codigo == sel.codigo_produto ? "selected" : ""}>${esc(p.nome)} (estoque ${p.qntd_estoque})</option>`).join("");
  return `<div class="row item"><label>Produto<select name="prod" required>${opts}</select></label>
    <label class="fix" style="width:90px">Qtd.<input name="${nomeQtd}" type="number" min="1" value="${sel[nomeQtd] || 1}" required></label>
    <button type="button" class="btn sec sm fix rm" title="Remover">✕</button></div>`;
}
function ligarItens(prods, nomeQtd) {
  const box = $("#itens");
  $("#addItem").onclick = () => box.insertAdjacentHTML("beforeend", linhaItem(prods, nomeQtd));
  box.onclick = (e) => {
    if (e.target.classList.contains("rm") && box.children.length > 1) e.target.closest(".item").remove();
  };
}
const lerItens = (f, nomeQtd) => f.getAll("prod").map((p, i) => ({ codigo_produto: +p, [nomeQtd]: +f.getAll(nomeQtd)[i] }));

/* ---------- vendas ---------- */
async function vendas() {
  const vs = await api("/api/vendas");
  botaoNovo("Nova venda", novaVenda);
  $("#view").innerHTML = `<div class="card">${tabela(
    [
      { h: "Venda", f: (v) => "#" + v.codigo_venda },
      { h: "Data", f: (v) => data(v.data) },
      { h: "Cliente", f: (v) => esc(v.cliente) },
      { h: "Vendedor", f: (v) => esc(v.vendedor) },
      { h: "Itens", f: (v) => v.itens.map((i) => `${i.qntd}× ${esc(i.nome)}`).join("<br>") },
      { h: "Total", n: 1, f: (v) => `<b>${brl(v.total)}</b>` },
    ],
    vs,
    "Nenhuma venda registrada."
  )}</div>`;
}

async function novaVenda() {
  const [cl, fu, pr] = await Promise.all([api("/api/clientes"), api("/api/funcionarios"), api("/api/produtos")]);
  const vendedores = fu.filter((f) => f.funcao === "vendedor");
  const disp = pr.filter((p) => p.qntd_estoque > 0);
  if (!disp.length) return toast("Nenhum produto com estoque.");
  abrirForm(
    "Nova venda",
    `<label>Cliente<select name="cpf_cliente" required>${cl.map((c) => `<option value="${c.cpf}">${esc(c.pnome + " " + c.unome)} – ${cpfFmt(c.cpf)}${c.premium ? " ★" : ""}</option>`).join("")}</select></label>
     <label>Vendedor (ID registrado na venda)<select name="id_funcionario" required>${vendedores.map((f) => `<option value="${f.id}">${f.id} – ${esc(f.pnome + " " + f.unome)}</option>`).join("")}</select></label>
     <div id="itens">${linhaItem(disp, "qntd")}</div>
     <button type="button" class="btn sec sm" id="addItem" style="margin-top:8px">+ item</button>`,
    async (f) => {
      const r = await api("/api/vendas", "POST", {
        cpf_cliente: f.get("cpf_cliente"),
        id_funcionario: +f.get("id_funcionario"),
        itens: lerItens(f, "qntd"),
      });
      toast(`Venda #${r.codigo_venda} registrada: ${brl(r.total)}`);
      recarregar();
    },
    "Registrar venda"
  );
  ligarItens(disp, "qntd");
}

/* ---------- pedidos ---------- */
async function pedidos() {
  const ps = await api("/api/pedidos");
  botaoNovo("Novo pedido", () => novoPedido());
  const proximo = { pendente: "enviado", enviado: "recebido" };
  const cor = { pendente: "warn", enviado: "warn", recebido: "ok" };
  $("#view").innerHTML = `<div class="card">${tabela(
    [
      { h: "Nº", f: (p) => "#" + p.numero },
      { h: "Data", f: (p) => data(p.data_pedido) },
      { h: "Produtos", f: (p) => p.itens.map((i) => `${i.qntd_produto}× ${esc(i.nome)}`).join("<br>") },
      { h: "Fornecedor(es)", f: (p) => p.fornecedores.map((f) => `${esc(f.nome)} <small>(${f.prazo_entrega} d)</small>`).join("<br>") },
      { h: "Status", f: (p) => `<span class="tag ${cor[p.status]}">${p.status}</span>` },
      { h: "", f: (p) => (proximo[p.status] ? `<button class="btn sec sm" data-st="${p.numero}:${proximo[p.status]}">Marcar ${proximo[p.status]}</button>` : "") },
    ],
    ps,
    "Nenhum pedido."
  )}</div>`;
  $("#view").onclick = async (e) => {
    const b = e.target.closest("[data-st]");
    if (!b) return;
    const [n, st] = b.dataset.st.split(":");
    try {
      await api(`/api/pedidos/${n}/status`, "PATCH", { status: st });
      toast(st === "recebido" ? "Recebido: estoque atualizado." : "Status atualizado.");
      recarregar();
    } catch (err) {
      toast(err.message);
    }
  };
}

async function novoPedido(inicial) {
  const ini = Array.isArray(inicial) ? inicial : inicial ? [inicial] : [];
  const [fo, pr] = await Promise.all([api("/api/fornecedores"), api("/api/produtos")]);
  abrirForm(
    "Novo pedido de reposição",
    `<div id="itens">${(ini.length ? ini : [{}]).map((x) => linhaItem(pr, "qntd_produto", x)).join("")}</div>
     <button type="button" class="btn sec sm" id="addItem" style="margin-top:8px">+ produto</button>
     <label>Fornecedor(es)</label>${fo.map((f) => `<label class="chk"><input type="checkbox" name="forn" value="${f.id}"> ${esc(f.nome)} <small>(${f.prazo_entrega} dias)</small></label>`).join("")}`,
    async (f) => {
      const r = await api("/api/pedidos", "POST", { itens: lerItens(f, "qntd_produto"), fornecedores: f.getAll("forn").map(Number) });
      toast(`Pedido #${r.numero} criado.`);
      ir("pedidos");
    },
    "Criar pedido"
  );
  ligarItens(pr, "qntd_produto");
}

/* ---------- clientes / funcionários / fornecedores ---------- */
async function clientes() {
  const cs = await api("/api/clientes");
  botaoNovo("Novo cliente", () =>
    abrirForm(
      "Novo cliente",
      campo("CPF", "cpf", 'required inputmode=numeric placeholder="000.000.000-00"') +
        `<div class="row">${campo("Nome", "pnome", "required maxlength=50")}${campo("Sobrenome", "unome", "required maxlength=50")}</div>
         <label class="chk"><input type="checkbox" name="premium"> Cliente premium</label>`,
      async (f) => {
        await api("/api/clientes", "POST", { cpf: f.get("cpf"), pnome: f.get("pnome"), unome: f.get("unome"), premium: f.has("premium") });
        toast("Cliente cadastrado.");
        recarregar();
      }
    )
  );
  $("#view").innerHTML = `<div class="card">${tabela(
    [
      { h: "CPF", f: (c) => cpfFmt(c.cpf) },
      { h: "Nome", f: (c) => esc(c.pnome + " " + c.unome) },
      { h: "", f: (c) => (c.premium ? '<span class="tag ok">premium</span>' : "") },
      { h: "", f: (c) => `<button class="btn sec sm" data-del="/api/clientes/${c.cpf}" data-nome="${esc(c.pnome + " " + c.unome)}">Excluir</button>` },
    ],
    cs
  )}</div>`;
}

async function funcionarios() {
  const fs = await api("/api/funcionarios");
  botaoNovo("Novo funcionário", () =>
    abrirForm(
      "Novo funcionário",
      `<div class="row">${campo("Nome", "pnome", "required maxlength=50")}${campo("Sobrenome", "unome", "required maxlength=50")}</div>` +
        campo("CPF", "cpf", "required inputmode=numeric") +
        `<label>Função<select name="funcao"><option value="vendedor">vendedor</option><option value="estoquista">estoquista</option></select></label>`,
      async (f) => {
        await api("/api/funcionarios", "POST", Object.fromEntries(f));
        toast("Funcionário cadastrado.");
        recarregar();
      }
    )
  );
  $("#view").innerHTML = `<div class="card">${tabela(
    [
      { h: "ID", f: (x) => x.id },
      { h: "Nome", f: (x) => esc(x.pnome + " " + x.unome) },
      { h: "CPF", f: (x) => cpfFmt(x.cpf) },
      { h: "Função", f: (x) => x.funcao },
      { h: "", f: (x) => `<button class="btn sec sm" data-del="/api/funcionarios/${x.id}" data-nome="${esc(x.pnome + " " + x.unome)}">Excluir</button>` },
    ],
    fs
  )}</div>`;
}

async function fornecedores() {
  const fs = await api("/api/fornecedores");
  botaoNovo("Novo fornecedor", () =>
    abrirForm(
      "Novo fornecedor",
      campo("Nome", "nome", "required maxlength=100") + campo("Prazo de entrega (dias)", "prazo_entrega", "type=number min=0 required"),
      async (f) => {
        await api("/api/fornecedores", "POST", Object.fromEntries(f));
        toast("Fornecedor cadastrado.");
        recarregar();
      }
    )
  );
  $("#view").innerHTML = `<div class="card">${tabela(
    [{ h: "ID", f: (x) => x.id }, { h: "Fornecedor", f: (x) => esc(x.nome) }, { h: "Prazo", n: 1, f: (x) => x.prazo_entrega + " dias" },
      { h: "", f: (x) => `<button class="btn sec sm" data-del="/api/fornecedores/${x.id}" data-nome="${esc(x.nome)}">Excluir</button>` }],
    fs
  )}</div>`;
}

/* ---------- consulta SQL ---------- */
async function consultaSql() {
  const exemplo = "SELECT nome, qntd_estoque, estoque_min\nFROM PRODUTO\nWHERE qntd_estoque < estoque_min;";
  $("#view").innerHTML = `<div class="card"><label for="q">Digite um comando SQL. SELECT executa direto; INSERT, UPDATE, DELETE e comandos que alteram a estrutura pedem confirmação.</label>
    <textarea id="q" spellcheck="false">${exemplo}</textarea>
    <div class="foot" style="justify-content:flex-start"><button class="btn" id="run">Executar</button></div>
    <div class="err" id="qerr"></div></div><div id="res"></div>`;

  const mostrar = (r) => {
    if (!r.colunas.length) {
      $("#res").innerHTML = `<div class="card"><p><b>${esc(r.mensagem)}</b>${r.afetadas >= 0 ? ` &middot; ${r.afetadas} linha(s) afetada(s)` : ""}</p></div>`;
      return;
    }
    $("#res").innerHTML = `<div class="card">${tabela(
      r.colunas.map((c, i) => ({ h: esc(c), f: (l) => esc(l[i]) })),
      r.linhas,
      "A consulta não retornou linhas."
    )}<p class="empty">${r.linhas.length} linha(s)${r.truncado ? " (limitado a 500)" : ""}</p></div>`;
  };

  const rodar = async () => {
    $("#qerr").textContent = "";
    const sql = $("#q").value;
    try {
      mostrar(await api("/api/sql", "POST", { sql }));
    } catch (e) {
      if (e.dados && e.dados.confirmar) {
        // comando que altera dados/estrutura: só executa se o usuário confirmar
        abrirForm(
          "Confirmar execução",
          `<p>${esc(e.dados.erro)} Deseja executar mesmo assim?</p>
           <pre style="white-space:pre-wrap;background:var(--bg);padding:10px;border-radius:6px;max-height:160px;overflow:auto">${esc(sql)}</pre>`,
          async () => {
            mostrar(await api("/api/sql", "POST", { sql, confirmado: true }));
          },
          "Executar mesmo assim"
        );
        return;
      }
      $("#qerr").textContent = e.message;
      $("#res").innerHTML = "";
    }
  };
  $("#run").onclick = rodar;
  $("#q").onkeydown = (e) => {
    if (e.ctrlKey && e.key === "Enter") rodar();
  };
}

/* ---------- exclusão (com confirmação) e atalho "Pedir" ---------- */
function confirmarExclusao(nome, url) {
  abrirForm(
    "Excluir cadastro?",
    `<p>Excluir <b>${esc(nome)}</b>? Esta ação não pode ser desfeita.</p>`,
    async () => {
      await api(url, "DELETE");
      toast("Excluído.");
      recarregar();
    },
    "Excluir"
  );
}
document.addEventListener("click", (e) => {
  const d = e.target.closest("[data-del]");
  if (d) return confirmarExclusao(d.dataset.nome, d.dataset.del);
  const r = e.target.closest("[data-rep]");
  if (r) {
    const [cod, q] = r.dataset.rep.split(":");
    novoPedido({ codigo_produto: +cod, qntd_produto: +q });
  }
});

/* ---------- alertas e reposição ---------- */
async function reposicao() {
  const a = await api("/api/alertas");
  const falta = a.abaixo_minimo.filter((x) => x.falta > 0);
  if (falta.length)
    botaoNovo(`Pedir todos (${falta.length})`, () => novoPedido(falta.map((x) => ({ codigo_produto: x.codigo, qntd_produto: x.falta }))));

  const crit = tabela(
    [
      { h: "Produto", f: (x) => `<b>${esc(x.nome)}</b>` },
      { h: "Estoque", n: 1, f: (x) => `<span class="tag red">${x.qntd_estoque} / mín. ${x.estoque_min}</span>` },
      { h: "Vendido (90 d)", n: 1, f: (x) => x.vendido_90d },
      { h: "Sugestão", n: 1, f: (x) => x.sugestao },
      { h: "Já pedido", n: 1, f: (x) => x.a_caminho },
      { h: "Falta pedir", n: 1, f: (x) => `<b>${x.falta}</b>` },
      { h: "", f: (x) => (x.falta > 0 ? `<button class="btn sm" data-rep="${x.codigo}:${x.falta}">Pedir</button>` : '<span class="tag ok">pedido feito</span>') },
    ],
    a.abaixo_minimo,
    "Tudo certo: nenhum produto abaixo do estoque mínimo."
  );
  const forn = tabela(
    [{ h: "Fornecedor", f: (f) => esc(f.nome) }, { h: "Prazo de entrega", n: 1, f: (f) => f.prazo_entrega + " dias" }],
    a.fornecedores
  );
  const val = tabela(
    [
      { h: "Produto", f: (v) => esc(v.nome) },
      { h: "Validade", f: (v) => data(v.validade) },
      { h: "", f: (v) => (v.dias < 0 ? '<span class="tag red">vencido</span>' : `<span class="tag warn">vence em ${v.dias} dias</span>`) },
    ],
    a.validade,
    "Nada vence nos próximos 60 dias."
  );
  $("#view").innerHTML = `
    <div class="card"><h2>Estoque abaixo do mínimo</h2>${crit}</div>
    <div class="grid2">
      <div class="card"><h2>Como repor</h2>
        <ol>
          <li>Confira <b>Falta pedir</b>: é a sugestão menos o que já está em pedidos abertos.</li>
          <li>Clique em <b>Pedir</b> (ou <b>Pedir todos</b>) e escolha o(s) fornecedor(es). Cafés raros têm prazos longos, então peça cedo.</li>
          <li>Em <b>Pedidos</b>, marque <i>enviado</i> e depois <i>recebido</i>. Ao receber, o estoque sobe e o alerta some.</li>
        </ol>
        <p class="empty">Sugestão = maior valor entre (2 × estoque mínimo − estoque atual) e a média mensal vendida nos últimos 90 dias.</p>
        <h2 style="margin-top:14px">Fornecedores (mais rápidos primeiro)</h2>${forn}</div>
      <div class="card"><h2>Validade (60 dias)</h2>${val}</div>
    </div>`;
}

ir("painel");
