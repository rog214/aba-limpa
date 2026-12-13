export type TipoSkin = 'ide' | 'planilha' | 'documento';

export type ModoExibicao = 'embed' | 'leitura' | 'youtube' | 'busca';

export type TamanhoEmbed = 'compacto' | 'medio' | 'expandido' | 'livre';

export interface ConfiguracaoSkin {
  id: TipoSkin;
  nome: string;
  rotuloCurto: string;
  tituloAba: string;
  arquivoFalso: string;
  faviconSvg: string;
}

export interface ResultadoUrl {
  urlOriginal: string;
  urlEmbed: string;
  dominio: string;
  provedor: string;
  embedOficial: boolean;
  bloqueiaEmbed: boolean;
  modoSugerido: ModoExibicao;
  consultaYoutube?: string;
  consultaBusca?: string;
}

export interface ItemBuscaWeb {
  titulo: string;
  url: string;
  dominio: string;
  descricao: string;
}

export interface ResultadoBuscaWeb {
  consulta: string;
  resultados: ItemBuscaWeb[];
}

export interface VideoYoutubeItem {
  id: string;
  titulo: string;
  canal: string;
  duracao: string;
  visualizacoes: string;
  thumbnail: string;
  url: string;
}

export interface ResultadoBuscaYoutube {
  consulta: string;
  videos: VideoYoutubeItem[];
}

export interface BlocoArtigo {
  tipo: 'subtitulo' | 'paragrafo' | 'citacao' | 'lista' | 'codigo' | 'imagem' | 'link';
  texto: string;
  url?: string;
}

export interface ArtigoExtraido {
  urlOriginal: string;
  dominio: string;
  siteNome: string;
  titulo: string;
  resumo: string;
  imagemCapa: string;
  minutosLeitura: number;
  blocos: BlocoArtigo[];
  extraidoEm: string;
}

export interface ItemHistorico {
  url: string;
  titulo: string;
  modo: ModoExibicao;
  acessadoEm: string;
}

export interface ArquivoIde {
  id: string;
  nome: string;
  badge: string;
  conteudo: string;
}

export interface AbaPlanilha {
  id: string;
  nome: string;
  colunas: string[];
  linhas: string[][];
}

export interface PaginaWiki {
  id: string;
  titulo: string;
  meta: string;
  conteudo: string;
}
