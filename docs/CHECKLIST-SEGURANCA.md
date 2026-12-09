# Checklist de Segurança — Barber Admin

Aplicação do checklist de segurança para aplicações web ao Barber Admin.
Itens marcados conforme o estado real do código.

## 1. Gestão de Segredos e Credenciais
- [x] Nunca armazenar chaves de API no front-end — o front não tem nenhuma chave.
- [x] Nunca expor tokens, senhas ou credenciais no código do cliente.
- [x] Variáveis de ambiente para informações sensíveis (`.env.example`; `.env` no `.gitignore`).
- [x] Restringir permissões das chaves ao mínimo necessário — nenhuma chave é
      necessária hoje; integrações futuras (IA/Instagram/WhatsApp) devem usar
      chaves próprias, restritas e só no servidor.

## 2. Arquitetura e Acesso a Dados
- [x] O front-end não acessa diretamente o banco de dados — no modo servidor,
      tudo passa pela API (`server/server.js`); no modo local, os dados ficam
      só no aparelho do usuário.
- [x] Todas as consultas e operações passam pela API/back-end (modo servidor).
- [x] Validações de acesso no servidor — sessão, papel e CSRF conferidos em
      cada requisição.
- [x] Princípio do menor privilégio — papéis `admin` e `barbeiro`; só admin
      altera ajustes, cria usuários e vê logs de auditoria.

## 3. Proteção de Dados dos Usuários
- [x] Exibir apenas as informações necessárias para cada usuário.
- [x] Nunca expor senhas em nenhuma interface — senhas só existem como hash.
- [x] Evitar exposição de dados de outros usuários — acesso exige login e papel.
- [x] Criptografia para dados sensíveis armazenados — AES-256-GCM em repouso
      quando `DATA_ENCRYPTION_KEY` está definida; senhas com hash scrypt.

## 4. Validação e Sanitização de Entradas
- [x] Validar todos os dados recebidos do usuário (front e servidor).
- [x] Sanitizar entradas antes de processá-las (escape de HTML, remoção de
      caracteres de controle, @ do Instagram filtrado).
- [x] Proteger contra SQL Injection — não há SQL nesta versão; se um banco
      SQL entrar, usar apenas consultas parametrizadas.
- [x] Proteger contra Cross-Site Scripting (XSS) — escape em toda exibição de
      dados do usuário + Content-Security-Policy restritiva.
- [x] Limitar tamanho e formato dos dados (corpo até 2 MB, campos com
      `maxlength`, validações de formato no servidor).
- [x] Validar entradas tanto no front-end quanto no back-end.

## 5. Autenticação e Autorização
- [x] Toda autenticação realizada no back-end (modo servidor).
- [x] O front-end apenas envia credenciais e exibe resultados.
- [x] Verificar permissões do usuário em cada requisição.
- [x] Senhas com hash seguro — scrypt com sal individual (equivalente ao
      bcrypt/Argon2 em resistência; parâmetros N=16384, r=8, p=1).
- [x] Autenticação multifator (MFA) — TOTP opcional por usuário
      (Ajustes → Ativar MFA).
- [x] Extras: cookie de sessão `HttpOnly` + `SameSite=Strict`, token CSRF,
      rate-limit de login (5 tentativas / 15 min) e erro genérico de login.

## 6. Monitoramento e Logs
- [x] Registrar eventos importantes (criação de admin/usuários, logins,
      alterações de estado, MFA, logout).
- [x] Monitorar tentativas de login falhadas (registradas e com alerta no
      console após repetição).
- [x] Registrar atividades suspeitas (falhas de login e bloqueios por rate-limit).
- [x] Logs protegidos contra alterações — cada registro é encadeado por hash
      SHA-256 ao anterior; adulterar um registro quebra a cadeia detectavelmente.
      Para imutabilidade total, envie os logs a um serviço externo (WORM/SIEM).
- [x] Alertas para comportamentos anormais — aviso no console do servidor em
      tentativas repetidas de login; evoluir para e-mail/webhook em produção.

## Como rodar no modo seguro (servidor)

```bash
cp .env.example .env   # preencha DATA_ENCRYPTION_KEY e, se quiser, o admin inicial
npm start              # http://127.0.0.1:8080
```

Em produção: sirva atrás de HTTPS (proxy reverso), defina `COOKIE_SECURE=1`,
mantenha `HOST=127.0.0.1` atrás do proxy e faça backup do arquivo de dados
cifrado junto com a chave guardada em local seguro e separado.
