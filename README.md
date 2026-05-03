# GLADIADORES - Loja de Cargos CS 1.6

Site automático para venda de cargos para servidor Counter-Strike 1.6 com pagamento PIX via QR Code estático.

## Configuração

1. Instale as dependências:
```bash
npm install
```

2. Configure o arquivo `.env` com os dados do seu servidor:
```
FTP_HOST=ip_do_servidor
FTP_USER=usuario_ftp
FTP_PASS=senha_ftp
FTP_PORT=21
FTP_PLUGIN_PATH=/cstrike/addons/amxmodx/configs/users.ini
PIX_KEY=sua_chave_pix_aqui (email, CPF, telefone ou chave aleatória)
PORT=3000
```

3. Execute o site:
```bash
npm start
```

## Cargos Disponíveis

- 🔵 Admin: R$15
- 🟣 Girl: $15
- 🔴 Master: R$20
- ⚫ Supremo: R$25

## Como funciona

1. Cliente escolhe o cargo e insere o Steam ID
2. Exibe QR Code PIX gerado a partir da sua chave cadastrada
3. Cliente faz o PIX manualmente
4. Após pagar, clica em "Já Paguei" para solicitar ativação
5. Sistema notifica no Discord e salva pedido pendente
6. No painel admin (/admin), você aprova e ativa o cargo via FTP

## Requisitos

- Node.js instalado
- Acesso FTP ao servidor CS 1.6
- AMX Mod X instalado no servidor
- Chave PIX válida cadastrada no .env

## Acesso Admin

- Link: `http://seu-site/admin/login`
- Senha: `gladiadores2024` (configure no .env em ADMIN_PASSWORD)
- O link também está disponível na página principal (rodapé)
