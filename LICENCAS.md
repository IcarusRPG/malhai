# Licenças e origem do que está no Malhaí

Este arquivo lista a origem e a licença de tudo que vai junto com o app publicado.

## Boneco desenhado

- **Origem:** desenhado por código neste repositório (`src/boneco/`, `src/exercicios/*.json`).
- **Licença:** a mesma do repositório.

## Vídeos 3D dos exercícios

Gerados neste repositório pelos scripts de `3d/` (dados de cada exercício em `3d/exercicios/*.json`).
Nenhum modelo, animação, imagem ou vídeo foi comprado ou baixado de banco de animações.

| O que | Origem | Licença | Vai no app publicado? |
|---|---|---|---|
| Corpo humano: malha base, alvos de forma (músculo, peso, proporções) e esqueleto `game_engine` | MakeHuman, pelo MPFB 2.0.18 | **CC0 1.0** (domínio público), conforme a documentação do MakeHuman/MPFB para os dados de malha e alvos | Só como vídeo e imagem renderizados |
| Extensão MPFB 2.0.18 (código que monta o corpo no Blender) | extensions.blender.org | GPL-3.0-or-later | Não. É ferramenta, como o Blender |
| Pele, cores, máscaras dos músculos, poses e movimentos | Escritos nos scripts `3d/humano.py` e `3d/gerar.py` | A mesma do repositório | Só como vídeo e imagem |
| Equipamentos (barra, anilhas, halteres, banco, suporte, polia, cabo e pilha de pesos) | Formas simples criadas por script em `3d/gerar.py` | A mesma do repositório | Só como vídeo e imagem |
| Blender 5.3.1 | blender.org (versão portátil oficial) | GPL-3.0-or-later | Não. É ferramenta |
| FFmpeg | gyan.dev (build oficial indicado em ffmpeg.org) | LGPL/GPL | Não. É ferramenta |

O que o Blender gera (imagens e vídeos) pertence a quem gera. A GPL do Blender e do MPFB não se aplica aos arquivos renderizados.

Nenhuma imagem, vídeo ou GIF de outro aplicativo de treino foi usado.

## Textos dos exercícios

- Passos, erros comuns, dicas e outras opções foram escritos para o Malhaí em português do Brasil.
- Nada foi copiado nem traduzido de outro aplicativo.
- Todos estão marcados `revisado: false` até a revisão de um profissional de Educação Física com CREF.

## Fonte

- **Rubik**, pacote `@fontsource/rubik`.
- **Licença:** SIL Open Font License 1.1 (OFL-1.1).
- **Arquivo da licença:** `node_modules/@fontsource/rubik/LICENSE`.

## Bibliotecas que vão no app publicado

| Biblioteca | Licença |
|---|---|
| react | MIT |
| react-dom | MIT |
| scheduler (usada pelo react-dom) | MIT |

As ferramentas de desenvolvimento (Vite, TypeScript, Vitest, oxlint) são usadas só para montar e testar. Elas não vão no app publicado.

## Ícones

Desenhados por código em `src/ui/Icones.tsx` e `public/`. Não vêm de um pacote de ícones.
