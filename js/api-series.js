"use strict";
/* TVmaze — séries. Sem banner na API: usa image.original apenas como fundo. */
const Series = (() => {
  const BASE = "https://api.tvmaze.com";
  const STATUS = { Running: "Em exibição", Ended: "Encerrada", "To Be Determined": "A definir", "In Development": "Em desenvolvimento" };
  function norm(s) {
    const cast = [...new Set((s._embedded?.cast || []).map((c) => c.person?.name).filter(Boolean))].slice(0, 12);
    const eps = (s._embedded?.seasons || []).reduce((t, x) => t + (Number(x.episodeOrder) || 0), 0);
    const dur = s.runtime || s.averageRuntime;
    return {
      chave: `serie:${s.id}`, tipo: "serie", id: s.id, titulo: s.name || "Sem título",
      poster: s.image?.medium || s.image?.original || null, banner: null, imagemGrande: s.image?.original || null,
      ano: s.premiered ? s.premiered.slice(0, 4) : null, nota: s.rating?.average || null, peso: s.weight || 0,
      generos: normGeneros(s.genres), sinopse: textoPuro(s.summary) || null, elenco: cast, diretor: [],
      duracao: dur ? `${dur} min` : null, status: STATUS[s.status] || s.status || null,
      emissora: s.network?.name || s.webChannel?.name || null,
      temporadas: s._embedded?.seasons?.length || null, episodios: eps || null,
    };
  }
  async function catalogo({ pagina = 0 } = {}) {
    try {
      const l = await buscarJSON(`${BASE}/shows?page=${pagina}`);
      return { itens: l.map(norm).filter((s) => !s.generos.includes("Anime")), fim: l.length === 0 };
    } catch (e) { if (e.status === 404) return { itens: [], fim: true }; throw e; }
  }
  async function buscar(q) { return (await buscarJSON(`${BASE}/search/shows?q=${encodeURIComponent(q)}`)).map((r) => norm(r.show)); }
  async function detalhes(id) { return norm(await buscarJSON(`${BASE}/shows/${encodeURIComponent(id)}?embed[]=cast&embed[]=seasons`)); }
  return { catalogo, buscar, detalhes };
})();
