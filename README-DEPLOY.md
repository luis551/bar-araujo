# Deploy do Bar Araujo

## Firebase

1. Abra [assets/js/firebase-config.js](C:/Users/andre/OneDrive/Desktop/estoque%20araujo/assets/js/firebase-config.js).
2. O projeto ja esta configurado para usar o app Web `sistema-presenca-99791`.
3. O Firestore configurado para sincronizacao e o banco `estoque`.
4. O documento salvo pelo sistema fica em `barAraujo / appState`.
5. Se o Firestore estiver vazio, o app envia o estado local automaticamente na primeira sincronizacao.

O sistema continua funcionando em modo local enquanto o Firebase nao estiver configurado.

## Login

- Usuario administrador: `Expeto`
- Senha: `1511`

O login atual e feito no frontend apenas para liberar o painel administrativo. Para uso em producao, o ideal e migrar depois para Firebase Authentication.

## GitHub

1. Inicialize o repositorio local com `git init -b main` se ainda nao existir.
2. Rode `git add -A`.
3. Rode `git commit -m "feat: firebase + deploy setup"`.
4. Crie um repositorio no GitHub.
5. Adicione o remoto:

```powershell
git remote add origin https://github.com/SEU_USUARIO/SEU_REPOSITORIO.git
git push -u origin main
```

## Vercel

1. Entre em [vercel.com](https://vercel.com/).
2. Clique em `Add New Project`.
3. Importe o repositorio do GitHub.
4. Mantenha as configuracoes padrao para site estatico.
5. Clique em `Deploy`.

O arquivo `vercel.json` ja foi adicionado ao projeto para melhorar cache de assets e do `index.html`.
