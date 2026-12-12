"use strict";
/* Cinemeta — filmes. Campos ausentes viram null/[]; nada é inventado. */
const Filmes = (() => {
  const BASE = "https://v3-cinemeta.strem.io", TOP = "https://cinemeta-catalogs.strem.io/top/catalog/movie/top.json";
  let tamanho = 0;
  const lista = (v) => (Array.isArray(v) ? v : []).map(decodificar);
  const norm = (m) => ({
    chave: `filme:${m.id}`, tipo: "filme", id: m.id, titulo: decodificar(m.name || "Sem título"),
    poster: m.poster || null, banner: m.background || null, imagemGrande: null,
    ano: m.year || (m.releaseInfo ? String(m.releaseInfo).slice(0, 4) : null) || null,
    nota: parseFloat(m.imdbRating) || null, generos: normGeneros(m.genres || m.genre),
    sinopse: m.description ? decodificar(m.description) : null, elenco: lista(m.cast), diretor: lista(m.director),
    duracao: m.runtime || null,
  });
  async function catalogo({ pagina = 0, genero = null } = {}) {
    const skip = pagina * tamanho;
    const url = genero || skip ? `${BASE}/catalog/movie/top/${[genero ? "genre=" + encodeURIComponent(genero) : "", skip ? "skip=" + skip : ""].filter(Boolean).join("&")}.json` : TOP;
    const itens = ((await buscarJSON(url)).metas || []).map(norm);
    if (!tamanho && !genero) tamanho = itens.length;
    return { itens, fim: itens.length === 0 };
  }
  async function buscar(q) {
    return ((await buscarJSON(`${BASE}/catalog/movie/top/search=${encodeURIComponent(q)}.json`)).metas || []).map(norm);
  }
  async function detalhes(id) {
    const m = (await buscarJSON(`${BASE}/meta/movie/${encodeURIComponent(id)}.json`)).meta;
    if (!m) throw new Error("Filme não encontrado");
    return norm(m);
  }
  return { catalogo, buscar, detalhes };
})();
