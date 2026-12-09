<div align="center">

<img src="assets/logo.svg" alt="Barber Admin" width="110" />

# Barber Admin

**Gestão de barbearia em poucos toques — menos digitação, mais corte.**

Agenda, atendimento rápido, financeiro, provador de estilos com foto,
imagens prontas para o Instagram e lembretes de WhatsApp, tudo com a
identidade visual da sua barbearia.

</div>

---

## ▶️ Como rodar

Não precisa instalar nada. Escolha uma opção:

**Opção 1 — abrir direto:** dê dois cliques em `index.html`.

**Opção 2 — modo servidor seguro (recomendado):** login, API validada,
dados cifrados e logs de auditoria.

```bash
cd barber-admin
cp .env.example .env   # preencha DATA_ENCRYPTION_KEY
npm start              # abra http://127.0.0.1:8080 e crie o admin
```

No celular, abra o endereço no navegador e use **“Adicionar à tela inicial”**
para usar como aplicativo (PWA).

> Os dados ficam salvos no navegador do aparelho (`localStorage`).
> Faça backup em **Ajustes → Exportar dados (JSON)**.

---

## ✨ O que o sistema faz

| Área | Recursos |
| --- | --- |
| 🏠 **Painel** | Agendados hoje, caixa do dia/mês, próximo cliente, acesso em 1 toque |
| ⚡ **Atendimento rápido** | Toque nos serviços (corte, barba, combo…), total automático, Pix/cartão/dinheiro, lança no caixa e registra a visita |
| 📅 **Agenda** | Agendamento em poucos toques, cliente novo ou cadastrado, duração por serviço |
| 🔔 **Aviso sonoro** | Alerta com som **10 minutos antes** do próximo cliente (configurável) |
| ⏱️ **Tempo do corte** | Cronômetro opcional: registra a duração real, aprende sua média e sugere quando a cadeira libera |
| 👥 **Clientes** | Última visita, dias sem cortar, botão de retorno no WhatsApp, imagem de lembrete |
| 💬 **WhatsApp** | Mensagens prontas de no máximo **2 linhas**, com redirecionamento `wa.me` já preenchido |
| 💰 **Financeiro** | Entradas/saídas, saldo do mês, ticket médio, gráfico dos últimos 7 dias |
| 📸 **Provador de estilos** | Foto na hora (câmera ou envio) + estilos mais pedidos sobre o cabelo, **sem alterar o rosto**, com ajuste de tamanho/posição/cor e download do resultado |
| 🎨 **Mídia Social** | Imagens diárias prontas — *estamos abertos*, *fechado hoje*, *agenda aberta*, *promoção*, *lembrete*, *obrigado* — com nome, cor e logo da barbearia, legenda pronta e compartilhamento |
| 💈 **Identidade visual** | Nome, slogan, logo, cor principal e @ do Instagram aplicados em todo o sistema e nas artes |
| 🔐 **LGPD** | Consentimento para foto e mensagens, política de privacidade, exportar/apagar dados, dados do controlador |

---

## 📸 Sobre o provador de estilos

Nesta versão, o estilo é uma **camada sobre o cabelo** da foto — o rosto do
cliente não é modificado em nenhum pixel. Dá para ajustar tamanho, altura,
posição e cor, mostrar o antes/depois pela transparência e baixar a imagem.

Para o resultado **fotorrealista com IA generativa** (troca de cabelo perfeita
gerada por modelo de imagem), o caminho é conectar um serviço externo de
edição de imagem com chave de API própria e consentimento do cliente —
a tela já está pronta para receber essa integração.

## 📸 Sobre o Instagram

O sistema gera a arte e a legenda prontas, baixa/compartilha a imagem e abre
o perfil da barbearia. A **publicação direta** pelo sistema exige um app
aprovado na Meta (Instagram Graph API) com conta comercial — etapa de
integração futura, que depende de aprovação da Meta.

## 💬 Sobre o WhatsApp

Os botões abrem o WhatsApp com a mensagem já escrita (lembrete de horário e
de retorno, sempre em até 2 linhas). O envio é confirmado por você no app.
Envio automático em massa exige a API oficial do WhatsApp Business.

---

## 🛡️ Segurança

Checklist completo aplicado e documentado em
[`docs/CHECKLIST-SEGURANCA.md`](docs/CHECKLIST-SEGURANCA.md): segredos só em
variáveis de ambiente, autenticação no servidor com senha em hash scrypt,
MFA TOTP opcional, CSRF, rate-limit de login, CSP contra XSS, validação de
entradas, dados cifrados em repouso (AES-256-GCM) e logs de auditoria
encadeados por hash.

## 🔐 LGPD e termos

- Resumo prático dentro do sistema em **Privacidade · LGPD**
- Documentos completos em [`docs/PRIVACIDADE-LGPD.md`](docs/PRIVACIDADE-LGPD.md)
  e [`docs/TERMOS-DE-USO.md`](docs/TERMOS-DE-USO.md)
- Foto só com autorização; mensagem de retorno só para quem consentiu
- Exportar e apagar todos os dados em **Ajustes**

> Estes textos são um ponto de partida e não substituem assessoria jurídica.

---

## 🗂️ Estrutura

```text
barber-admin/
├── index.html              # Estrutura da aplicação
├── styles.css              # Tema visual (cor principal configurável)
├── app.js                  # Lógica completa do sistema
├── server/server.js        # API segura: login, MFA, auditoria, dados cifrados
├── .env.example            # Variáveis de ambiente (segredos fora do código)
├── manifest.webmanifest    # Instalação como app (PWA)
├── assets/logo.svg         # Logo padrão (substituível nos Ajustes)
└── docs/
    ├── PRIVACIDADE-LGPD.md
    └── TERMOS-DE-USO.md
```

## 🚀 Próximos passos sugeridos

1. Hospedar o servidor com HTTPS e sincronizar entre aparelhos
2. IA generativa fotorrealista no provador de estilos
3. Publicação direta no Instagram via Meta Graph API
4. Lembretes automáticos via WhatsApp Business API
5. Múltiplos barbeiros com comissão

---

**Barber Admin** · Feito para a correria da barbearia. 💈

## 📄 Licença

MIT — veja [LICENSE](LICENSE).
