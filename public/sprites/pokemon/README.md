# Sprites 2D — Pokémon favoritos (Scarlet & Violet)

18 sprites em PNG com fundo transparente, baixados do [Pokémon Database](https://pokemondb.net/sprites) em 27/12/2026. A pasta fica em `public/sprites/pokemon/`, então o Vite serve cada arquivo em `/sprites/pokemon/<slug>.png`.

## Lista baixada

| Tipo | Pokémon | Arquivo | Origem no PokemonDB | Tamanho |
| --- | --- | --- | --- | --- |
| Normal | Ursaring | `ursaring.png` | Scarlet & Violet | 256×256 |
| Fighting | Heracross | `heracross.png` | Scarlet & Violet | 256×256 |
| Flying | Noctowl | `noctowl.png` | Scarlet & Violet | 256×256 |
| Poison | Croagunk | `croagunk.png` | Scarlet & Violet | 256×256 |
| Ground | Marowak | `marowak.png` | Brilliant Diamond & Shining Pearl *(fallback)* | 256×240 |
| Rock | Aggron | `aggron.png` | Brilliant Diamond & Shining Pearl *(fallback)* | 256×240 |
| Bug | Scizor | `scizor.png` | Scarlet & Violet | 256×256 |
| Ghost | Mismagius | `mismagius.png` | Scarlet & Violet | 256×256 |
| Steel | Skarmory | `skarmory.png` | Scarlet & Violet | 256×256 |
| Fire | Magmortar | `magmortar.png` | Scarlet & Violet | 256×256 |
| Water | Feraligatr | `feraligatr.png` | Scarlet & Violet | 256×256 |
| Grass | Ludicolo | `ludicolo.png` | Scarlet & Violet | 256×256 |
| Electric | Elekid | `elekid.png` | Scarlet & Violet | 256×256 |
| Psychic | Metagross | `metagross.png` | Scarlet & Violet | 256×256 |
| Ice | Aurorus | `aurorus.png` | Ultra Sun & Ultra Moon *(fallback)* | 256×256 |
| Dragon | Salamence | `salamence.png` | Scarlet & Violet | 256×256 |
| Dark | Houndoom | `houndoom.png` | Scarlet & Violet | 256×256 |
| Fairy | Granbull | `granbull.png` | Scarlet & Violet | 256×256 |

## Observação sobre os fallbacks

Dos 18 Pokémon da imagem, **15 têm o sprite 2D de Scarlet & Violet** no PokemonDB:

```text
https://img.pokemondb.net/sprites/scarlet-violet/normal/<slug>.png
```

**Marowak, Aggron e Aurorus não têm** esse arquivo `normal` de Scarlet & Violet no site (os links retornam 404). Para manter todos como sprite 2D, foram usados os sprites 2D mais próximos disponíveis no próprio PokemonDB:

- **Marowak** e **Aggron** → Brilliant Diamond & Shining Pearl (arte 2D, 256×240).
- **Aurorus** → Ultra Sun & Ultra Moon (arte 2D, 256×256).

O PokemonDB também tem um ícone de caixa no estilo Scarlet & Violet para os 18 (inclusive os três fallbacks), em tamanho menor (120×112):

```text
https://img.pokemondb.net/sprites/scarlet-violet/icon/<slug>.png
```

Esses ícones não foram baixados; se preferir consistência total com a UI de Scarlet & Violet, eles podem ser usados no lugar dos fallbacks.

## Metadados

`manifest.json` traz, para cada sprite, o tipo, o arquivo local, a URL original, as dimensões e se é fallback ou não.

## Créditos

Sprites obtidos em [pokemondb.net/sprites](https://pokemondb.net/sprites). Pokémon e imagens pertencem à Nintendo / Creatures Inc. / GAME FREAK inc. Os arquivos estão hospedados localmente no projeto, sem hotlink.
