const path = require('node:path');
const { pathToFileURL } = require('node:url');

let moduloLeituraPromise = null;
let moduloYoutubePromise = null;

function carregarModuloLeitura() {
  if (!moduloLeituraPromise) {
    const caminho = pathToFileURL(path.join(__dirname, 'server', 'leitura.mjs')).href;
    moduloLeituraPromise = import(caminho);
  }
  return moduloLeituraPromise;
}

function carregarModuloYoutube() {
  if (!moduloYoutubePromise) {
    const caminho = pathToFileURL(path.join(__dirname, 'server', 'youtube.mjs')).href;
    moduloYoutubePromise = import(caminho);
  }
  return moduloYoutubePromise;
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

        const { extrairArtigoWeb } = await carregarModuloLeitura();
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

        const { buscarVideosYoutube } = await carregarModuloYoutube();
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
};
