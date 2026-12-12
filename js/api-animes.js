"use strict";
/* Jikan Edge (camelCase) e Jikan REST v4 (snake_case) — adaptados ao formato interno do CINEXP23. */
const Animes = (() => {
  const BASE = "https://jikan.lucashdo.com/v1";
  const STATUS = {
    "Finished Airing": "Finalizado",
    "Currently Airing": "Em exibição",
    "Not yet aired": "Ainda não exibido",
    "Finished": "Finalizado",
    "Airing": "Em exibição",
    "Upcoming": "Ainda não exibido",
  };

  const primeiro = (...valores) => valores.find((v) => v !== undefined && v !== null && v !== "");
  const img = (i) => {
    if (typeof i === "string") return i || null;
    return primeiro(
      i?.jpg?.large_image_url, i?.jpg?.image_url,
      i?.webp?.large_image_url, i?.webp?.image_url,
      i?.largeImageUrl, i?.imageUrl, i?.large, i?.medium, i?.url
    ) || null;
  };
  const listaNomes = (lista) => (Array.isArray(lista) ? lista : [])
    .map((item) => typeof item === "string" ? item : item?.name)
    .filter(Boolean);
  const imagemDoAnime = (a) => img(a.images) || img(a.image) || img(a.poster);

  function norm(a) {
    const id = primeiro(a.malId, a.mal_id, a.id);
    const dataInicio = primeiro(a.startDate, a.start_date, a.aired?.from, a.aired?.string);
    const ano = primeiro(a.startYear, a.start_year, a.year, dataInicio ? String(dataInicio).slice(0, 4) : null);
    const generos = primeiro(a.genres, a.genre, []);
    const studios = primeiro(a.studios, a.studio, []);
    return {
      chave: `anime:${id}`, tipo: "anime", id,
      titulo: primeiro(a.titleEnglish, a.title_english, a.title, a.name) || "Sem título",
      poster: imagemDoAnime(a), banner: img(a.banner), imagemGrande: imagemDoAnime(a),
      ano: ano ? String(ano).slice(0, 4) : null,
      nota: Number.isFinite(Number(a.score)) && a.score !== null ? Number(a.score) : null,
      generos: normGeneros(listaNomes(generos)),
      sinopse: primeiro(a.synopsis, a.description, null), elenco: [], diretor: [],
      episodios: primeiro(a.episodes, a.episodeCount, a.episode_count, null),
      status: STATUS[a.status] || a.status || null,
      emissora: listaNomes(studios).join(", ") || null,
      duracao: primeiro(a.duration, null),
    };
  }

  function itensDaResposta(resposta) {
    // A API pode responder um objeto de erro em vez de uma lista; não transforma isso em catálogo vazio.
    if (resposta?.error) throw new Error(resposta.error.message || resposta.error.code || "Erro na API de animes");
    if (!Array.isArray(resposta?.data)) throw new Error("A API de animes retornou um formato inesperado.");
    return resposta.data.map(norm).filter((item) => item.id != null);
  }

  async function catalogo({ pagina = 0 } = {}) {
    const resposta = await buscarJSON(`${BASE}/anime?page=${pagina + 1}`);
    const itens = itensDaResposta(resposta);
    // Jikan Edge usa meta.pagination.hasNextPage; a segunda forma mantém compatibilidade com Jikan v4.
    const paginacao = resposta.meta?.pagination || resposta.pagination || {};
    const temProxima = primeiro(paginacao.hasNextPage, paginacao.has_next_page);
    return { itens, fim: !itens.length || temProxima === false };
  }

  async function buscar(q) {
    const resposta = await buscarJSON(`${BASE}/anime?q=${encodeURIComponent(q)}&page=1`);
    return itensDaResposta(resposta);
  }

  async function detalhes(id) {
    const resposta = await buscarJSON(`${BASE}/anime/${encodeURIComponent(id)}`);
    const dados = resposta?.data;
    if (!dados) throw new Error(resposta?.error?.message || "Anime não encontrado");
    return norm(dados);
  }

  return { catalogo, buscar, detalhes };
})();