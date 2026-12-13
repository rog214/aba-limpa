import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { ResultadoBuscaWeb } from '../models/camuflagem.model';

@Injectable({ providedIn: 'root' })
export class BuscaService {
  private readonly http = inject(HttpClient);

  async pesquisar(consulta: string): Promise<ResultadoBuscaWeb> {
    try {
      const endpoint = `/api/busca?q=${encodeURIComponent(consulta)}`;
      return await firstValueFrom(this.http.get<ResultadoBuscaWeb>(endpoint));
    } catch (erro) {
      if (erro instanceof HttpErrorResponse) {
        const msg =
          typeof erro.error?.erro === 'string'
            ? erro.error.erro
            : `Não foi possível pesquisar na web (HTTP ${erro.status || 0}).`;
        throw new Error(msg);
      }
      throw new Error('Falha de rede ao realizar a pesquisa web.');
    }
  }
}
