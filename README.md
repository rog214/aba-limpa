# ToTrabalhando

![Angular](https://img.shields.io/badge/Angular-DD0031?style=for-the-badge&logo=angular&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=for-the-badge&logo=typescript&logoColor=white)
![SCSS](https://img.shields.io/badge/SCSS-CC6699?style=for-the-badge&logo=sass&logoColor=white)
![Node.js](https://img.shields.io/badge/Node.js-339933?style=for-the-badge&logo=nodedotjs&logoColor=white)
![Vercel](https://img.shields.io/badge/Vercel-000000?style=for-the-badge&logo=vercel&logoColor=white)

O **ToTrabalhando** é uma aplicação web em Angular 22 para abrir vídeos, sites, pesquisas web e artigos públicos dentro de interfaces camufladas de ambiente de trabalho (**IDE / Código**, **Planilha Q4** e **Wiki / Docs**), com troca automática de título e favicon da aba, redimensionamento livre de janela e Modo Foco instantâneo.

**Acesso:** https://to-trabalhando.vercel.app

## Como funciona

Cole qualquer URL ou digite um termo de pesquisa na barra superior (ou na tela inicial) e pressione **Enter**. A aplicação escolhe automaticamente o melhor modo de exibição:

1. **Modo Embed (Iframe Redimensionável)** — converte automaticamente links do **YouTube**, **Vimeo**, **Twitch**, **Spotify** e **CodePen** para seus endpoints oficiais de embed, além de abrir sites compatíveis (**G1**, **CNN Brasil**, **TecMundo**, **Wikipedia**). Possui alças externas para redimensionamento livre (`L × A px`), atalhos de tamanho e controle de opacidade.
2. **Pesquisa Web Camuflada (`/api/busca`)** — ao digitar `google.com`, `bing.com`, `duckduckgo.com` ou qualquer termo livre, exibe resultados de busca diretamente na skin ativa e abre qualquer link clicado com botão **Voltar**.
3. **Buscador Integrado do YouTube (`/api/youtube`)** — ao acessar `youtube.com`, exibe uma busca camuflada de vídeos diretamente dentro da skin ativa; ao clicar em um resultado, reproduz no player oficial com botão **Voltar**.
4. **Modo Leitura Camuflada (`/api/leitura`)** — para portais que bloqueiam `iframe` via `X-Frame-Options` ou `CSP` (como **GE**, **UOL**, **TabNews** e **Dev.to**), extrai o texto limpo e manchetes clicáveis, formatando o conteúdo como código Markdown numerado, linhas de planilha ou documento técnico interno.
5. **Modo Foco (`ESC × 2`)** — pausa automaticamente o áudio/vídeo no ponto exato (sem perder o minuto assistido), oculta a URL e o histórico lateral e exibe um ambiente de trabalho editável (código C#/SQL na IDE, células editáveis na Planilha ou RFC na Wiki).

## Privacidade

Nenhum histórico de páginas acessadas é gravado em `localStorage` ou banco de dados — os itens recentes ficam apenas na memória da sessão atual, com exclusão individual ou limpeza total em um clique.

## Executar localmente

```bash
npm install
npm start
```

Acesse `http://localhost:4210` (as rotas `/api/leitura` e `/api/youtube` rodam automaticamente via proxy local e estão prontas como Serverless Functions na Vercel).

## Testes e build de produção

```bash
npx ng test --watch=false
npm run build
```
