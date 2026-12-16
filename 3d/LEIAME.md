# Vídeos 3D dos exercícios

Tudo aqui é gerado por script. Nada foi comprado nem baixado de banco de animações (ver `../LICENCAS.md`).

## O que precisa

- Blender 5.3 (versão portátil oficial de blender.org). Caminho padrão: `~\Ferramentas\blender\blender.exe`, ou defina `BLENDER`.
- Extensão MPFB 2 instalada no Blender (`blender --online-mode --command extension install mpfb --enable`).
- FFmpeg no PATH e Python com Pillow.

## Um comando

```powershell
python tudo.py                                   # todos os exercícios de exercicios/
python tudo.py supino-reto afundo                # só estes
python tudo.py --destino ..\public\midia supino-reto
```

O comando renderiza os quadros (`saida/quadros/<id>/`), cria o MP4 (640 px, 30 quadros por segundo, sem som, sobre a cor do cartão, meta de até 250 KB) e a imagem parada WebP. Se parar no meio, rodar de novo continua de onde parou.

## Arquivos

| Arquivo | Para que serve |
|---|---|
| `humano.py` | Cria o corpo (MPFB/MakeHuman, CC0), o esqueleto, a pele cinza, o short e as máscaras dos 16 grupos musculares. Prepara IK de mãos e pés. |
| `gerar.py` | Monta a cena (câmera, luz, chão), os equipamentos (barra, halteres, banco, suporte, polia baixa e alta, esteira, parede, tapete) e anima a partir do arquivo do exercício. |
| `finalizar.py` | Quadros → MP4 + WebP. |
| `exercicios/<id>.json` | Dados de cada exercício: duração, músculos, câmera, equipamento e posições-chave. |
| `textos/` | Instruções dos exercícios das próximas ondas e o script que grava no app. |

## Arquivo de exercício

- `modo`: `ida-e-volta` (vai até a última posição e volta; só metade dos quadros é renderizada) ou `ciclo` (volta para a primeira).
- `principais` / `secundarios`: músculos destacados (laranja forte / claro).
- `poses`: cada posição herda o que não mudou da anterior. Campos principais:
  - `raiz`, `raiz_giro`: posição e giro do corpo inteiro (graus). `[-90, 0, 0]` deita de barriga para cima; `[90, 0, 0]`, de barriga para baixo.
  - `bacia`, `tronco`, `pescoco`, `cabeca`: inclinação para a frente (graus).
  - `pe_l`, `pe_r` (+ `_giro`), `joelho_*`, `cotovelo_*`: alvos dos pés e direção dos joelhos e cotovelos.
  - `barra` / `halter_l` / `halter_r` (+ `_giro`) com `pega_*` e `sentido_*`: mãos fechadas no cabo.
  - `mao_*_livre` com `mao_*_dedos` e `mao_*_palma`: mão solta ou apoiada (no chão, na parede, na cintura).

Prévia rápida (3 quadros com pouca qualidade): `blender -b --python gerar.py -- saida/previa <id> --previa`.
