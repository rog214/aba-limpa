import { buscarNaWeb } from '../server/busca.mjs';

export default async function handler(req, res) {
  const consulta = typeof req.query?.q === 'string' ? req.query.q : '';

  try {
    const dados = await buscarNaWeb(consulta);
    res.setHeader('Cache-Control', 'no-store');
    return res.status(200).json(dados);
  } catch (err) {
    const status = err?.statusCode || 500;
    return res.status(status).json({
      erro: err?.message || 'Não foi possível realizar a pesquisa web.',
    });
  }
}
