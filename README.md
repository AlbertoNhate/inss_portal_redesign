# INSS Moçambique — Portal (Redesign académico)

> Protótipo académico **não oficial**. Inclui um módulo de **Gestão de Documentos** com **CRUD** completo, usando **IndexedDB** no navegador.

## Como abrir localmente
1. Faça download do ficheiro `inss_portal_redesign.zip` (ou extraia esta pasta).
2. Abra `index.html` directamente no navegador (Chrome/Firefox/Edge).
3. Vá à secção **Documentos (CRUD)** e experimente:
   - **Adicionar** documentos (Create).
   - **Pesquisar/Ordenar/Visualizar** (Read).
   - **Editar** nome/tags e **Substituir ficheiro** (Update).
   - **Apagar** (Delete).

> Os ficheiros ficam guardados **apenas no seu navegador** (IndexedDB). Se limpar os dados do site, os ficheiros serão removidos.

## Deploy no Vercel (estático)
1. Coloque os ficheiros num repositório público (GitHub).
2. No painel do Vercel, **New Project** → **Importe o repositório**.
3. Framework: **Other** (estático). Build Command: **None**. Output: **/**.
4. Publique. O link público estará disponível em segundos.

## Estrutura
```
/
├── index.html
├── styles.css
├── app.js
└── assets/
    └── logo.svg
```

## Acessibilidade e Responsividade
- Navegação por teclado, contrastes, labels descritivas.
- Design responsivo (CSS Grid/Flex).

## Nota legal
Este projecto é meramente académico, sem qualquer vínculo oficial ao INSS.
