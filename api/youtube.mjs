import { buscarVideosYoutube } from '../server/youtube.mjs';

export default async function handler(req, res) {
  const consulta = typeof req.query?.q === 'string' ? req.query.q : '';

  try {
    const resultado = await buscarVideosYoutube(consulta);
    res.setHeader('Cache-Control', 'no-store');
    return res.status(200).json(resultado);
  } catch (err) {
    const status = err?.statusCode || 500;
    return res.status(status).json({
      erro: err?.message || 'Não foi possível buscar vídeos no YouTube.',
    });
  }
}
