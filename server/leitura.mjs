const LIMITE_BYTES = 2 * 1024 * 1024;
const TIMEOUT_MS = 8500;

class ErroLeitura extends Error {
  constructor(mensagem, statusCode = 400) {
    super(mensagem);
    this.statusCode = statusCode;
  }
}

function ehHostPrivado(hostname) {
  const host = hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (
    host === 'localhost' ||
    host === '0.0.0.0' ||
    host === '::1' ||
    host.endsWith('.local') ||
    host.endsWith('.internal')
  ) {
    return true;
  }

  const ipv4 = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (ipv4) {
    const [a, b] = [Number(ipv4[1]), Number(ipv4[2])];
    if (a === 10 || a === 127 || a === 0) return true;
    if (a === 169 && b === 254) return true;
    if (a === 192 && b === 168) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
  }

  if (host.startsWith('fc') || host.startsWith('fd') || host.startsWith('fe80')) {
    return true;
  }

  return false;
}

function validarUrlPublica(urlBruta) {
  let texto = String(urlBruta || '').trim();
  if (!texto) {
    throw new ErroLeitura('Informe uma URL válida para abrir.', 400);
  }
  if (!/^https?:\/\//i.test(texto)) {
    texto = `https://${texto}`;
  }

  let parsed;
  try {
    parsed = new URL(texto);
  } catch {
    throw new ErroLeitura('Formato de URL inválido.', 400);
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new ErroLeitura('Apenas endereços HTTP e HTTPS são permitidos.', 400);
  }

  if (ehHostPrivado(parsed.hostname)) {
    throw new ErroLeitura('Endereços locais ou privados não são permitidos.', 400);
  }

  return parsed;
}

const ENTIDADES_NOMEADAS = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
  ndash: '–',
  mdash: '—',
  hellip: '…',
  laquo: '«',
  raquo: '»',
  copy: '©',
  reg: '®',
  aacute: 'á',
  agrave: 'à',
  atilde: 'ã',
  acirc: 'â',
  eacute: 'é',
  ecirc: 'ê',
  iacute: 'í',
  oacute: 'ó',
  otilde: 'õ',
  ocirc: 'ô',
  uacute: 'ú',
  ccedil: 'ç',
};

function decodificarEntidades(texto) {
  return String(texto || '')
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
    .replace(/&([a-z]+);/gi, (match, nome) => ENTIDADES_NOMEADAS[nome.toLowerCase()] ?? match);
}

function limparTexto(html) {
  return decodificarEntidades(
    String(html || '')
      .replace(/<[^>]+>/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
  );
}

function extrairMeta(html, chaves) {
  for (const chave of chaves) {
    const regexA = new RegExp(
      `<meta[^>]+(?:name|property)=["']${chave}["'][^>]+content=["']([^"']+)["'][^>]*>`,
      'i'
    );
    const regexB = new RegExp(
      `<meta[^>]+content=["']([^"']+)["'][^>]+(?:name|property)=["']${chave}["'][^>]*>`,
      'i'
    );
    const match = html.match(regexA) || html.match(regexB);
    if (match?.[1]) {
      return decodificarEntidades(match[1].trim());
    }
  }
  return '';
}

function resolverUrlRelativa(origem, base) {
  if (!origem || origem.startsWith('data:') || origem.startsWith('javascript:') || origem.startsWith('#')) {
    return '';
  }
  try {
    const u = new URL(origem, base);
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return '';
    return u.href;
  } catch {
    return '';
  }
}

function extrairArtigoJsonLd(html) {
  const regex = /<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  let match;
  while ((match = regex.exec(html)) !== null) {
    try {
      const json = JSON.parse(match[1].trim());
      const itens = Array.isArray(json) ? json : json?.['@graph'] || [json];
      for (const item of itens) {
        if (typeof item?.articleBody === 'string' && item.articleBody.trim().length > 180) {
          return decodificarEntidades(item.articleBody.trim());
        }
      }
    } catch {
      // ignora JSON-LD malformado
    }
  }
  return '';
}

function selecionarCorpoPrincipal(html) {
  const semRuido = html
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, '')
    .replace(/<svg[\s\S]*?<\/svg>/gi, '')
    .replace(/<nav[\s\S]*?<\/nav>/gi, '')
    .replace(/<footer[\s\S]*?<\/footer>/gi, '')
    .replace(/<form[\s\S]*?<\/form>/gi, '')
    .replace(/<!--[\s\S]*?-->/g, '');

  const artigo = semRuido.match(/<article\b[^>]*>([\s\S]*?)<\/article>/i);
  if (artigo?.[1] && limparTexto(artigo[1]).length > 260) {
    return artigo[1];
  }

  const principal = semRuido.match(/<main\b[^>]*>([\s\S]*?)<\/main>/i);
  if (principal?.[1] && limparTexto(principal[1]).length > 260) {
    return principal[1];
  }

  const corpo = semRuido.match(/<body\b[^>]*>([\s\S]*?)<\/body>/i);
  return corpo?.[1] || semRuido;
}

function extrairBlocos(htmlPrincipal, urlBase) {
  const blocos = [];
  const vistos = new Set();
  const regex =
    /<(h2|h3|p|blockquote|li|pre)\b[^>]*>([\s\S]*?)<\/\1>|<a\b[^>]+href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>|<img\b[^>]*>/gi;
  let match;

  while ((match = regex.exec(htmlPrincipal)) !== null && blocos.length < 130) {
    const bruto = match[0].toLowerCase();

    if (bruto.startsWith('<img')) {
      const srcMatch = match[0].match(/\b(?:src|data-src)=["']([^"']+)["']/i);
      const altMatch = match[0].match(/\balt=["']([^"']*)["']/i);
      const urlImg = resolverUrlRelativa(srcMatch?.[1], urlBase);
      if (urlImg && !urlImg.includes('pixel') && !urlImg.includes('avatar') && !vistos.has(urlImg)) {
        vistos.add(urlImg);
        blocos.push({
          tipo: 'imagem',
          texto: decodificarEntidades(altMatch?.[1] || ''),
          url: urlImg,
        });
      }
      continue;
    }

    if (bruto.startsWith('<a')) {
      const href = resolverUrlRelativa(match[3], urlBase);
      const textoLink = limparTexto(match[4]);
      if (href && textoLink.length >= 26 && textoLink.length <= 180 && !vistos.has(textoLink)) {
        vistos.add(textoLink);
        blocos.push({
          tipo: 'link',
          texto: textoLink,
          url: href,
        });
      }
      continue;
    }

    const tag = match[1].toLowerCase();
    const conteudoInterno = match[2];
    const texto = limparTexto(conteudoInterno);
    const tamanhoMinimo = tag === 'h2' || tag === 'h3' ? 4 : tag === 'li' ? 14 : 24;

    if (texto.length < tamanhoMinimo || vistos.has(texto)) {
      continue;
    }

    // Se um h2/h3/p contem um link principal de manchete, torna o bloco clicavel
    const linkInterno = conteudoInterno.match(/<a\b[^>]+href=["']([^"']+)["'][^>]*>/i);
    const urlInterna = linkInterno?.[1] ? resolverUrlRelativa(linkInterno[1], urlBase) : '';

    vistos.add(texto);
    if ((tag === 'h2' || tag === 'h3') && urlInterna && texto.length >= 16) {
      blocos.push({ tipo: 'link', texto, url: urlInterna });
    } else if (tag === 'h2' || tag === 'h3') {
      blocos.push({ tipo: 'subtitulo', texto });
    } else if (tag === 'blockquote') {
      blocos.push({ tipo: 'citacao', texto });
    } else if (tag === 'pre') {
      blocos.push({ tipo: 'codigo', texto });
    } else if (tag === 'li') {
      blocos.push({ tipo: 'lista', texto });
    } else {
      blocos.push({ tipo: 'paragrafo', texto });
    }
  }

  return blocos;
}

function detectarCharset(contentType, buffer) {
  const matchHeader = contentType.match(/charset=([^\s;]+)/i);
  if (matchHeader?.[1]) return matchHeader[1].trim().toLowerCase();

  const inicio = buffer.subarray(0, 2048).toString('latin1');
  const matchMeta = inicio.match(/charset=["']?([a-z0-9_-]+)/i);
  if (matchMeta?.[1]) return matchMeta[1].trim().toLowerCase();

  return 'utf-8';
}

export async function extrairArtigoWeb(urlBruta) {
  const url = validarUrlPublica(urlBruta);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);

  try {
    const resposta = await fetch(url.href, {
      method: 'GET',
      redirect: 'follow',
      signal: controller.signal,
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
        Accept: 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'pt-BR,pt;q=0.9,en;q=0.8',
      },
    });

    if (!resposta.ok) {
      throw new ErroLeitura(
        `O site respondeu com HTTP ${resposta.status} (pode bloquear leitura automatizada).`,
        502
      );
    }

    const contentType = resposta.headers.get('content-type') || '';
    if (!contentType.includes('text/html') && !contentType.includes('application/xhtml')) {
      throw new ErroLeitura('Esta URL não retorna uma página HTML legível no Modo Leitura.', 415);
    }

    const leitor = resposta.body?.getReader();
    let bytes = 0;
    const partes = [];

    if (leitor) {
      while (true) {
        const { done, value } = await leitor.read();
        if (done) break;
        bytes += value.byteLength;
        if (bytes > LIMITE_BYTES) {
          partes.push(value.slice(0, Math.max(0, value.byteLength - (bytes - LIMITE_BYTES))));
          await leitor.cancel();
          break;
        }
        partes.push(value);
      }
    }

    const bufferCompleto = Buffer.concat(partes.map((p) => Buffer.from(p)));
    const charset = detectarCharset(contentType, bufferCompleto);
    let html;
    try {
      html = new TextDecoder(charset, { fatal: false }).decode(bufferCompleto);
    } catch {
      html = new TextDecoder('utf-8', { fatal: false }).decode(bufferCompleto);
    }

    const urlFinal = resposta.url || url.href;
    const tituloTag = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] || '';
    const h1Tag = html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i)?.[1] || '';
    const titulo =
      extrairMeta(html, ['og:title', 'twitter:title']) ||
      limparTexto(h1Tag) ||
      limparTexto(tituloTag) ||
      url.hostname;

    const resumo = extrairMeta(html, ['og:description', 'description', 'twitter:description']);
    const siteNome = extrairMeta(html, ['og:site_name']) || url.hostname.replace(/^www\./, '');
    const imagemCapa = resolverUrlRelativa(
      extrairMeta(html, ['og:image', 'twitter:image']),
      urlFinal
    );

    const corpoPrincipal = selecionarCorpoPrincipal(html);
    let blocos = extrairBlocos(corpoPrincipal, urlFinal);

    // Para capas de portais (ex.: ge.globo.com), se <article>/<main> trouxe poucos blocos,
    // amplia a extracao para o <body> completo (sem nav/footer/scripts)
    if (blocos.length < 15) {
      const bodyLimpo = html
        .replace(/<script[\s\S]*?<\/script>/gi, '')
        .replace(/<style[\s\S]*?<\/style>/gi, '')
        .replace(/<noscript[\s\S]*?<\/noscript>/gi, '')
        .replace(/<svg[\s\S]*?<\/svg>/gi, '')
        .replace(/<nav[\s\S]*?<\/nav>/gi, '')
        .replace(/<footer[\s\S]*?<\/footer>/gi, '')
        .replace(/<form[\s\S]*?<\/form>/gi, '')
        .replace(/<!--[\s\S]*?-->/g, '');
      const blocosBody = extrairBlocos(bodyLimpo, urlFinal);
      if (blocosBody.length > blocos.length) {
        blocos = blocosBody;
      }
    }

    // Fallback via JSON-LD articleBody para portais que escondem o corpo via JS
    const paragrafosEncontrados = blocos.filter((b) => b.tipo === 'paragrafo').length;
    if (paragrafosEncontrados < 2) {
      const corpoJsonLd = extrairArtigoJsonLd(html);
      if (corpoJsonLd) {
        const paragrafosLd = corpoJsonLd
          .split(/\n{2,}|\r\n\r\n|(?<=[.!?])\s+(?=[A-ZÁÀÂÃÉÊÍÓÔÕÚÇ])/)
          .map((p) => p.trim())
          .filter((p) => p.length > 35)
          .slice(0, 40)
          .map((texto) => ({ tipo: 'paragrafo', texto }));

        if (paragrafosLd.length > 0) {
          blocos = [...paragrafosLd, ...blocos.filter((b) => b.tipo === 'link').slice(0, 15)];
        }
      }
    }

    if (blocos.length === 0 && !resumo) {
      throw new ErroLeitura(
        'A página não possui texto público extraível (pode exigir login ou bloqueio anti-bot).',
        422
      );
    }

    const totalPalavras = blocos
      .filter((b) => b.tipo !== 'imagem')
      .reduce((acc, b) => acc + b.texto.split(/\s+/).length, 0);
    const minutosLeitura = Math.max(1, Math.round(totalPalavras / 210));

    return {
      urlOriginal: urlFinal,
      dominio: url.hostname.replace(/^www\./, ''),
      siteNome,
      titulo,
      resumo,
      imagemCapa,
      minutosLeitura,
      blocos,
      extraidoEm: new Date().toISOString(),
    };
  } catch (err) {
    if (err instanceof ErroLeitura) throw err;
    if (err?.name === 'AbortError') {
      throw new ErroLeitura('Tempo esgotado ao carregar a página de destino.', 504);
    }
    throw new ErroLeitura(
      'Não foi possível acessar a página informada. Verifique o endereço ou tente o Modo Embed.',
      502
    );
  } finally {
    clearTimeout(timer);
  }
}
