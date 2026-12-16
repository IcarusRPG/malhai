# Malhaí

Seu treino, do seu jeito. Protótipo de app de treino feito com Vite, React e TypeScript. Funciona no navegador do celular, pode ser instalado na tela inicial e abre sem internet depois da primeira visita.

**Acesse:** https://game.icarusrpg.com.br/malhai/

> O Malhaí não substitui a orientação de um profissional.

## O que tem nesta versão

- Formulário em 6 passos (você, objetivo, experiência, local, rotina e saúde). As respostas são salvas a cada passo.
- Bloqueio de segurança: menores de 18 anos e quem responde "sim" em alguma pergunta de saúde não recebem treino, só a biblioteca.
- Montagem do treino por regras de código (`src/treino/regras.ts`), com testes. O treino cabe no tempo informado e não sugere carga em quilos.
- Semana, execução do treino (séries, repetições, carga, descanso com +15 s e Pular, cronômetro, troca de exercício), HIIT, biblioteca com filtros, resumo e perfil.
- Boneco animado gerado por código a partir de arquivos de dados (`src/exercicios/*.json`), sem vídeos nem imagens prontas.

Nesta fase não há login, servidor, pagamento nem envio de dados. Tudo fica no `localStorage` do aparelho, isolado em `src/dados/armazenamento.ts` para ser trocado por um banco depois.

## Rodar no computador

Precisa do [Node.js](https://nodejs.org) 20 ou mais novo.

```powershell
npm install
npm run dev
```

Abra o endereço `Local` que aparece no terminal (por exemplo, `http://localhost:5173`).

## Abrir no celular pela mesma rede Wi-Fi

1. Deixe o computador e o celular na mesma rede Wi-Fi.
2. Rode `npm run dev`. O terminal mostra uma linha `Network`, por exemplo `http://192.168.0.12:5173`.
3. Digite esse endereço no navegador do celular.

Se a página não abrir, libere o Node.js no firewall do Windows para redes privadas.

Pela rede local o app funciona, mas não instala nem abre offline: os navegadores só permitem isso em endereços com `https`. Para instalar, use o link publicado acima.

## Instalar no celular

- **Android (Chrome):** abra o link, toque no menu (três pontos) e em "Instalar app" ou "Adicionar à tela inicial".
- **iPhone (Safari):** abra o link, toque em Compartilhar e em "Adicionar à Tela de Início".

## Comandos

| Comando | O que faz |
| --- | --- |
| `npm run dev` | Servidor de desenvolvimento, visível na rede local |
| `npm test` | Testes do boneco, das regras do treino e da sessão |
| `npm run build` | Gera a versão final em `dist/`, com o service worker |
| `npm run preview` | Serve a pasta `dist/` para conferir o build |
| `npm run imagens` | Gera imagens de revisão dos exercícios em `shots/` (precisa de Python e Playwright) |

## Publicação

Cada push na branch `main` roda os testes, gera o build e publica no GitHub Pages (`.github/workflows/pages.yml`).

## Estrutura

```
src/
  boneco/       motor de animação (esqueleto, cinemática, desenho)
  exercicios/   um arquivo JSON por exercício
  treino/       regras de montagem, sessão e semana, com testes
  dados/        armazenamento local (único ponto de troca para um banco)
  telas/        telas do app
  ui/           componentes e ícones
  app/          rotas, sons, relógio e tela acesa
```

Para adicionar um exercício, crie um JSON em `src/exercicios/`, registre em `src/exercicios/index.ts` e rode `npm test`: os testes conferem o tamanho dos ossos, os pontos fixos, as dobras de joelho e cotovelo e o chão.
