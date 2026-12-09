# idleDEX RMT — gerador de anúncio

Site estático (sem build) que gera a imagem de venda de um Pokémon do idleDEX.

## Rodar local
`python3 -m http.server 8000` dentro desta pasta e abrir http://localhost:8000
(precisa de servidor por causa do fetch dos JSON; no GitHub Pages funciona direto).

## Publicar no GitHub Pages
1. Criar repositório e subir todo o conteúdo desta pasta na raiz.
2. Settings → Pages → Deploy from branch → main / (root).

## Estrutura
- index.html, style.css, app.js — o site
- data/pokemon.json — espécies, tipos, habilidades (PokeAPI)
- data/items.json — itens de batalha, berries, Mega Stones
- assets/sprites, assets/shiny, assets/items — sprites locais (PokeAPI/sprites)
- tools/ — scripts para regerar os dados (fetch.py, build.py, items.py), opcional
