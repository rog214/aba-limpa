import {
  Component,
  ChangeDetectionStrategy,
  ElementRef,
  HostListener,
  OnInit,
  ViewChild,
  computed,
  inject,
  signal,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';

import {
  AbaPlanilha,
  ArquivoIde,
  ArtigoExtraido,
  ItemBuscaWeb,
  ItemHistorico,
  ModoExibicao,
  PaginaWiki,
  ResultadoUrl,
  TamanhoEmbed,
  TipoSkin,
  VideoYoutubeItem,
} from './core/models/camuflagem.model';
import { normalizarEResolverUrl } from './core/utils/url-embed.util';
import { LeituraService } from './core/services/leitura.service';
import { YoutubeService } from './core/services/youtube.service';
import { BuscaService } from './core/services/busca.service';
import { CONFIGURACOES_SKIN, CamuflagemService } from './core/services/camuflagem.service';
import {
  ARTIGO_DEMO,
  URL_VIDEO_DEMO,
  criarAbasPlanilhaIniciais,
  criarArquivosIdeIniciais,
  criarPaginasWikiIniciais,
} from './core/data/conteudo-trabalho.data';

type DirecaoResize = 'direita' | 'baixo' | 'canto';

@Component({
  selector: 'app-root',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, FormsModule],
  templateUrl: './app.component.html',
  styleUrl: './app.component.scss',
})
export class AppComponent implements OnInit {
  @ViewChild('iframeCamuflado') iframeRef?: ElementRef<HTMLIFrameElement>;

  private readonly sanitizer = inject(DomSanitizer);
  private readonly leituraService = inject(LeituraService);
  private readonly youtubeService = inject(YoutubeService);
  private readonly buscaService = inject(BuscaService);
  private readonly camuflagemService = inject(CamuflagemService);

  readonly skins = Object.values(CONFIGURACOES_SKIN);

  readonly atalhosRapidos: ReadonlyArray<{
    rotulo: string;
    tag: string;
    acao: 'url' | 'demo-video' | 'demo-artigo';
    url?: string;
  }> = [
    { rotulo: 'Pesquisa Web', tag: 'Busca', acao: 'url', url: 'https://www.google.com/' },
    { rotulo: 'YouTube', tag: 'Busca', acao: 'url', url: 'https://www.youtube.com/' },
    { rotulo: 'Lofi 1h', tag: 'Demo', acao: 'demo-video' },
    { rotulo: 'G1', tag: 'Embed', acao: 'url', url: 'https://g1.globo.com/' },
    { rotulo: 'GE', tag: 'Leitura', acao: 'url', url: 'https://ge.globo.com/' },
    { rotulo: 'TabNews', tag: 'Leitura', acao: 'url', url: 'https://www.tabnews.com.br/' },
    { rotulo: 'Wikipedia', tag: 'Embed', acao: 'url', url: 'https://pt.wikipedia.org/wiki/Arquitetura_de_software' },
    { rotulo: 'Artigo Demo', tag: 'Demo', acao: 'demo-artigo' },
  ];

  // Conteúdos editáveis das 3 skins (persistem durante a sessão em memória)
  readonly arquivosIde = signal<ArquivoIde[]>(criarArquivosIdeIniciais());
  readonly arquivoIdeAtivoId = signal<string>('pedido-service');

  readonly abasPlanilha = signal<AbaPlanilha[]>(criarAbasPlanilhaIniciais());
  readonly abaPlanilhaAtivaId = signal<string>('consolidado');

  readonly paginasWiki = signal<PaginaWiki[]>(criarPaginasWikiIniciais());
  readonly paginaWikiAtivaId = signal<string>('rfc-042');

  // Estado principal do visualizador camuflado
  readonly skinAtiva = signal<TipoSkin>('ide');
  readonly urlEntrada = signal<string>('');
  readonly urlResolvida = signal<ResultadoUrl | null>(null);
  readonly modoAtivo = signal<ModoExibicao>('embed');
  readonly modoPanico = signal<boolean>(false);
  readonly carregando = signal<boolean>(false);
  readonly erroMensagem = signal<string>('');
  readonly artigoAtual = signal<ArtigoExtraido | null>(null);
  readonly opacidadeConteudo = signal<number>(100);
  readonly tamanhoEmbed = signal<TamanhoEmbed>('medio');
  readonly larguraEmbedPx = signal<number>(880);
  readonly alturaEmbedPx = signal<number>(520);
  readonly redimensionando = signal<boolean>(false);
  readonly ocultarImagens = signal<boolean>(false);
  readonly historico = signal<ItemHistorico[]>([]);
  readonly avisoRapido = signal<string>('');
  readonly consultaYoutube = signal<string>('lofi hip hop radio');
  readonly videosYoutube = signal<VideoYoutubeItem[]>([]);
  readonly consultaBusca = signal<string>('');
  readonly resultadosBusca = signal<ItemBuscaWeb[]>([]);
  readonly pilhaVoltar = signal<Array<{ url: string; modo: ModoExibicao; consulta?: string }>>([]);

  private ultimoEscTimestamp = 0;
  private avisoTimer: ReturnType<typeof setTimeout> | null = null;
  private resizeEstado: {
    direcao: DirecaoResize;
    inicioX: number;
    inicioY: number;
    larguraInicial: number;
    alturaInicial: number;
  } | null = null;

  readonly configSkinAtual = computed(() => CONFIGURACOES_SKIN[this.skinAtiva()]);

  readonly arquivoIdeAtual = computed(() => {
    const lista = this.arquivosIde();
    return lista.find((a) => a.id === this.arquivoIdeAtivoId()) ?? lista[0];
  });

  readonly numerosLinhasIde = computed(() => {
    const qtd = Math.max(18, this.arquivoIdeAtual().conteudo.split('\n').length + 2);
    return Array.from({ length: qtd }, (_, i) => i + 1);
  });

  readonly abaPlanilhaAtual = computed(() => {
    const lista = this.abasPlanilha();
    return lista.find((a) => a.id === this.abaPlanilhaAtivaId()) ?? lista[0];
  });

  readonly paginaWikiAtual = computed(() => {
    const lista = this.paginasWiki();
    return lista.find((p) => p.id === this.paginaWikiAtivaId()) ?? lista[0];
  });

  readonly tituloArquivoTopo = computed(() => {
    const skin = this.skinAtiva();
    if (skin === 'ide') return this.arquivoIdeAtual().nome;
    if (skin === 'planilha') return `${this.abaPlanilhaAtual().nome}.xlsx`;
    return this.paginaWikiAtual().titulo;
  });

  readonly textoCampoModoFoco = computed(() => {
    const skin = this.skinAtiva();
    if (skin === 'ide') return `src/Aplicacao/Servicos/${this.arquivoIdeAtual().nome}`;
    if (skin === 'planilha') return '=MEDIA(D2:D9)';
    return `Wiki Interna / ${this.paginaWikiAtual().titulo}`;
  });

  readonly urlSeguraIframe = computed<SafeResourceUrl | null>(() => {
    const resolvida = this.urlResolvida();
    if (!resolvida) return null;
    return this.sanitizer.bypassSecurityTrustResourceUrl(resolvida.urlEmbed);
  });

  readonly temConteudoAtivo = computed(() => {
    return (
      this.urlResolvida() !== null ||
      this.artigoAtual() !== null ||
      this.videosYoutube().length > 0 ||
      this.resultadosBusca().length > 0
    );
  });

  ngOnInit(): void {
    this.camuflagemService.aplicarIdentidadeAba(this.skinAtiva());
  }

  @HostListener('window:keydown', ['$event'])
  aoPressionarTecla(evento: KeyboardEvent): void {
    if (evento.key === 'Escape') {
      const agora = Date.now();
      if (agora - this.ultimoEscTimestamp < 480) {
        this.alternarModoPanico();
        this.ultimoEscTimestamp = 0;
      } else {
        this.ultimoEscTimestamp = agora;
      }
    }
  }

  @HostListener('window:pointermove', ['$event'])
  aoMoverPonteiro(evento: PointerEvent): void {
    if (!this.resizeEstado) return;

    const { direcao, inicioX, inicioY, larguraInicial, alturaInicial } = this.resizeEstado;
    const dx = evento.clientX - inicioX;
    const dy = evento.clientY - inicioY;

    const maxLargura = Math.max(360, window.innerWidth - 60);
    const maxAltura = Math.max(260, window.innerHeight - 130);

    if (direcao === 'direita' || direcao === 'canto') {
      const novaLargura = Math.round(Math.min(maxLargura, Math.max(320, larguraInicial + dx)));
      this.larguraEmbedPx.set(novaLargura);
    }

    if (direcao === 'baixo' || direcao === 'canto') {
      const novaAltura = Math.round(Math.min(maxAltura, Math.max(220, alturaInicial + dy)));
      this.alturaEmbedPx.set(novaAltura);
    }
  }

  @HostListener('window:pointerup')
  aoSoltarPonteiro(): void {
    if (!this.resizeEstado) return;
    this.resizeEstado = null;
    this.redimensionando.set(false);
  }

  iniciarResize(evento: PointerEvent, direcao: DirecaoResize): void {
    evento.preventDefault();
    evento.stopPropagation();

    if (this.tamanhoEmbed() === 'expandido') {
      const alvo = (evento.currentTarget as HTMLElement | null)?.closest('.moldura-embed');
      if (alvo) {
        const rect = alvo.getBoundingClientRect();
        this.larguraEmbedPx.set(Math.round(rect.width));
        this.alturaEmbedPx.set(Math.round(rect.height));
      }
    }

    this.tamanhoEmbed.set('livre');
    this.redimensionando.set(true);
    this.resizeEstado = {
      direcao,
      inicioX: evento.clientX,
      inicioY: evento.clientY,
      larguraInicial: this.larguraEmbedPx(),
      alturaInicial: this.alturaEmbedPx(),
    };
  }

  definirTamanhoEmbed(tamanho: Exclude<TamanhoEmbed, 'livre'>): void {
    this.tamanhoEmbed.set(tamanho);
    if (tamanho === 'compacto') {
      this.larguraEmbedPx.set(520);
      this.alturaEmbedPx.set(330);
    } else if (tamanho === 'medio') {
      this.larguraEmbedPx.set(880);
      this.alturaEmbedPx.set(520);
    }
  }

  selecionarSkin(skin: TipoSkin): void {
    this.skinAtiva.set(skin);
    this.camuflagemService.aplicarIdentidadeAba(skin);
  }

  selecionarArquivoIde(id: string): void {
    this.arquivoIdeAtivoId.set(id);
    this.ativarModoPanico();
  }

  atualizarConteudoIde(novoTexto: string): void {
    const idAtivo = this.arquivoIdeAtual().id;
    this.arquivosIde.update((lista) =>
      lista.map((arq) => (arq.id === idAtivo ? { ...arq, conteudo: novoTexto } : arq))
    );
  }

  selecionarAbaPlanilha(id: string): void {
    this.abaPlanilhaAtivaId.set(id);
    this.ativarModoPanico();
  }

  atualizarCelulaPlanilha(linhaIdx: number, colIdx: number, valor: string): void {
    const idAtivo = this.abaPlanilhaAtual().id;
    this.abasPlanilha.update((abas) =>
      abas.map((aba) => {
        if (aba.id !== idAtivo) return aba;
        const novasLinhas = aba.linhas.map((linha, l) =>
          l === linhaIdx ? linha.map((cel, c) => (c === colIdx ? valor : cel)) : linha
        );
        return { ...aba, linhas: novasLinhas };
      })
    );
  }

  adicionarLinhaPlanilha(): void {
    const idAtivo = this.abaPlanilhaAtual().id;
    this.abasPlanilha.update((abas) =>
      abas.map((aba) => {
        if (aba.id !== idAtivo) return aba;
        const linhaVazia = Array.from({ length: aba.colunas.length }, () => '');
        return { ...aba, linhas: [...aba.linhas, linhaVazia] };
      })
    );
  }

  selecionarPaginaWiki(id: string): void {
    this.paginaWikiAtivaId.set(id);
    this.ativarModoPanico();
  }

  atualizarPaginaWiki(campo: 'titulo' | 'conteudo', valor: string): void {
    const idAtivo = this.paginaWikiAtual().id;
    this.paginasWiki.update((paginas) =>
      paginas.map((pag) => (pag.id === idAtivo ? { ...pag, [campo]: valor } : pag))
    );
  }

  voltarParaConteudoExterno(): void {
    if (!this.temConteudoAtivo()) return;
    this.modoPanico.set(false);
  }

  alternarModoPanico(): void {
    const proximo = !this.modoPanico();
    if (proximo) {
      this.ativarModoPanico();
    } else {
      this.modoPanico.set(false);
    }
    this.mostrarAviso(
      proximo ? 'Modo Foco ativado — vídeo pausado no ponto atual' : 'Visualização restaurada'
    );
  }

  private ativarModoPanico(): void {
    this.modoPanico.set(true);
    this.pausarMidiaEmbed();
  }

  private pausarMidiaEmbed(): void {
    const iframe = this.iframeRef?.nativeElement;
    if (!iframe?.contentWindow) return;
    try {
      // Pausa YouTube (enablejsapi=1) mantendo o tempo exato do vídeo
      iframe.contentWindow.postMessage(
        JSON.stringify({ event: 'command', func: 'pauseVideo', args: [] }),
        'https://www.youtube.com'
      );
      // Pausa Vimeo caso esteja tocando
      iframe.contentWindow.postMessage(
        JSON.stringify({ method: 'pause' }),
        'https://player.vimeo.com'
      );
    } catch {
      // Ignora caso o iframe seja de outra origem sem suporte a postMessage
    }
  }

  alternarOcultarImagens(): void {
    this.ocultarImagens.update((atual) => !atual);
  }

  limparCampo(): void {
    this.urlEntrada.set('');
    this.erroMensagem.set('');
  }

  removerItemHistorico(evento: Event, url: string): void {
    evento.stopPropagation();
    this.historico.update((lista) => lista.filter((item) => item.url !== url));
    this.mostrarAviso('Item removido do histórico');
  }

  limparHistorico(): void {
    this.historico.set([]);
    this.mostrarAviso('Histórico limpo');
  }

  limparSessao(): void {
    this.urlEntrada.set('');
    this.urlResolvida.set(null);
    this.artigoAtual.set(null);
    this.videosYoutube.set([]);
    this.resultadosBusca.set([]);
    this.consultaBusca.set('');
    this.pilhaVoltar.set([]);
    this.erroMensagem.set('');
    this.historico.set([]);
    this.modoPanico.set(false);
    this.mostrarAviso('Sessão e histórico limpos');
  }

  async colarDaAreaTransferencia(): Promise<void> {
    if (!navigator.clipboard?.readText) {
      this.mostrarAviso('Cole o endereço com Ctrl+V no campo');
      return;
    }

    try {
      const texto = (await navigator.clipboard.readText()).trim();
      if (texto) {
        this.urlEntrada.set(texto);
        this.mostrarAviso('Link colado');
      }
    } catch {
      this.mostrarAviso('Permita o acesso ao clipboard ou use Ctrl+V');
    }
  }

  async abrirUrl(modoForcado?: ModoExibicao, salvarNaPilha = false): Promise<void> {
    const entrada = this.urlEntrada().trim();
    const hostAtual = typeof window !== 'undefined' ? window.location.hostname : 'localhost';
    const resolvida = normalizarEResolverUrl(entrada, hostAtual);

    if (!resolvida) {
      this.erroMensagem.set(
        'Informe uma URL válida (ex.: youtube.com, g1.globo.com ou ge.globo.com).'
      );
      return;
    }

    if (salvarNaPilha && this.urlResolvida()) {
      const atual = this.urlResolvida()!;
      this.pilhaVoltar.update((p) => [
        ...p,
        {
          url: atual.urlOriginal,
          modo: this.modoAtivo(),
          consulta:
            this.modoAtivo() === 'youtube'
              ? this.consultaYoutube()
              : this.modoAtivo() === 'busca'
                ? this.consultaBusca()
                : undefined,
        },
      ]);
    } else if (!salvarNaPilha) {
      this.pilhaVoltar.set([]);
    }

    this.erroMensagem.set('');
    this.modoPanico.set(false);
    this.urlResolvida.set(resolvida);

    const modo = modoForcado ?? resolvida.modoSugerido;
    this.modoAtivo.set(modo);

    if (modo === 'embed') {
      this.artigoAtual.set(null);
      this.registrarHistorico(resolvida.urlOriginal, resolvida.provedor, 'embed');
      return;
    }

    if (modo === 'youtube') {
      this.artigoAtual.set(null);
      const termo = resolvida.consultaYoutube || this.consultaYoutube() || 'lofi hip hop radio';
      this.consultaYoutube.set(termo);
      await this.pesquisarYoutube(termo);
      this.registrarHistorico(resolvida.urlOriginal, `YouTube · ${termo}`, 'youtube');
      return;
    }

    if (modo === 'busca') {
      this.artigoAtual.set(null);
      const termo = resolvida.consultaBusca || '';
      this.consultaBusca.set(termo);
      if (termo) {
        await this.pesquisarWeb(termo);
        this.registrarHistorico(resolvida.urlOriginal, `Busca · ${termo}`, 'busca');
      } else {
        this.resultadosBusca.set([]);
      }
      return;
    }

    await this.carregarModoLeitura(resolvida.urlOriginal, resolvida.dominio);
  }

  async pesquisarWeb(termoOpcional?: string): Promise<void> {
    const termo = (termoOpcional ?? this.consultaBusca()).trim();
    if (!termo) return;
    this.consultaBusca.set(termo);
    this.carregando.set(true);
    this.erroMensagem.set('');

    try {
      const res = await this.buscaService.pesquisar(termo);
      this.resultadosBusca.set(res.resultados);
      this.registrarHistorico(
        `https://www.google.com/search?q=${encodeURIComponent(termo)}`,
        `Busca · ${termo}`,
        'busca'
      );
    } catch (erro) {
      this.resultadosBusca.set([]);
      this.erroMensagem.set(
        erro instanceof Error ? erro.message : 'Não foi possível pesquisar na web.'
      );
    } finally {
      this.carregando.set(false);
    }
  }

  async abrirResultadoBusca(item: ItemBuscaWeb): Promise<void> {
    this.urlEntrada.set(item.url);
    await this.abrirUrl(undefined, true);
  }

  async pesquisarYoutube(termoOpcional?: string): Promise<void> {
    const termo = (termoOpcional ?? this.consultaYoutube()).trim() || 'lofi hip hop radio';
    this.consultaYoutube.set(termo);
    this.carregando.set(true);
    this.erroMensagem.set('');

    try {
      const res = await this.youtubeService.buscar(termo);
      this.videosYoutube.set(res.videos);
    } catch (erro) {
      this.videosYoutube.set([]);
      this.erroMensagem.set(
        erro instanceof Error ? erro.message : 'Não foi possível buscar vídeos no YouTube.'
      );
    } finally {
      this.carregando.set(false);
    }
  }

  async abrirVideoDaBusca(video: VideoYoutubeItem): Promise<void> {
    this.urlEntrada.set(video.url);
    await this.abrirUrl('embed', true);
  }

  async abrirLinkArtigo(url?: string): Promise<void> {
    if (!url) return;
    this.urlEntrada.set(url);
    await this.abrirUrl('leitura', true);
  }

  async voltarNavegacao(): Promise<void> {
    const pilha = this.pilhaVoltar();
    if (pilha.length === 0) return;

    const anterior = pilha[pilha.length - 1];
    this.pilhaVoltar.set(pilha.slice(0, -1));
    this.urlEntrada.set(anterior.url);
    if (anterior.consulta) {
      this.consultaYoutube.set(anterior.consulta);
    }

    const hostAtual = typeof window !== 'undefined' ? window.location.hostname : 'localhost';
    const resolvida = normalizarEResolverUrl(anterior.url, hostAtual);
    if (!resolvida) return;

    this.urlResolvida.set(resolvida);
    this.modoAtivo.set(anterior.modo);
    this.modoPanico.set(false);
    this.erroMensagem.set('');

    if (anterior.modo === 'youtube') {
      if (this.videosYoutube().length === 0) {
        await this.pesquisarYoutube(anterior.consulta || this.consultaYoutube());
      }
      return;
    }

    if (anterior.modo === 'busca') {
      if (anterior.consulta) {
        this.consultaBusca.set(anterior.consulta);
        if (this.resultadosBusca().length === 0) {
          await this.pesquisarWeb(anterior.consulta);
        }
      }
      return;
    }

    if (anterior.modo === 'leitura') {
      await this.carregarModoLeitura(resolvida.urlOriginal, resolvida.dominio);
    }
  }

  async alternarModo(modo: ModoExibicao): Promise<void> {
    if (!this.temConteudoAtivo()) return;
    this.modoAtivo.set(modo);
    this.modoPanico.set(false);

    const resolvida = this.urlResolvida();
    if (modo === 'leitura' && resolvida && !this.artigoAtual()) {
      await this.carregarModoLeitura(resolvida.urlOriginal, resolvida.dominio);
    }
  }

  abrirDemoVideo(): void {
    this.urlEntrada.set(URL_VIDEO_DEMO);
    void this.abrirUrl('embed');
  }

  abrirDemoArtigo(): void {
    this.erroMensagem.set('');
    this.modoPanico.set(false);
    this.urlEntrada.set(ARTIGO_DEMO.urlOriginal);
    this.urlResolvida.set(normalizarEResolverUrl(ARTIGO_DEMO.urlOriginal));
    this.modoAtivo.set('leitura');
    this.artigoAtual.set(ARTIGO_DEMO);
    this.registrarHistorico(ARTIGO_DEMO.urlOriginal, ARTIGO_DEMO.titulo, 'leitura');
  }

  acionarAtalho(atalho: { acao: 'url' | 'demo-video' | 'demo-artigo'; url?: string }): void {
    if (atalho.acao === 'demo-video') {
      this.abrirDemoVideo();
      return;
    }
    if (atalho.acao === 'demo-artigo') {
      this.abrirDemoArtigo();
      return;
    }
    if (atalho.url) {
      this.urlEntrada.set(atalho.url);
      void this.abrirUrl();
    }
  }

  abrirItemHistorico(item: ItemHistorico): void {
    this.urlEntrada.set(item.url);
    void this.abrirUrl(item.modo);
  }

  private async carregarModoLeitura(url: string, dominioFallback: string): Promise<void> {
    this.carregando.set(true);
    this.erroMensagem.set('');

    try {
      const artigo = await this.leituraService.carregarArtigo(url);
      this.artigoAtual.set(artigo);
      this.registrarHistorico(artigo.urlOriginal, artigo.titulo || dominioFallback, 'leitura');
    } catch (erro) {
      this.artigoAtual.set(null);
      const mensagem =
        erro instanceof Error
          ? erro.message
          : 'Não foi possível extrair o conteúdo desta página.';
      this.erroMensagem.set(mensagem);
    } finally {
      this.carregando.set(false);
    }
  }

  private registrarHistorico(url: string, titulo: string, modo: ModoExibicao): void {
    const agora = new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
    this.historico.update((lista) => {
      const filtrada = lista.filter((item) => item.url !== url);
      return [{ url, titulo, modo, acessadoEm: agora }, ...filtrada].slice(0, 8);
    });
  }

  private mostrarAviso(texto: string): void {
    this.avisoRapido.set(texto);
    if (this.avisoTimer) clearTimeout(this.avisoTimer);
    this.avisoTimer = setTimeout(() => {
      this.avisoRapido.set('');
    }, 2400);
  }
}
