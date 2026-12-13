const TIMEOUT_MS = 8500;

function extrairTextoRuns(campo) {
  if (!campo) return '';
  if (typeof campo.simpleText === 'string') return campo.simpleText;
  if (Array.isArray(campo.runs)) {
    return campo.runs.map((r) => r?.text || '').join('');
  }
  return '';
}

function coletarRenderersVideo(no, destino, limite = 20) {
  if (!no || typeof no !== 'object' || destino.length >= limite) return;

  if (no.videoRenderer && typeof no.videoRenderer.videoId === 'string') {
    const v = no.videoRenderer;
    const id = v.videoId;
    if (!destino.some((item) => item.id === id)) {
      const thumbs = v.thumbnail?.thumbnails;
      const thumbnail =
        Array.isArray(thumbs) && thumbs.length > 0
          ? thumbs[thumbs.length - 1].url
          : `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;

      destino.push({
        id,
        titulo: extrairTextoRuns(v.title) || 'Vídeo sem título',
        canal: extrairTextoRuns(v.ownerText) || extrairTextoRuns(v.longBylineText) || 'YouTube',
        duracao: extrairTextoRuns(v.lengthText) || 'AO VIVO',
        visualizacoes: extrairTextoRuns(v.shortViewCountText) || extrairTextoRuns(v.viewCountText) || '',
        thumbnail,
        url: `https://www.youtube.com/watch?v=${id}`,
      });
    }
    return;
  }

  if (Array.isArray(no)) {
    for (const item of no) {
      coletarRenderersVideo(item, destino, limite);
      if (destino.length >= limite) break;
    }
    return;
  }

  for (const valor of Object.values(no)) {
    if (valor && typeof valor === 'object') {
      coletarRenderersVideo(valor, destino, limite);
      if (destino.length >= limite) break;
    }
  }
}

export async function buscarVideosYoutube(consultaBruta) {
  const consulta = String(consultaBruta || '').trim() || 'lofi hip hop radio';
  const url = `https://www.youtube.com/results?search_query=${encodeURIComponent(consulta)}`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);

  try {
    const resposta = await fetch(url, {
      method: 'GET',
      signal: controller.signal,
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
        'Accept-Language': 'pt-BR,pt;q=0.9,en;q=0.8',
      },
    });

    if (!resposta.ok) {
      const err = new Error(`YouTube respondeu com HTTP ${resposta.status}.`);
      err.statusCode = 502;
      throw err;
    }

    const html = await resposta.text();
    const match = html.match(/var ytInitialData = (\{[\s\S]*?\});<\/script>/);
    if (!match?.[1]) {
      const err = new Error('Não foi possível interpretar os resultados de busca do YouTube.');
      err.statusCode = 502;
      throw err;
    }

    const dados = JSON.parse(match[1]);
    const videos = [];
    coletarRenderersVideo(dados, videos, 18);

    return {
      consulta,
      videos,
    };
  } catch (err) {
    if (err?.name === 'AbortError') {
      const timeoutErr = new Error('Tempo esgotado ao buscar vídeos no YouTube.');
      timeoutErr.statusCode = 504;
      throw timeoutErr;
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}
