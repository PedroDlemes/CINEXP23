"use strict";
/* CINEXP23 — utilitários compartilhados: DOM, fetch, Minha Lista, cards, topo */
const TIPOS = { filme: { rotulo: "Filme", plural: "Filmes" }, serie: { rotulo: "Série", plural: "Séries" }, anime: { rotulo: "Anime", plural: "Animes" } };
const GENEROS = { Action: "Ação", Adventure: "Aventura", Animation: "Animação", Comedy: "Comédia", Crime: "Crime", Documentary: "Documentário", Drama: "Drama", Family: "Família", Fantasy: "Fantasia", Horror: "Terror", Mystery: "Mistério", Romance: "Romance", "Sci-Fi": "Ficção científica", Thriller: "Suspense" };
const CANON = { "Science-Fiction": "Sci-Fi", "Science Fiction": "Sci-Fi" };
const REG = {};

const nomeGenero = (g) => GENEROS[g] || g;
const normGeneros = (l) => [...new Set((l || []).map((g) => CANON[g] || g))];
const urlDetalhes = (i) => `detalhes.html?tipo=${i.tipo}&id=${encodeURIComponent(i.id)}`;

function h(tag, props, ...filhos) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k === "class") el.className = v;
    else if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
    else el.setAttribute(k, v === true ? "" : v);
  }
  el.append(...filhos.flat(Infinity).filter((f) => f != null && f !== false));
  return el;
}
const textoPuro = (html) => (html ? new DOMParser().parseFromString(String(html), "text/html").body.textContent.trim() : "");
const decodificar = textoPuro;

async function buscarJSON(url, ms = 15000) {
  const c = new AbortController(), t = setTimeout(() => c.abort(), ms);
  try {
    const r = await fetch(url, { signal: c.signal });
    if (!r.ok) { const e = new Error("HTTP " + r.status); e.status = r.status; throw e; }
    return await r.json();
  } finally { clearTimeout(t); }
}

/* ---------- Minha Lista (LocalStorage) ---------- */
const Lista = {
  CHAVE: "cinexp23:lista",
  todos() { try { const v = JSON.parse(localStorage.getItem(this.CHAVE)); return Array.isArray(v) ? v : []; } catch { return []; } },
  tem(ch) { return this.todos().some((i) => i.chave === ch); },
  alternar(it) {
    const l = this.todos(), existe = l.some((i) => i.chave === it.chave);
    const nova = existe ? l.filter((i) => i.chave !== it.chave)
      : [...l, { chave: it.chave, tipo: it.tipo, id: it.id, titulo: it.titulo, poster: it.poster, ano: it.ano, nota: it.nota, generos: it.generos }];
    try { localStorage.setItem(this.CHAVE, JSON.stringify(nova)); } catch { alert("Não foi possível salvar: o armazenamento do navegador está indisponível."); }
    document.dispatchEvent(new Event("lista:mudou"));
  },
};
function rotulo(b, on) {
  const g = b.dataset.grande === "1";
  b.setAttribute("aria-pressed", on); b.classList.toggle("ativo", on);
  b.textContent = g ? (on ? "✓ Na Minha Lista" : "+ Minha Lista") : (on ? "✓" : "+");
  b.title = on ? "Remover da Minha Lista" : "Adicionar à Minha Lista";
}
function sincronizar() {
  const ch = new Set(Lista.todos().map((i) => i.chave));
  document.querySelectorAll(".btn-lista").forEach((b) => rotulo(b, ch.has(b.dataset.chave)));
  const c = document.querySelector("#contador-lista");
  if (c) { c.textContent = ch.size; c.hidden = !ch.size; }
}
document.addEventListener("lista:mudou", sincronizar);
window.addEventListener("storage", sincronizar);

function botaoLista(item, grande) {
  REG[item.chave] = item;
  const b = h("button", { type: "button", class: "btn-lista" + (grande ? " btn" : ""), "data-chave": item.chave, "data-grande": grande ? "1" : "0", onclick: () => Lista.alternar(item) });
  rotulo(b, Lista.tem(item.chave));
  return b;
}

/* ---------- Componentes ---------- */
function criarCard(item) {
  const vazio = () => h("div", { class: "sem-imagem" }, h("span", {}, item.titulo));
  const capa = h("div", { class: "capa" });
  if (item.poster) {
    const img = h("img", { src: item.poster, alt: `Pôster de ${item.titulo}`, loading: "lazy" });
    img.addEventListener("error", () => img.replaceWith(vazio()));
    capa.append(img);
  } else capa.append(vazio());
  capa.append(h("span", { class: "selo" }, TIPOS[item.tipo].rotulo));
  return h("article", { class: "card" },
    h("a", { class: "card-link", href: urlDetalhes(item) }, capa, h("h3", {}, item.titulo),
      h("p", { class: "meta" }, item.ano || "Ano não informado", item.nota ? h("span", { class: "nota" }, "★ " + item.nota.toFixed(1)) : null)),
    botaoLista(item, false));
}
const criarGrade = (itens) => h("div", { class: "grade" }, itens.map(criarCard));
function esqueleto(n = 8, grade) {
  return h("div", { class: grade ? "grade" : "trilho", "aria-busy": "true" }, Array.from({ length: n }, () => h("div", { class: "card esq" }, h("div", { class: "capa" }), h("p", {}, "\u00a0"))));
}
function criarFileira(titulo, itens, mais) {
  const trilho = h("div", { class: "trilho" }, itens.map(criarCard));
  const seta = (txt, dir, nome) => h("button", { type: "button", class: "seta", "aria-label": nome, onclick: () => trilho.scrollBy({ left: dir * trilho.clientWidth * 0.8, behavior: "smooth" }) }, txt);
  return h("section", { class: "fileira" },
    h("div", { class: "fileira-topo" }, h("h2", {}, titulo), mais ? h("a", { href: mais }, "Ver tudo") : null, h("div", { class: "setas" }, seta("‹", -1, "Anterior"), seta("›", 1, "Próximo"))), trilho);
}
function mostrarErro(el, msg, tentar) {
  el.replaceChildren(h("div", { class: "erro", role: "alert" }, h("p", {}, msg), tentar ? h("button", { class: "btn", type: "button", onclick: tentar }, "Tentar novamente") : null));
}

/* ---------- Topo e rodapé ---------- */
function montarTopo() {
  const pag = document.body.dataset.pagina;
  const link = (href, txt, id) => h("a", { href, class: id === pag ? "ativo" : null, "aria-current": id === pag ? "page" : null }, txt);
  const q = new URLSearchParams(location.search).get("q") || "";
  document.querySelector("#topo").replaceChildren(
    h("a", { class: "logo", href: "index.html" }, "CINEXP", h("b", {}, "23")),
    h("nav", { class: "menu" }, link("index.html", "Início", "inicio"), link("explorar.html", "Explorar", "explorar"),
      h("a", { href: "minha-lista.html", class: pag === "lista" ? "ativo" : null, "aria-current": pag === "lista" ? "page" : null }, "Minha Lista", h("span", { id: "contador-lista", class: "contador", hidden: true }))),
    h("form", { class: "busca", action: "pesquisa.html", role: "search" },
      h("input", { type: "search", name: "q", value: pag === "pesquisa" ? q : "", placeholder: "Buscar títulos", "aria-label": "Buscar títulos", required: true }),
      h("button", { type: "submit", class: "btn" }, "Buscar")));
  document.querySelector("#rodape").textContent = "CINEXP23 é um catálogo informativo, sem reprodução de vídeo. Dados: Cinemeta, TVmaze e Jikan.";
}
