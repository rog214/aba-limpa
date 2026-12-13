import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { ResultadoBuscaYoutube } from '../models/camuflagem.model';

@Injectable({ providedIn: 'root' })
export class YoutubeService {
  private readonly http = inject(HttpClient);

  async buscar(consulta: string): Promise<ResultadoBuscaYoutube> {
    try {
      const endpoint = `/api/youtube?q=${encodeURIComponent(consulta)}`;
      return await firstValueFrom(this.http.get<ResultadoBuscaYoutube>(endpoint));
    } catch (erro) {
      if (erro instanceof HttpErrorResponse) {
        const msg =
          typeof erro.error?.erro === 'string'
            ? erro.error.erro
            : `Não foi possível buscar no YouTube (HTTP ${erro.status || 0}).`;
        throw new Error(msg);
      }
      throw new Error('Falha de rede ao buscar vídeos no YouTube.');
    }
  }
}
