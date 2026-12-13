const TIMEOUT_MS = 8000;

const ENTIDADES = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
};

function decodificarXml(texto) {
  return String(texto || '')
    .replace(/^<!\[CDATA\[([\s\S]*?)\]\]>$/i, '$1')
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => {
      try {
        return String.fromCodePoint(parseInt(hex, 16));
      } catch {
        return '';
      }
    })
    .replace(/&#(\d+);/g, (_, dec) => {
      try {
        return String.fromCodePoint(parseInt(dec, 10));
      } catch {
        return '';
      }
    })
    .replace(/&([a-z]+);/gi, (m, nome) => ENTIDADES[nome.toLowerCase()] ?? m)
    .replace(/\s+/g, ' ')
    .trim();
}

function extrairTag(bloco, tag) {
  const match = bloco.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)<\\/${tag}>`, 'i'));
  return match?.[1] ? decodificarXml(match[1]) : '';
}

export async function buscarNaWeb(consultaBruta) {
  const consulta = String(consultaBruta || '').trim();
  if (!consulta) {
    return { consulta: '', resultados: [] };
  }

  const endpoint = `https://www.bing.com/search?q=${encodeURIComponent(consulta)}&format=rss&mkt=pt-BR&setlang=pt-BR&cc=BR`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);

  try {
    const resposta = await fetch(endpoint, {
      method: 'GET',
      signal: controller.signal,
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
        'Accept-Language': 'pt-BR,pt;q=0.9,en;q=0.8',
      },
    });

    if (!resposta.ok) {
      const err = new Error(`O serviço de pesquisa respondeu com HTTP ${resposta.status}.`);
      err.statusCode = 502;
      throw err;
    }

    const xml = await resposta.text();
    const resultados = [];
    const regexItem = /<item>([\s\S]*?)<\/item>/gi;
    let match;

    while ((match = regexItem.exec(xml)) !== null && resultados.length < 18) {
      const bloco = match[1];
      const titulo = extrairTag(bloco, 'title');
      const url = extrairTag(bloco, 'link');
      const descricao = extrairTag(bloco, 'description');

      if (!titulo || !url || !/^https?:\/\//i.test(url)) {
        continue;
      }

      let dominio = '';
      try {
        dominio = new URL(url).hostname.replace(/^www\./, '');
      } catch {
        dominio = url;
      }

      resultados.push({
        titulo,
        url,
        dominio,
        descricao,
      });
    }

    return {
      consulta,
      resultados,
    };
  } catch (err) {
    if (err?.name === 'AbortError') {
      const timeoutErr = new Error('Tempo esgotado ao consultar os resultados da pesquisa.');
      timeoutErr.statusCode = 504;
      throw timeoutErr;
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}
