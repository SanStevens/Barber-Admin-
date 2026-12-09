<div align="center">

<img src="docs/assets/banner.svg" alt="Barber Admin — gestão de barbearia em poucos toques" width="100%" />

# Barber Admin

### ✍️ Criado por **Marcos Gabriel** · Instagram [@gabrielstevens_](https://www.instagram.com/gabrielstevens_/)

**O sistema de gestão feito para a correria da barbearia: menos digitação, mais corte.**

Agenda, atendimento rápido em poucos toques, financeiro, **provador de
estilos pelo Instagram** — digite o @ do cliente, o sistema procura uma selfie
com o rosto bem visível e, em poucos segundos, ele testa os modelos de corte
mais pedidos, com refazer, testar novo e excluir em poucos toques —, imagens
diárias prontas para o Instagram e lembretes de WhatsApp. Tudo personalizado
com a logo e a identidade visual da sua barbearia, com servidor seguro, LGPD,
backup com restauração e aviso sonoro do próximo cliente.

<br />

[![Node](https://img.shields.io/badge/Node-%3E%3D18-339933?style=for-the-badge&logo=nodedotjs&logoColor=white)](https://nodejs.org)
[![JavaScript](https://img.shields.io/badge/JavaScript-F7DF1E?style=for-the-badge&logo=javascript&logoColor=black)](https://developer.mozilla.org/pt-BR/docs/Web/JavaScript)
[![PWA](https://img.shields.io/badge/PWA-5A0FC8?style=for-the-badge&logo=pwa&logoColor=white)](https://web.dev/progressive-web-apps/)
[![LGPD](https://img.shields.io/badge/LGPD-conforme-1B6AC6?style=for-the-badge)](docs/PRIVACIDADE-LGPD.md)
[![Licença MIT](https://img.shields.io/badge/Licen%C3%A7a-MIT-green?style=for-the-badge)](LICENSE)
[![Estrelas](https://img.shields.io/github/stars/SanStevens/Barber-Admin-?style=for-the-badge&color=d4a017)](https://github.com/SanStevens/Barber-Admin-/stargazers)

[Vídeos](#-vídeos-10-segundos-cada) ·
[Funcionalidades](#-o-que-o-sistema-faz) ·
[Como rodar](#-como-rodar) ·
[Segurança](#-segurança) ·
[LGPD](#-lgpd-e-termos)

**Curtiu a ideia? Deixa uma ⭐ no repositório — ajuda o projeto a crescer!**

</div>

---


## 🎬 Vídeos (10 segundos cada)

### ⚡ 1. Atendimento rápido, agenda e aviso sonoro

<img src="docs/assets/demo-atendimento.gif" alt="Vídeo demonstrativo: atendimento em poucos toques" width="100%" />

### 📸 2. Provador de estilos com foto do cliente

<img src="docs/assets/demo-provador.gif" alt="Vídeo demonstrativo: provador de estilos" width="100%" />

### 🎨 3. Mídia social, WhatsApp e financeiro

<img src="docs/assets/demo-midia.gif" alt="Vídeo demonstrativo: mídia social, WhatsApp e financeiro" width="100%" />

### 📷 4. Provador pelo Instagram — digite o @ e teste o corte

<img src="docs/assets/demo-instagram.gif" alt="Vídeo demonstrativo: provador pelo Instagram" width="100%" />

## 🖼️ O painel

<img src="docs/assets/dashboard-preview.svg" alt="Pré-visualização do painel do Barber Admin" width="100%" />

<sub>Imagens e demonstrações ilustrativas, com valores de exemplo.</sub>

## 🌟 Destaques

### 📸 Provador de estilos

<img src="docs/assets/feature-provador.svg" alt="Provador de estilos do Barber Admin" width="100%" />

### 📷 Instagram

<img src="docs/assets/feature-instagram.svg" alt="Provador pelo Instagram do Barber Admin" width="100%" />

### 💬 WhatsApp

<img src="docs/assets/feature-whatsapp.svg" alt="Lembretes de WhatsApp do Barber Admin" width="100%" />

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
> Faça backup em **Ajustes → Fazer backup (JSON)** e recupere em **Ajustes → Restaurar backup**, escolhendo o arquivo baixado.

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
| 📸 **Provador de estilos pelo Instagram** | Digite o @ do cliente → tela de carregamento procurando selfie com o rosto bem visível → modelos de corte em poucos segundos, **sem alterar o rosto**, com **refazer, testar novo e excluir** em poucos toques (câmera/envio de foto também disponíveis) |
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

No **provador pelo Instagram**, você digita o @ do cliente e o fluxo de busca
de selfie é iniciado na hora. Como o Instagram não libera a busca automática de
fotos de outras contas para aplicativos, o sistema abre o perfil para escolher
a selfie (ou recebe o envio/câmera) e já cai nos modelos de corte — a versão
totalmente automática depende de o cliente autorizar/enviar a selfie, por
exemplo via QR Code ou link no WhatsApp.

O sistema também gera a arte e a legenda prontas, baixa/compartilha a imagem e abre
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
- Fazer backup, restaurar backup e apagar todos os dados em **Ajustes**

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
├── docs/assets/            # Banner, painel e vídeos demonstrativos (SVG animado)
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

## ✍️ Autor

**Marcos Gabriel** · Instagram [@gabrielstevens_](https://www.instagram.com/gabrielstevens_/) — criador do Barber Admin.

## 📄 Licença

MIT — veja [LICENSE](LICENSE).
