import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { ArtigoExtraido } from '../models/camuflagem.model';

@Injectable({ providedIn: 'root' })
export class LeituraService {
  private readonly http = inject(HttpClient);

  async carregarArtigo(url: string): Promise<ArtigoExtraido> {
    try {
      const endpoint = `/api/leitura?url=${encodeURIComponent(url)}`;
      return await firstValueFrom(this.http.get<ArtigoExtraido>(endpoint));
    } catch (erro) {
      if (erro instanceof HttpErrorResponse) {
        const mensagemServidor =
          typeof erro.error?.erro === 'string'
            ? erro.error.erro
            : `Não foi possível extrair o conteúdo (HTTP ${erro.status || 0}).`;
        throw new Error(mensagemServidor);
      }
      throw new Error('Falha de rede ao tentar extrair o conteúdo da página.');
    }
  }
}
