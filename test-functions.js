// Teste simples das Netlify Functions
const { handler: indexHandler } = require('./netlify/functions/index');
const { handler: pagamentoHandler } = require('./netlify/functions/pagamento');
const { handler: sucessoHandler } = require('./netlify/functions/sucesso');

async function test() {
  console.log('Testando index...');
  const indexResult = await indexHandler({ httpMethod: 'GET', queryStringParameters: {} });
  console.log('Index status:', indexResult.statusCode);
  console.log('Index body (primeiros 100 chars):', indexResult.body.substring(0, 100));

  console.log('\nTestando pagamento...');
  const pagamentoResult = await pagamentoHandler({ 
    httpMethod: 'GET', 
    queryStringParameters: { steamId: 'STEAM_0:1:12345', cargoId: 'supremo' } 
  });
  console.log('Pagamento status:', pagamentoResult.statusCode);

  console.log('\nTestando sucesso...');
  const sucessoResult = await sucessoHandler({ 
    httpMethod: 'GET', 
    queryStringParameters: { cargo: 'Supremo', steamId: 'STEAM_0:1:12345' } 
  });
  console.log('Sucesso status:', sucessoResult.statusCode);
}

test().catch(console.error);
