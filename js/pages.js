"use strict";
/* Controladores de página. Cada página HTML define data-pagina no <body>. */
const FONTES = { filme: Filmes, serie: Series, anime: Animes };
const app = () => document.querySelector("#app");
const porNota = (a, b) => (b.nota || 0) - (a.nota || 0);
const porAno = (a, b) => (parseInt(b.ano) || 0) - (parseInt(a.ano) || 0);

function montarHero(it) {
  const bg = it.banner || it.imagemGrande;
  const fundo = h("div", { class: "hero-bg" + (it.banner ? "" : " desfoque") });
  if (bg) fundo.style.backgroundImage = `url("${bg.replace(/"/g, "%22")}")`;
  return h("section", { class: "hero" }, fundo, h("div", { class: "hero-txt" },
    h("span", { class: "selo" }, TIPOS[it.tipo].rotulo), h("h1", {}, it.titulo),
    h("p", { class: "meta" }, [it.ano, it.nota ? "★ " + it.nota.toFixed(1) : null, it.generos.slice(0, 3).map(nomeGenero).join(", ")].filter(Boolean).join("  |  ")),
    it.sinopse ? h("p", { class: "sinopse" }, it.sinopse) : null,
    h("div", { class: "acoes" }, h("a", { class: "btn primario", href: urlDetalhes(it) }, "Ver detalhes"), botaoLista(it, true))));
}

async function inicio() {
  const hero = h("div", { class: "hero esq" }), fil = h("div", {});
  app().append(hero, fil);
  const defs = [["filme", "Filmes populares", (x) => x], ["serie", "Séries populares", (x) => x.sort((a, b) => b.peso - a.peso)], ["anime", "Animes populares", (x) => x.sort(porNota)]];
  const todos = [];
  await Promise.all(defs.map(async ([tipo, titulo, ordenar]) => {
    const slot = h("section", { class: "fileira" }, h("h2", {}, titulo), esqueleto());
    fil.append(slot);
    try {
      const { itens } = await FONTES[tipo].catalogo();
      todos.push(...itens);
      if (!itens.length) return slot.remove();
      slot.replaceWith(criarFileira(titulo, ordenar([...itens]).slice(0, 20), `explorar.html?categoria=${tipo}`));
    } catch (e) { console.error(tipo, e); mostrarErro(slot, `Não foi possível carregar ${titulo.toLowerCase()}. Verifique a conexão ou tente de novo.`, () => location.reload()); }
  }));
  const comFundo = todos.filter((i) => i.banner).sort(porNota)[0] || todos.filter((i) => i.imagemGrande).sort(porNota)[0];
  comFundo ? hero.replaceWith(montarHero(comFundo)) : hero.remove();
  const recentes = todos.filter((i) => parseInt(i.ano) >= new Date().getFullYear() - 1).sort(porAno).slice(0, 20);
  if (recentes.length >= 4) fil.prepend(criarFileira("Lançamentos e recentes", recentes));
}

async function explorar() {
  const p = new URLSearchParams(location.search);
  const sel = (id, rot, ops, val) => h("label", {}, rot, h("select", { id }, ops.map(([v, t]) => h("option", { value: v, selected: v === val }, t))));
  const cat = p.get("categoria") || "todos";
  const ctrl = h("div", { class: "filtros" },
    sel("f-cat", "Categoria", [["todos", "Todas"], ["filme", "Filmes"], ["serie", "Séries"], ["anime", "Animes"]], cat),
    sel("f-gen", "Gênero", [["", "Todos"], ...Object.entries(GENEROS)], p.get("genero") || ""),
    sel("f-ord", "Ordenar por", [["rel", "Relevância"], ["nota", "Maior nota"], ["ano", "Mais recentes"], ["nome", "Nome (A–Z)"]], p.get("ordem") || "rel"));
  const info = h("p", { class: "muted", "aria-live": "polite" }), grade = h("div", {}), mais = h("button", { class: "btn", type: "button", hidden: true }, "Carregar mais");
  app().append(h("h1", {}, "Explorar"), ctrl, info, grade, h("div", { class: "centro" }, mais));
  const v = (id) => document.querySelector("#" + id).value;
  let itens, pag, fim, falhas;
  async function carregar(zerar) {
    if (zerar) { itens = []; pag = { filme: 0, serie: 0, anime: 0 }; fim = {}; falhas = []; grade.replaceChildren(esqueleto(10, true)); }
    mais.disabled = true;
    const tipos = (v("f-cat") === "todos" ? ["filme", "serie", "anime"] : [v("f-cat")]).filter((t) => !fim[t]);
    const gen = v("f-gen");
    (await Promise.allSettled(tipos.map(async (t) => {
      const r = await FONTES[t].catalogo({ pagina: pag[t], genero: gen || null });
      pag[t]++; fim[t] = r.fim; return r.itens;
    }))).forEach((r, i) => {
      if (r.status === "fulfilled") r.value.forEach((x) => { if (!itens.some((y) => y.chave === x.chave)) itens.push(x); });
      else { console.error(r.reason); falhas.push(TIPOS[tipos[i]].plural); }
    });
    desenhar();
  }
  function desenhar() {
    const gen = v("f-gen"), ord = v("f-ord");
    let l = itens.filter((i) => v("f-cat") === "todos" || i.tipo === v("f-cat")).filter((i) => !gen || i.generos.includes(gen));
    if (ord === "nota") l.sort(porNota); else if (ord === "ano") l.sort(porAno); else if (ord === "nome") l.sort((a, b) => a.titulo.localeCompare(b.titulo, "pt"));
    const aviso = falhas.length ? ` Não foi possível carregar: ${[...new Set(falhas)].join(", ")}.` : "";
    info.textContent = `${l.length} título(s).${aviso}` + (gen ? " O gênero de séries e animes filtra o que já foi carregado; use Carregar mais para ver outros." : "");
    grade.replaceChildren(l.length ? criarGrade(l) : h("div", { class: "vazio" }, "Nenhum título encontrado com esses filtros. Tente carregar mais ou mudar o gênero."));
    const ativos = (v("f-cat") === "todos" ? ["filme", "serie", "anime"] : [v("f-cat")]).filter((t) => !fim[t]);
    mais.hidden = !ativos.length; mais.disabled = false;
    history.replaceState(null, "", `?categoria=${v("f-cat")}&genero=${gen}&ordem=${ord}`);
  }
  ctrl.querySelector("#f-cat").addEventListener("change", () => carregar(true));
  ctrl.querySelector("#f-gen").addEventListener("change", () => carregar(true));
  ctrl.querySelector("#f-ord").addEventListener("change", desenhar);
  mais.addEventListener("click", () => carregar(false));
  carregar(true);
}

async function detalhes() {
  const p = new URLSearchParams(location.search), tipo = p.get("tipo"), id = p.get("id"), el = app();
  if (!FONTES[tipo] || !id) return mostrarErro(el, "Título não identificado. Escolha um título no catálogo.", null), el.append(h("a", { class: "btn", href: "explorar.html" }, "Ir para Explorar"));
  el.replaceChildren(h("div", { class: "det esq" }));
  let d;
  try { d = await FONTES[tipo].detalhes(id); }
  catch (e) { console.error(e); return mostrarErro(el, "Não foi possível carregar este título. Ele pode não existir ou o serviço está fora do ar.", () => location.reload()); }
  document.title = `${d.titulo} | CINEXP23`;
  const bg = d.banner || d.imagemGrande, fundo = h("div", { class: "hero-bg" + (d.banner ? "" : " desfoque") });
  if (bg) fundo.style.backgroundImage = `url("${bg.replace(/"/g, "%22")}")`;
  const capa = d.poster ? h("img", { class: "det-poster", src: d.poster, alt: `Pôster de ${d.titulo}` }) : h("div", { class: "det-poster sem-imagem" }, h("span", {}, d.titulo));
  if (d.poster) capa.addEventListener("error", () => capa.replaceWith(h("div", { class: "det-poster sem-imagem" }, h("span", {}, d.titulo))));
  const campos = [["Diretor", d.diretor?.join(", ")], ["Elenco", d.elenco?.join(", ")], ["Temporadas", d.temporadas], ["Episódios", d.episodios], ["Duração", d.duracao],
    ["Status", d.status], [d.tipo === "anime" ? "Estúdio" : "Emissora", d.emissora]].filter(([, x]) => x);
  el.replaceChildren(h("section", { class: "det" }, fundo, h("div", { class: "det-corpo" }, capa, h("div", { class: "det-info" },
    h("span", { class: "selo" }, TIPOS[d.tipo].rotulo), h("h1", {}, d.titulo),
    h("p", { class: "meta" }, [d.ano, d.nota ? "★ " + d.nota.toFixed(1) : null].filter(Boolean).join("  |  ") || "Ano e nota não informados"),
    d.generos.length ? h("p", { class: "chips" }, d.generos.map((g) => h("span", {}, nomeGenero(g)))) : null,
    botaoLista(d, true),
    h("h2", {}, "Sinopse"), h("p", { class: "sinopse" }, d.sinopse || "Sinopse não informada pela fonte de dados."),
    campos.length ? h("dl", {}, campos.map(([k, x]) => [h("dt", {}, k), h("dd", {}, String(x))])) : null))), h("div", { id: "relacionados" }));
  try {
    const r = (await FONTES[tipo].catalogo({ genero: d.generos[0] || null })).itens.filter((i) => i.chave !== d.chave && (!d.generos[0] || i.generos.includes(d.generos[0]))).slice(0, 14);
    if (r.length >= 2) document.querySelector("#relacionados").append(criarFileira("Títulos relacionados", r));
  } catch (e) { console.error("Relacionados:", e); }
}

function lista() {
  let filtro = "todos";
  const topo = h("div", { class: "filtros" }), corpo = h("div", {});
  app().append(h("h1", {}, "Minha Lista"), topo, corpo);
  function desenhar() {
    const todos = Lista.todos(), l = todos.filter((i) => filtro === "todos" || i.tipo === filtro);
    topo.replaceChildren(...[["todos", "Tudo"], ["filme", "Filmes"], ["serie", "Séries"], ["anime", "Animes"]].map(([v, t]) =>
      h("button", { type: "button", class: "chip-btn" + (v === filtro ? " ativo" : ""), onclick: () => { filtro = v; desenhar(); } }, t)));
    corpo.replaceChildren(l.length ? criarGrade(l) : h("div", { class: "vazio" }, todos.length ? "Nada salvo nesta categoria." : "Sua lista está vazia. Use o botão + em qualquer título para salvá-lo aqui.", h("br"), h("a", { class: "btn primario", href: "explorar.html" }, "Explorar catálogo")));
  }
  document.addEventListener("lista:mudou", desenhar);
  desenhar();
}

async function pesquisa() {
  const q = (new URLSearchParams(location.search).get("q") || "").trim(), el = app();
  if (!q) return el.append(h("h1", {}, "Pesquisa"), h("div", { class: "vazio" }, "Digite um nome na barra de busca para encontrar filmes, séries e animes."));
  document.title = `${q} | CINEXP23`;
  const saida = h("div", {});
  el.append(h("h1", {}, `Resultados para “${q}”`), saida);
  saida.append(esqueleto(8, true));
  const tipos = Object.keys(FONTES), res = await Promise.allSettled(tipos.map((t) => FONTES[t].buscar(q)));
  saida.replaceChildren();
  let total = 0;
  res.forEach((r, i) => {
    const nome = TIPOS[tipos[i]].plural;
    if (r.status === "rejected") { console.error(r.reason); return saida.append(h("div", { class: "erro" }, h("p", {}, `Não foi possível buscar em ${nome}.`))); }
    if (!r.value.length) return;
    total += r.value.length;
    saida.append(h("section", { class: "fileira" }, h("h2", {}, `${nome} (${r.value.length})`), criarGrade(r.value.slice(0, 24))));
  });
  if (!total && !res.some((r) => r.status === "rejected")) saida.append(h("div", { class: "vazio" }, `Nenhum resultado para “${q}”. Confira a grafia ou tente o título original.`));
}

montarTopo(); sincronizar();
({ inicio, explorar, detalhes, lista, pesquisa })[document.body.dataset.pagina]?.();
