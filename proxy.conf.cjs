const path = require('node:path');
const { pathToFileURL } = require('node:url');

let moduloLeituraPromise = null;
let moduloYoutubePromise = null;
let moduloBuscaPromise = null;

function carregarModulo(arquivo, cacheAtual, definirCache) {
  if (!cacheAtual) {
    const caminho = pathToFileURL(path.join(__dirname, 'server', arquivo)).href;
    const promessa = import(caminho);
    definirCache(promessa);
    return promessa;
  }
  return cacheAtual;
}

module.exports = {
  '/api/leitura': {
    target: 'http://localhost:4210',
    secure: false,
    bypass: async (req, res) => {
      if (!req.url || !req.url.startsWith('/api/leitura')) {
        return req.url;
      }

      try {
        const parsed = new URL(req.url, 'http://localhost');
        const urlDestino = parsed.searchParams.get('url') || '';

        if (!urlDestino) {
          res.statusCode = 400;
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.end(JSON.stringify({ erro: 'Informe o parâmetro "url" da página.' }));
          return false;
        }

        const { extrairArtigoWeb } = await carregarModulo(
          'leitura.mjs',
          moduloLeituraPromise,
          (p) => (moduloLeituraPromise = p)
        );
        const artigo = await extrairArtigoWeb(urlDestino);

        res.statusCode = 200;
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.setHeader('Cache-Control', 'no-store');
        res.end(JSON.stringify(artigo));
        return false;
      } catch (err) {
        res.statusCode = err?.statusCode || 500;
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.end(
          JSON.stringify({
            erro: err?.message || 'Não foi possível extrair o conteúdo da página.',
          })
        );
        return false;
      }
    },
  },
  '/api/youtube': {
    target: 'http://localhost:4210',
    secure: false,
    bypass: async (req, res) => {
      if (!req.url || !req.url.startsWith('/api/youtube')) {
        return req.url;
      }

      try {
        const parsed = new URL(req.url, 'http://localhost');
        const consulta = parsed.searchParams.get('q') || '';

        const { buscarVideosYoutube } = await carregarModulo(
          'youtube.mjs',
          moduloYoutubePromise,
          (p) => (moduloYoutubePromise = p)
        );
        const dados = await buscarVideosYoutube(consulta);

        res.statusCode = 200;
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.setHeader('Cache-Control', 'no-store');
        res.end(JSON.stringify(dados));
        return false;
      } catch (err) {
        res.statusCode = err?.statusCode || 500;
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.end(
          JSON.stringify({
            erro: err?.message || 'Não foi possível buscar vídeos no YouTube.',
          })
        );
        return false;
      }
    },
  },
  '/api/busca': {
    target: 'http://localhost:4210',
    secure: false,
    bypass: async (req, res) => {
      if (!req.url || !req.url.startsWith('/api/busca')) {
        return req.url;
      }

      try {
        const parsed = new URL(req.url, 'http://localhost');
        const consulta = parsed.searchParams.get('q') || '';

        const { buscarNaWeb } = await carregarModulo(
          'busca.mjs',
          moduloBuscaPromise,
          (p) => (moduloBuscaPromise = p)
        );
        const dados = await buscarNaWeb(consulta);

        res.statusCode = 200;
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.setHeader('Cache-Control', 'no-store');
        res.end(JSON.stringify(dados));
        return false;
      } catch (err) {
        res.statusCode = err?.statusCode || 500;
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.end(
          JSON.stringify({
            erro: err?.message || 'Não foi possível realizar a pesquisa web.',
          })
        );
        return false;
      }
    },
  },
};
