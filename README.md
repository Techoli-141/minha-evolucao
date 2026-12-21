# Minha evolução

App pessoal (PWA) para acompanhar a vida por áreas: Saúde, Desafios, Metas e Financeiro.

- **Modo foco:** escolha uma área e as outras somem da navegação. Para sair, é preciso confirmar e esperar 5 segundos.
- Os dados ficam salvos no próprio celular. Use "Baixar backup" (engrenagem) de vez em quando.
- Para instalar no Android: abra o site no Chrome, menu ⋮ > "Instalar app".

## Arquivos
- `index.html`: as telas de cada área
- `style.css`: visual (tema preto)
- `js/core.js`: dados, datas e funções usadas por todas as áreas
- `js/saude.js`, `js/desafios.js`, `js/metas.js`, `js/financeiro.js`: uma área cada
- `js/app.js`: navegação, modo foco, configurações, notificações e backup
- `sw.js`: funcionamento offline e lembretes
