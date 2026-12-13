import { extrairArtigoWeb } from '../server/leitura.mjs';

export default async function handler(req, res) {
  const urlDestino = typeof req.query?.url === 'string' ? req.query.url : '';

  if (!urlDestino) {
    return res.status(400).json({ erro: 'Informe o parâmetro "url" da página.' });
  }

  try {
    const artigo = await extrairArtigoWeb(urlDestino);
    res.setHeader('Cache-Control', 'no-store');
    return res.status(200).json(artigo);
  } catch (err) {
    const status = err?.statusCode || 500;
    return res.status(status).json({
      erro: err?.message || 'Não foi possível extrair o conteúdo da página.',
    });
  }
}
