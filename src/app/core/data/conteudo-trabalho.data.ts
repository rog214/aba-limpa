import {
  AbaPlanilha,
  ArquivoIde,
  ArtigoExtraido,
  PaginaWiki,
} from '../models/camuflagem.model';

export function criarArquivosIdeIniciais(): ArquivoIde[] {
  return [
    {
      id: 'pedido-service',
      nome: 'PedidoService.cs',
      badge: 'C#',
      conteudo: `using System.Collections.Generic;
using System.Threading;
using System.Threading.Tasks;

namespace Corporativo.Faturamento.Aplicacao.Servicos;

// Consolidação assíncrona de lotes fiscais com controle de idempotência
public sealed class PedidoService(IPedidoRepository repositorio, IRelogioSistema relogio)
{
    public async Task<ResumoLoteDto> ProcessarPendentesAsync(Guid empresaId, CancellationToken ct)
    {
        var pendentes = await repositorio.ListarPendentesPorEmpresaAsync(empresaId, limite: 250, ct);
        if (pendentes.Count == 0)
            return ResumoLoteDto.Vazio(relogio.AgoraUtc);

        var aprovados = new List<Guid>(pendentes.Count);
        foreach (var pedido in pendentes)
        {
            if (!pedido.PossuiPendenciaTributaria())
                aprovados.Add(pedido.Id);
        }

        await repositorio.MarcarComoFaturadosEmLoteAsync(aprovados, relogio.AgoraUtc, ct);
        return new ResumoLoteDto(pendentes.Count, aprovados.Count, relogio.AgoraUtc);
    }
}`,
    },
    {
      id: 'pedido-repository',
      nome: 'PedidoRepository.cs',
      badge: 'C#',
      conteudo: `using Microsoft.EntityFrameworkCore;

namespace Corporativo.Faturamento.Infraestrutura.Repositorios;

public sealed class PedidoRepository(AppDbContext contexto) : IPedidoRepository
{
    public Task<List<Pedido>> ListarPendentesPorEmpresaAsync(
        Guid empresaId,
        int limite,
        CancellationToken ct)
    {
        return contexto.Pedidos
            .AsNoTracking()
            .Where(p => p.EmpresaId == empresaId && p.Status == StatusPedido.Pendente)
            .OrderBy(p => p.CriadoEmUtc)
            .Take(limite)
            .ToListAsync(ct);
    }

    public Task<int> MarcarComoFaturadosEmLoteAsync(
        IReadOnlyCollection<Guid> ids,
        DateTime processadoEmUtc,
        CancellationToken ct)
    {
        return contexto.Pedidos
            .Where(p => ids.Contains(p.Id))
            .ExecuteUpdateAsync(
                s => s.SetProperty(p => p.Status, StatusPedido.Faturado)
                      .SetProperty(p => p.ProcessadoEmUtc, processadoEmUtc),
                ct);
    }
}`,
    },
    {
      id: 'faturamento-worker',
      nome: 'FaturamentoWorker.cs',
      badge: 'C#',
      conteudo: `using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;

namespace Corporativo.Faturamento.Worker;

public sealed class FaturamentoWorker(
    IServiceScopeFactory scopeFactory,
    ILogger<FaturamentoWorker> logger) : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        using var timer = new PeriodicTimer(TimeSpan.FromMinutes(5));
        while (await timer.WaitForNextTickAsync(stoppingToken))
        {
            using var scope = scopeFactory.CreateScope();
            var servico = scope.ServiceProvider.GetRequiredService<IPedidoService>();
            var resumo = await servico.ProcessarPendentesAsync(Guid.Empty, stoppingToken);

            logger.LogInformation(
                "Lote concluído: {Aprovados}/{Total} pedidos faturados.",
                resumo.Aprovados,
                resumo.TotalAnalisado);
        }
    }
}`,
    },
    {
      id: 'consulta-lote',
      nome: 'consulta-lote.sql',
      badge: 'SQL',
      conteudo: `-- Análise de volumetria e tempo médio de faturamento por filial (Oracle / PostgreSQL)
SELECT
    f.codigo_filial,
    COUNT(p.id) AS total_pedidos,
    ROUND(AVG(p.tempo_processamento_ms), 2) AS media_ms,
    MAX(p.criado_em_utc) AS ultimo_lote
FROM tb_pedidos p
INNER JOIN tb_filiais f ON f.id = p.filial_id
WHERE p.status = 'FATURADO'
  AND p.criado_em_utc >= CURRENT_TIMESTAMP - INTERVAL '7' DAY
GROUP BY f.codigo_filial
ORDER BY total_pedidos DESC;`,
    },
    {
      id: 'relatorio-q4',
      nome: 'relatorio-q4.md',
      badge: 'MD',
      conteudo: `# Relatório de Estabilidade — Q4

## Resumo Executivo
- Disponibilidade das APIs de faturamento: **99,97%**
- Redução média de latência P95 após ajuste de índices: **-42%**
- Cobertura de testes de integração críticos: **91%**

## Próximas Entregas
1. Migração dos workers de conciliação para .NET 10.
2. Padronização dos componentes standalone em Angular 22.
3. Monitoramento preventivo de filas mortas via alertas automatizados.`,
    },
  ];
}

export function criarAbasPlanilhaIniciais(): AbaPlanilha[] {
  return [
    {
      id: 'consolidado',
      nome: 'Consolidado_Q4',
      colunas: ['A · Código', 'B · Módulo', 'C · Equipe', 'D · Latência P95', 'E · Variação', 'F · Status'],
      linhas: [
        ['ERP-104', 'Faturamento em Lote', 'Engenharia Core', '118 ms', '-24%', 'Estável'],
        ['ERP-112', 'Conciliação Bancária', 'Squad Financeiro', '204 ms', '-11%', 'Estável'],
        ['ERP-119', 'Emissão NF-e Assíncrona', 'Fiscal & Tributário', '165 ms', '-31%', 'Otimizado'],
        ['ERP-127', 'Indexação Oracle PL/SQL', 'Dados & Performance', '42 ms', '-58%', 'Otimizado'],
        ['ERP-133', 'Gateway OAuth 2.0', 'Plataforma', '29 ms', '-8%', 'Estável'],
        ['ERP-141', 'Importador CSV / Webhooks', 'Integrações', '312 ms', '-15%', 'Em Revisão'],
        ['ERP-148', 'Painel Gerencial Angular', 'Frontend Core', '84 ms', '-19%', 'Estável'],
        ['ERP-155', 'Relatório Contábil Q4', 'BI Corporativo', '190 ms', '-12%', 'Aprovado'],
      ],
    },
    {
      id: 'metricas',
      nome: 'Metricas_SLA',
      colunas: ['A · Serviço', 'B · Uptime', 'C · Req/min', 'D · Erros 5xx', 'E · Alvo SLA', 'F · Parecer'],
      linhas: [
        ['API Pedidos .NET 10', '99,98%', '4.820', '0,01%', '99,95%', 'Dentro da meta'],
        ['Worker Faturamento', '99,96%', '1.240', '0,02%', '99,90%', 'Dentro da meta'],
        ['Serviço Auth / Refresh', '99,99%', '6.110', '0,00%', '99,95%', 'Dentro da meta'],
        ['Portal Angular 22', '99,97%', '8.450', '0,01%', '99,90%', 'Dentro da meta'],
        ['Cluster Oracle / PG', '99,99%', '12.300', '0,00%', '99,95%', 'Dentro da meta'],
      ],
    },
    {
      id: 'notas',
      nome: 'Notas',
      colunas: ['A · Data', 'B · Tópico', 'C · Anotação / Observação', 'D · Prioridade'],
      linhas: [
        ['Hoje', 'Sprint atual', 'Revisar índices da tabela de lançamentos contábeis.', 'Alta'],
        ['Hoje', 'Deploy', 'Validar variável de ambiente de produção antes da janela.', 'Média'],
        ['', '', '', ''],
        ['', '', '', ''],
        ['', '', '', ''],
        ['', '', '', ''],
      ],
    },
  ];
}

export function criarPaginasWikiIniciais(): PaginaWiki[] {
  return [
    {
      id: 'rfc-042',
      titulo: 'RFC-042 · Otimização de Processamento em Lote',
      meta: 'Engenharia de Plataforma · Status: Aprovado · Atualizado hoje',
      conteudo: `Esta especificação descreve a refatoração das rotinas de faturamento assíncrono em .NET 10 para reduzir gargalos de I/O em janelas de alta volumetria, mantendo idempotência estrita e rastreabilidade por lote.

Resultados observados em homologação:
• Redução de 58% na latência P95 das consultas críticas com índices compostos.
• Isolamento completo das operações de banco na camada de repositórios.
• Zero regressões nos testes integrados após adoção de processamento paginado.

Anotações da revisão:
- Confirmar janela de manutenção com o time de infraestrutura na sexta-feira.`,
    },
    {
      id: 'arquitetura-api',
      titulo: 'Arquitetura API .NET 10 & Camadas',
      meta: 'Padrão Corporativo · Backend Core · v2.4',
      conteudo: `Fluxo obrigatório para todos os novos endpoints:
Requisição HTTP -> Controller -> Service (regras de negócio) -> Repository (acesso a banco) -> Retorno DTO.

Diretrizes:
• Controllers não devem injetar DbContext diretamente.
• Repositories executam exclusivamente operações de consulta e persistência.
• Autenticação com JWT de curta duração (15 min) + Refresh Token rotativo em cookie HttpOnly.`,
    },
    {
      id: 'runbook-oracle',
      titulo: 'Runbook · Contingência Oracle & PostgreSQL',
      meta: 'DBA & Performance · Procedimento Operacional',
      conteudo: `Passo a passo em caso de aumento súbito de latência (> 500ms P95):
1. Verificar sessões bloqueantes e planos de execução ativos.
2. Conferir fila do FaturamentoWorker e pausar reprocessamento paralelo se necessário.
3. Validar uso de índices em consultas com filtro por data e empresa_id.
4. Acionar escala de plantão apenas se a saturação persistir por mais de 10 minutos.`,
    },
    {
      id: 'checklist-deploy',
      titulo: 'Checklist de Deploy Q4',
      meta: 'Release Management · Produção',
      conteudo: `[x] Build de produção Angular 22 sem warnings.
[x] Testes unitários e de integração aprovados na pipeline.
[x] Backup validado antes da aplicação das migrations.
[ ] Smoke test pós-deploy nos endpoints críticos de autenticação e faturamento.
[ ] Comunicação de conclusão no canal de releases.`,
    },
    {
      id: 'ata-sprint',
      titulo: 'Ata · Revisão de Sprint',
      meta: 'Product & Engineering · Reunião Semanal',
      conteudo: `Participantes: Engenharia Full Stack, QA e Produto.

Decisões tomadas:
• Priorizar a conclusão da refatoração do módulo fiscal na próxima sprint.
• Reduzir o tempo de build do frontend removendo fontes e estilos não utilizados.
• Documentar novos padrões de testes automatizados com Vitest e xUnit.`,
    },
  ];
}

export const ARTIGO_DEMO: ArtigoExtraido = {
  urlOriginal: 'https://pt.wikipedia.org/wiki/Arquitetura_de_software',
  dominio: 'pt.wikipedia.org',
  siteNome: 'Modo Demo · Artigo Camuflado',
  titulo: 'Como funciona o Modo Leitura Camuflada no ToTrabalhando',
  resumo:
    'Exemplo interativo mostrando como qualquer notícia, portal (como GE, UOL, TabNews) ou artigo público é convertido automaticamente na estética do seu ambiente de trabalho.',
  imagemCapa: '',
  minutosLeitura: 2,
  extraidoEm: new Date().toISOString(),
  blocos: [
    {
      tipo: 'paragrafo',
      texto:
        'Quando você cola a URL de um site que bloqueia iframe (como GE, UOL, TabNews ou Dev.to), o ToTrabalhando extrai o conteúdo textual e as manchetes clicáveis via /api/leitura e renderiza tudo disfarçado na skin escolhida.',
    },
    {
      tipo: 'subtitulo',
      texto: '1. Interatividade real nas 3 skins',
    },
    {
      tipo: 'paragrafo',
      texto:
        'Você pode clicar nos arquivos da IDE (PedidoService.cs, consulta-lote.sql...), nas abas da Planilha ou nas páginas da Wiki — e até digitar/editar o texto em tempo real para parecer ainda mais natural.',
    },
    {
      tipo: 'subtitulo',
      texto: '2. Redimensionamento livre + Modo Foco (ESC × 2)',
    },
    {
      tipo: 'lista',
      texto: 'No Modo Embed (YouTube, G1, CNN, TecMundo, Wikipedia), arraste as bordas ou o canto inferior direito da janela para deixar exatamente do tamanho que quiser.',
    },
    {
      tipo: 'lista',
      texto: 'Pressione ESC duas vezes rapidamente para alternar instantaneamente para o arquivo/planilha/documento de trabalho.',
    },
    {
      tipo: 'citacao',
      texto: 'Dica: clique em qualquer link de manchete extraído de portais como GE ou UOL para abrir a matéria inteira sem sair do Modo Leitura.',
    },
  ],
};

export const URL_VIDEO_DEMO = 'https://www.youtube.com/watch?v=lTRiuFIWV54';
