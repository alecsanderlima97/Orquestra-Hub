# Teste das regras do Firestore

Testa, no emulador local (sem tocar no banco real), convites, criação de empresa e o que cada perfil pode ler e gravar.

```bash
npm i --no-save firebase-tools@13 @firebase/rules-unit-testing@5
npx firebase emulators:exec --only firestore --project demo-hub "node tests/firestore-rules.mjs"
```

Usa a porta 8080 (troque com `FIRESTORE_PORT`). Resultado esperado: `falhas: 0`.

## Ordem para publicar

1. Publique primeiro o site com o código deste repositório (o cadastro passa a enviar o código do convite).
2. Guarde uma cópia das regras atuais do Firebase.
3. Publique o `firestore.rules`.
4. Teste: entrar com uma conta existente, gerar um convite e entrar com ele.
