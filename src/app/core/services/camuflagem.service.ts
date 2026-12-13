import { Injectable, inject } from '@angular/core';
import { DOCUMENT } from '@angular/common';
import { Title } from '@angular/platform-browser';
import { ConfiguracaoSkin, TipoSkin } from '../models/camuflagem.model';

export const CONFIGURACOES_SKIN: Record<TipoSkin, ConfiguracaoSkin> = {
  ide: {
    id: 'ide',
    nome: 'IDE / Código',
    rotuloCurto: 'IDE',
    tituloAba: 'PedidoService.cs — Workspace IDE',
    arquivoFalso: 'PedidoService.cs',
    faviconSvg:
      "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect width='32' height='32' rx='6' fill='%23007ACC'/%3E%3Cpath d='M9 11l5 5-5 5M16 21h7' stroke='%23fff' stroke-width='2.6' stroke-linecap='round' stroke-linejoin='round' fill='none'/%3E%3C/svg%3E",
  },
  planilha: {
    id: 'planilha',
    nome: 'Planilha Q4',
    rotuloCurto: 'Planilha',
    tituloAba: 'Consolidado_Q4_2026.xlsx — Planilhas',
    arquivoFalso: 'Consolidado_Q4_2026.xlsx',
    faviconSvg:
      "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect width='32' height='32' rx='6' fill='%23107C41'/%3E%3Cpath d='M8 10h16M8 16h16M8 22h16M14 10v12' stroke='%23fff' stroke-width='2.2' fill='none'/%3E%3C/svg%3E",
  },
  documento: {
    id: 'documento',
    nome: 'Wiki / Docs',
    rotuloCurto: 'Docs',
    tituloAba: 'RFC-042 Arquitetura — Wiki Interna',
    arquivoFalso: 'RFC-042-Arquitetura.md',
    faviconSvg:
      "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect width='32' height='32' rx='6' fill='%232563EB'/%3E%3Cpath d='M9 11h14M9 16h14M9 21h9' stroke='%23fff' stroke-width='2.4' stroke-linecap='round' fill='none'/%3E%3C/svg%3E",
  },
};

@Injectable({ providedIn: 'root' })
export class CamuflagemService {
  private readonly title = inject(Title);
  private readonly document = inject(DOCUMENT);

  aplicarIdentidadeAba(skin: TipoSkin): void {
    const config = CONFIGURACOES_SKIN[skin];
    this.title.setTitle(config.tituloAba);

    let link = this.document.querySelector<HTMLLinkElement>('#favicon-dinamico');
    if (!link) {
      link = this.document.createElement('link');
      link.id = 'favicon-dinamico';
      link.rel = 'icon';
      link.type = 'image/svg+xml';
      this.document.head.appendChild(link);
    }
    link.href = config.faviconSvg;
  }
}
