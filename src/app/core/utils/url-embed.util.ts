import { ResultadoUrl } from '../models/camuflagem.model';

function extrairIdYoutube(parsed: URL): string | null {
  const host = parsed.hostname.replace(/^www\./, '').toLowerCase();

  if (host === 'youtu.be') {
    const id = parsed.pathname.split('/').filter(Boolean)[0];
    return id && id.length >= 10 ? id : null;
  }

  if (host === 'youtube.com' || host === 'm.youtube.com' || host === 'music.youtube.com') {
    if (parsed.pathname === '/watch') {
      return parsed.searchParams.get('v');
    }
    const shortsMatch = parsed.pathname.match(/^\/(?:shorts|embed|live)\/([^/?#]+)/);
    if (shortsMatch?.[1]) {
      return shortsMatch[1];
    }
  }

  return null;
}

function extrairIdVimeo(parsed: URL): string | null {
  const host = parsed.hostname.replace(/^www\./, '').toLowerCase();
  if (host === 'vimeo.com') {
    const match = parsed.pathname.match(/^\/(\d+)/);
    return match?.[1] ?? null;
  }
  return null;
}

function extrairCanalTwitch(parsed: URL): string | null {
  const host = parsed.hostname.replace(/^www\./, '').toLowerCase();
  if (host === 'twitch.tv' || host === 'm.twitch.tv') {
    const partes = parsed.pathname.split('/').filter(Boolean);
    if (partes.length === 1 && !['directory', 'videos', 'downloads'].includes(partes[0])) {
      return partes[0];
    }
  }
  return null;
}

function extrairEmbedSpotify(parsed: URL): string | null {
  const host = parsed.hostname.replace(/^www\./, '').toLowerCase();
  if (host === 'open.spotify.com') {
    const match = parsed.pathname.match(/^\/(track|album|playlist|episode|show)\/([^/?#]+)/);
    if (match) {
      return `https://open.spotify.com/embed/${match[1]}/${match[2]}?utm_source=generator`;
    }
  }
  return null;
}

function extrairEmbedCodepen(parsed: URL): string | null {
  const host = parsed.hostname.replace(/^www\./, '').toLowerCase();
  if (host === 'codepen.io') {
    const match = parsed.pathname.match(/^\/([^/]+)\/pen\/([^/?#]+)/);
    if (match) {
      return `https://codepen.io/${match[1]}/embed/${match[2]}?default-tab=result`;
    }
  }
  return null;
}

// Sites testados que permitem abertura direta em <iframe>
const DOMINIOS_EMBED_DIRETO = [
  'g1.globo.com',
  'cnnbrasil.com.br',
  'tecmundo.com.br',
  'wikipedia.org',
  'codepen.io',
  'stackblitz.com',
  'codesandbox.io',
  'excalidraw.com',
  'openstreetmap.org',
  'archive.org',
  'vercel.app',
  'runasp.net',
  'tryasp.net',
  'github.io',
  'rogerfr.dev',
];

// Sites conhecidos que enviam X-Frame-Options / CSP frame-ancestors bloqueando <iframe>
const DOMINIOS_BLOQUEIAM_IFRAME = [
  'ge.globo.com',
  'uol.com.br',
  'tabnews.com.br',
  'dev.to',
  'github.com',
  'reddit.com',
  'stackoverflow.com',
  'mercadolivre.com.br',
  'instagram.com',
  'x.com',
  'twitter.com',
  'linkedin.com',
  'facebook.com',
  'whatsapp.com',
  'google.com',
];

function casaDominio(dominio: string, lista: string[]): boolean {
  return lista.some((d) => dominio === d || dominio.endsWith(`.${d}`));
}

function ehDominioBuscador(dominio: string): boolean {
  return (
    dominio === 'google.com' ||
    dominio === 'google.com.br' ||
    dominio.endsWith('.google.com') ||
    dominio.endsWith('.google.com.br') ||
    dominio === 'bing.com' ||
    dominio === 'duckduckgo.com'
  );
}

function pareceUrlOuDominio(texto: string): boolean {
  if (/^https?:\/\//i.test(texto)) return true;
  if (/\s/.test(texto)) return false;
  return /^[a-z0-9.-]+\.[a-z]{2,}(\/.*)?$/i.test(texto);
}

export function normalizarEResolverUrl(
  entradaBruta: string,
  hostAtual = 'localhost'
): ResultadoUrl | null {
  let texto = entradaBruta.trim();
  if (!texto) return null;

  if (/^(javascript|data|vbscript|file):/i.test(texto)) {
    return null;
  }

  // Se o usuario digitou um termo livre (ex: "angular 22" ou "tabela brasileirao"), abre na Pesquisa Web
  if (!pareceUrlOuDominio(texto)) {
    return {
      urlOriginal: `https://www.google.com/search?q=${encodeURIComponent(texto)}`,
      urlEmbed: '',
      dominio: 'pesquisa.web',
      provedor: 'Pesquisa Web Camuflada',
      embedOficial: false,
      bloqueiaEmbed: true,
      modoSugerido: 'busca',
      consultaBusca: texto,
    };
  }

  if (!/^https?:\/\//i.test(texto)) {
    texto = `https://${texto}`;
  }

  let parsed: URL;
  try {
    parsed = new URL(texto);
  } catch {
    return null;
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return null;
  }

  const dominio = parsed.hostname.replace(/^www\./, '').toLowerCase();

  const youtubeId = extrairIdYoutube(parsed);
  if (youtubeId) {
    return {
      urlOriginal: parsed.href,
      urlEmbed: `https://www.youtube.com/embed/${youtubeId}?rel=0&enablejsapi=1`,
      dominio,
      provedor: 'YouTube (Embed Oficial)',
      embedOficial: true,
      bloqueiaEmbed: false,
      modoSugerido: 'embed',
    };
  }

  // Home ou busca do YouTube (ex.: youtube.com ou youtube.com/results?search_query=...)
  if (dominio === 'youtube.com' || dominio === 'm.youtube.com' || dominio === 'music.youtube.com') {
    const termoBusca = parsed.searchParams.get('search_query')?.trim() || '';
    return {
      urlOriginal: parsed.href,
      urlEmbed: parsed.href,
      dominio,
      provedor: 'YouTube (Busca Camuflada)',
      embedOficial: false,
      bloqueiaEmbed: true,
      modoSugerido: 'youtube',
      consultaYoutube: termoBusca,
    };
  }

  // Buscadores web (Google, Bing, DuckDuckGo) -> Pesquisa Web Camuflada integrada
  if (ehDominioBuscador(dominio)) {
    const termoBusca = parsed.searchParams.get('q')?.trim() || '';
    return {
      urlOriginal: parsed.href,
      urlEmbed: parsed.href,
      dominio,
      provedor: 'Pesquisa Web Camuflada',
      embedOficial: false,
      bloqueiaEmbed: true,
      modoSugerido: 'busca',
      consultaBusca: termoBusca,
    };
  }

  const vimeoId = extrairIdVimeo(parsed);
  if (vimeoId) {
    return {
      urlOriginal: parsed.href,
      urlEmbed: `https://player.vimeo.com/video/${vimeoId}`,
      dominio,
      provedor: 'Vimeo (Embed Oficial)',
      embedOficial: true,
      bloqueiaEmbed: false,
      modoSugerido: 'embed',
    };
  }

  const canalTwitch = extrairCanalTwitch(parsed);
  if (canalTwitch) {
    return {
      urlOriginal: parsed.href,
      urlEmbed: `https://player.twitch.tv/?channel=${encodeURIComponent(canalTwitch)}&parent=${encodeURIComponent(hostAtual)}`,
      dominio,
      provedor: 'Twitch (Embed Oficial)',
      embedOficial: true,
      bloqueiaEmbed: false,
      modoSugerido: 'embed',
    };
  }

  const spotifyEmbed = extrairEmbedSpotify(parsed);
  if (spotifyEmbed) {
    return {
      urlOriginal: parsed.href,
      urlEmbed: spotifyEmbed,
      dominio,
      provedor: 'Spotify (Embed Oficial)',
      embedOficial: true,
      bloqueiaEmbed: false,
      modoSugerido: 'embed',
    };
  }

  const codepenEmbed = extrairEmbedCodepen(parsed);
  if (codepenEmbed) {
    return {
      urlOriginal: parsed.href,
      urlEmbed: codepenEmbed,
      dominio,
      provedor: 'CodePen (Embed Oficial)',
      embedOficial: true,
      bloqueiaEmbed: false,
      modoSugerido: 'embed',
    };
  }

  const prefereEmbed = casaDominio(dominio, DOMINIOS_EMBED_DIRETO);
  const bloqueiaEmbed = !prefereEmbed && casaDominio(dominio, DOMINIOS_BLOQUEIAM_IFRAME);

  return {
    urlOriginal: parsed.href,
    urlEmbed: parsed.href,
    dominio,
    provedor: prefereEmbed
      ? 'Página Web (Iframe)'
      : bloqueiaEmbed
        ? 'Site bloqueia Iframe (Modo Leitura)'
        : 'Artigo / Site Web',
    embedOficial: prefereEmbed,
    bloqueiaEmbed,
    modoSugerido: prefereEmbed ? 'embed' : 'leitura',
  };
}
