import { describe, it, expect } from 'vitest';
import { normalizarEResolverUrl } from './url-embed.util';

describe('normalizarEResolverUrl', () => {
  it('converte link padrao do YouTube para embed oficial', () => {
    const res = normalizarEResolverUrl('https://www.youtube.com/watch?v=jfKfPfyJRdk');
    expect(res).not.toBeNull();
    expect(res?.embedOficial).toBe(true);
    expect(res?.bloqueiaEmbed).toBe(false);
    expect(res?.modoSugerido).toBe('embed');
    expect(res?.urlEmbed).toContain('youtube.com/embed/jfKfPfyJRdk');
  });

  it('converte link curto youtu.be e canal Twitch para embed oficial', () => {
    const yt = normalizarEResolverUrl('youtu.be/dQw4w9WgXcQ');
    expect(yt?.urlEmbed).toContain('youtube.com/embed/dQw4w9WgXcQ');

    const tw = normalizarEResolverUrl('https://www.twitch.tv/gaules', 'localhost');
    expect(tw?.urlEmbed).toBe('https://player.twitch.tv/?channel=gaules&parent=localhost');
  });

  it('abre G1 em embed direto e direciona GE para Modo Leitura por CSP', () => {
    const g1 = normalizarEResolverUrl('https://g1.globo.com/');
    expect(g1?.modoSugerido).toBe('embed');
    expect(g1?.bloqueiaEmbed).toBe(false);

    const ge = normalizarEResolverUrl('https://ge.globo.com/');
    expect(ge?.modoSugerido).toBe('leitura');
    expect(ge?.bloqueiaEmbed).toBe(true);
  });

  it('direciona home e busca do YouTube para o buscador camuflado integrado', () => {
    const home = normalizarEResolverUrl('https://www.youtube.com/');
    expect(home?.modoSugerido).toBe('youtube');
    expect(home?.bloqueiaEmbed).toBe(true);

    const busca = normalizarEResolverUrl('https://www.youtube.com/results?search_query=angular+22');
    expect(busca?.modoSugerido).toBe('youtube');
    expect(busca?.consultaYoutube).toBe('angular 22');
  });

  it('direciona Google e termos livres para a Pesquisa Web Camuflada', () => {
    const google = normalizarEResolverUrl('https://www.google.com/');
    expect(google?.modoSugerido).toBe('busca');

    const googleQ = normalizarEResolverUrl('https://www.google.com/search?q=angular+22');
    expect(googleQ?.modoSugerido).toBe('busca');
    expect(googleQ?.consultaBusca).toBe('angular 22');

    const livre = normalizarEResolverUrl('cotacao dolar hoje');
    expect(livre?.modoSugerido).toBe('busca');
    expect(livre?.consultaBusca).toBe('cotacao dolar hoje');
  });

  it('converte Vimeo e Spotify para embed oficial', () => {
    const vimeo = normalizarEResolverUrl('https://vimeo.com/76979871');
    expect(vimeo?.urlEmbed).toBe('https://player.vimeo.com/video/76979871');

    const spotify = normalizarEResolverUrl('https://open.spotify.com/track/4cOdK2wGLETKBW3PvgPWqT');
    expect(spotify?.urlEmbed).toContain('open.spotify.com/embed/track/4cOdK2wGLETKBW3PvgPWqT');
  });

  it('retorna null para entrada vazia ou protocolo invalido', () => {
    expect(normalizarEResolverUrl('')).toBeNull();
    expect(normalizarEResolverUrl('javascript:alert(1)')).toBeNull();
  });
});
