require('dotenv').config();
const express = require('express');
const bodyParser = require('body-parser');
const fs = require('fs');
const { Client } = require('basic-ftp');
const path = require('path');
const QRCode = require('qrcode');
const fetch = require('node-fetch');

const app = express();
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));
app.use(bodyParser.urlencoded({ extended: true }));
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

const CARGOS = [
  { id: 'admin', nome: 'Admin', preco: 15.00, cor: '🔵', flags: 'abcdefghijlmonuvxtq', accountFlags: 'ce', duracaoDias: 30 },
  { id: 'girl', nome: 'Girl', preco: 15.00, cor: '🟣', flags: 'abcdefghijonuvxtq', accountFlags: 'ce', duracaoDias: 30 },
  { id: 'master', nome: 'Master', preco: 20.00, cor: '🔴', flags: 'abcdefijlpnuvxt', accountFlags: 'ce', duracaoDias: 30 },
  { id: 'supremo', nome: 'Supremo', preco: 25.00, cor: '⚫', flags: 'abcdefghijlmonuvxt', accountFlags: 'ce', duracaoDias: 30 }
];

function loadPendentes() {
  try { return JSON.parse(fs.readFileSync('pendentes.json', 'utf8')); }
  catch { return []; }
}
function savePendentes(p) { fs.writeFileSync('pendentes.json', JSON.stringify(p, null, 2)); }

function loadAtivados() {
  try { return JSON.parse(fs.readFileSync('ativados.json', 'utf8')); }
  catch { return []; }
}
function saveAtivados(a) { fs.writeFileSync('ativados.json', JSON.stringify(a, null, 2)); }

async function notifyDiscord(steamId, cargo, preco) {
  const webhook = process.env.DISCORD_WEBHOOK;
  if (!webhook) return;
  await fetch(webhook, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      content: `🔔 **Nova compra pendente!**\nCargo: **${cargo}** (R$ ${preco.toFixed(2)})\nSteam ID: \`${steamId}\`\n\nAcesse o painel admin para aprovar.`
    })
  });
}

app.get('/', (req, res) => {
  res.render('index', { cargos: CARGOS, serverName: 'GLADIADORES', imgUrl: 'https://cdn.discordapp.com/avatars/1381389063273054320/57aafe7b374ee728fffd6263e5b8edfb.webp?size=1024' });
});

app.post('/pagamento', async (req, res) => {
  const { steamId, cargoId } = req.body;
  const cargo = CARGOS.find(c => c.id === cargoId);
  if (!steamId || !cargo) return res.send('Dados inválidos');
  try {
    const qrCodeBase64 = await QRCode.toDataURL(process.env.PIX_KEY);
    res.render('pagamento', { cargo: cargo.nome, steamId, cargoId, qrCodeBase64, pixKey: process.env.PIX_KEY, preco: cargo.preco });
  } catch (err) {
    res.send('Erro ao gerar QR Code.');
  }
});

app.post('/solicitar-ativacao', async (req, res) => {
  const { steamId, cargoId } = req.body;
  const cargo = CARGOS.find(c => c.id === cargoId);
  if (!steamId || !cargo) return res.send('Dados inválidos');

  const pendentes = loadPendentes();
  pendentes.push({ steamId, cargo: cargo.nome, cargoId, preco: cargo.preco, data: new Date().toISOString() });
  savePendentes(pendentes);

  await notifyDiscord(steamId, cargo.nome, cargo.preco);
  res.redirect(`/sucesso?cargo=${encodeURIComponent(cargo.nome)}&steamId=${encodeURIComponent(steamId)}&pendente=1`);
});

app.get('/sucesso', (req, res) => {
  res.render('sucesso', { cargo: req.query.cargo, steamId: req.query.steamId, pendente: req.query.pendente });
});

app.get('/admin/login', (req, res) => {
  res.render('admin-login', { error: false });
});

app.post('/admin/login', (req, res) => {
  if (req.body.senha === process.env.ADMIN_PASSWORD) {
    res.redirect(`/admin?senha=${req.body.senha}`);
  } else {
    res.render('admin-login', { error: true });
  }
});

app.get('/admin', (req, res) => {
  if (req.query.senha !== process.env.ADMIN_PASSWORD) {
    return res.redirect('/admin/login');
  }
  const pendentes = loadPendentes();
  const ativados = loadAtivados();
  res.render('admin', { pendentes, ativados, cargos: CARGOS, senha: req.query.senha });
});

app.post('/admin/aprovar', (req, res) => {
  if (req.query.senha !== process.env.ADMIN_PASSWORD) {
    return res.redirect('/admin/login');
  }
  const { index } = req.body;
  const pendentes = loadPendentes();
  const pedido = pendentes[index];
  if (!pedido) return res.send('Pedido não encontrado');
  
  const cargo = CARGOS.find(c => c.id === pedido.cargoId);
  if (cargo) {
    ativarCargo(pedido.steamId, cargo);
    
    const ativados = loadAtivados();
    const dataExpiracao = new Date();
    dataExpiracao.setDate(dataExpiracao.getDate() + cargo.duracaoDias);
    
    ativados.push({
      steamId: pedido.steamId,
      cargo: pedido.cargo,
      cargoId: pedido.cargoId,
      dataAtivacao: new Date().toISOString(),
      dataExpiracao: dataExpiracao.toISOString()
    });
    saveAtivados(ativados);
  }
  
  pendentes.splice(index, 1);
  savePendentes(pendentes);
  res.redirect(`/admin?senha=${req.query.senha}`);
});

app.post('/admin/rejeitar', (req, res) => {
  if (req.query.senha !== process.env.ADMIN_PASSWORD) {
    return res.redirect('/admin/login');
  }
  const { index } = req.body;
  const pendentes = loadPendentes();
  pendentes.splice(index, 1);
  savePendentes(pendentes);
  res.redirect(`/admin?senha=${req.query.senha}`);
});

async function ativarCargo(steamId, cargo) {
  try {
    const client = new Client();
    await client.access({
      host: process.env.FTP_HOST,
      user: process.env.FTP_USER,
      password: process.env.FTP_PASS,
      port: parseInt(process.env.FTP_PORT) || 21,
      secure: false
    });
    const remotePath = process.env.FTP_PLUGIN_PATH || '/cstrike/addons/amxmodx/configs/users.ini';
    const tempFile = path.join(__dirname, 'temp_users.ini');
    await client.downloadTo(tempFile, remotePath);
    const content = fs.readFileSync(tempFile, 'utf8');
    const newEntry = `\n"${steamId}" "" "${cargo.flags}" "${cargo.accountFlags}" "${cargo.duracaoDias}" ; ${cargo.nome}`;
    fs.writeFileSync(tempFile, content + newEntry);
    await client.uploadFrom(tempFile, remotePath);
    fs.unlinkSync(tempFile);
    client.close();
  } catch (err) {
    console.error('Erro ao ativar cargo:', err);
    throw err;
  }
}

async function removerCargo(steamId, cargoNome) {
  try {
    const client = new Client();
    await client.access({
      host: process.env.FTP_HOST,
      user: process.env.FTP_USER,
      password: process.env.FTP_PASS,
      port: parseInt(process.env.FTP_PORT) || 21,
      secure: false
    });
    const remotePath = process.env.FTP_PLUGIN_PATH || '/cstrike/addons/amxmodx/configs/users.ini';
    const tempFile = path.join(__dirname, 'temp_users.ini');
    await client.downloadTo(tempFile, remotePath);
    let content = fs.readFileSync(tempFile, 'utf8');
    const lines = content.split('\n').filter(line => {
      return !line.includes(`"${steamId}"`) || !line.includes(cargoNome);
    });
    fs.writeFileSync(tempFile, lines.join('\n'));
    await client.uploadFrom(tempFile, remotePath);
    fs.unlinkSync(tempFile);
    client.close();
  } catch (err) {
    console.error('Erro ao remover cargo expirado:', err);
  }
}

async function verificarExpirados() {
  const ativados = loadAtivados();
  const agora = new Date();
  const naoExpirados = [];
  
  for (const item of ativados) {
    if (new Date(item.dataExpiracao) <= agora) {
      await removerCargo(item.steamId, item.cargo);
      
      const webhook = process.env.DISCORD_WEBHOOK;
      if (webhook) {
        await fetch(webhook, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            content: `⏰ **Cargo Expirado!**\nCargo: **${item.cargo}**\nSteam ID: \`${item.steamId}\`\nO cargo foi removido automaticamente.`
          })
        });
      }
    } else {
      naoExpirados.push(item);
    }
  }
  
  saveAtivados(naoExpirados);
}

setInterval(verificarExpirados, 1000 * 60 * 60);
verificarExpirados();

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Site rodando em http://localhost:${PORT}`));