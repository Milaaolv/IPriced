// ARQUIVO: netlify/functions/create-user.js

// Bloco 1: Importando as "Ferramentas"
// Assim como no frontend importamos bibliotecas, aqui estamos "puxando"
// os pacotes que instalamos para dentro do nosso código.
const admin = require('firebase-admin');
const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY); // Já inicializamos com a chave secreta
const sgMail = require('@sendgrid/mail');

// Aqui configuramos a ferramenta do SendGrid com a chave dela.
sgMail.setApiKey(process.env.SENDGRID_API_KEY);

// Bloco 2: Configurando a Conexão Segura com o Firebase
// O Netlify não pode simplesmente acessar seu Firebase. Precisamos entregar
// a "chave mestra" (o arquivo JSON) para ele de forma segura.
// Usamos "process.env" para ler as variáveis de ambiente que vamos configurar no site do Netlify.
const serviceAccount = {
  projectId: process.env.FIREBASE_PROJECT_ID,
  clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
  privateKey: process.env.FIREBASE_PRIVATE_KEY.replace(/\\n/g, '\n'),
};

// Esta verificação evita que a função tente se conectar ao Firebase mais de uma vez,
// o que causaria um erro.
if (!admin.apps.length) {
  admin.initializeApp({
    credential: admin.credential.cert(serviceAccount),
  });
}

// Bloco 3: A Função Principal
// Esta é a parte que realmente executa quando o Stripe chama nossa URL.
// O Netlify entrega os dados da chamada (body, headers) para podermos usar.
exports.handler = async ({ body, headers }) => {
  try {
    // Passo 3.1: O Porteiro de Segurança
    // A primeira coisa a fazer é verificar se a pessoa batendo na nossa porta é realmente o Stripe.
    // Usamos a ferramenta do Stripe e o "segredo do webhook" para validar a assinatura digital da chamada.
    // Se a assinatura for falsa, o código vai dar um erro e parar aqui.
    const stripeEvent = stripe.webhooks.constructEvent(
      body,
      headers['stripe-signature'], // A assinatura que o Stripe envia
      process.env.STRIPE_WEBHOOK_SECRET // O segredo que guardamos
    );

    // Passo 3.2: Filtrando o Evento
    // O Stripe nos avisa sobre muitas coisas (falha no pagamento, estorno, etc.).
    // Só queremos agir quando uma sessão de checkout for completada com sucesso.
    if (stripeEvent.type === 'checkout.session.completed') {
      const session = stripeEvent.data.object;
      const customerEmail = session.customer_details.email;

      // Passo 3.3: Gerar uma Senha
      // Criamos uma senha aleatória para o novo usuário.
      const randomPassword = Math.random().toString(36).slice(-10);

      // Passo 3.4: Criar o Usuário no Firebase
      // Usamos a ferramenta de admin do Firebase para criar o usuário com o e-mail do cliente
      // e a senha que acabamos de gerar.
      await admin.auth().createUser({
        email: customerEmail,
        password: randomPassword,
        emailVerified: true, // Já consideramos o e-mail verificado, pois ele pagou.
      });

      // Passo 3.5: Montar e Enviar o E-mail de Boas-Vindas
      // Criamos o e-mail que o cliente receberá usando a ferramenta do SendGrid.
      const msg = {
        to: customerEmail, // Para quem vamos enviar
        from: process.env.SENDGRID_FROM_EMAIL, // Nosso e-mail verificado no SendGrid
        subject: 'Bem-vindo(a)! Seu acesso está liberado.',
        html: `
          <h1>Olá! Seja bem-vindo(a)!</h1>
          <p>Seu pagamento foi confirmado com sucesso. Aqui estão seus dados de acesso:</p>
          <p><strong>Login:</strong> ${customerEmail}</p>
          <p><strong>Senha Temporária:</strong> ${randomPassword}</p>
          <p>Recomendamos que você troque a senha no seu primeiro acesso.</p>
          <p><a href="https://ipriced.netlify.app/">Clique aqui para acessar a plataforma</a></p>
          <br>
          <p>Qualquer dúvida, estamos à disposição!</p>
        `,
      };
      
      await sgMail.send(msg); // O comando que efetivamente envia o e-mail.
    }

    // Passo 3.6: Resposta de Sucesso
    // Se tudo deu certo, avisamos o Stripe com um status "200 OK".
    // Isso é importante para o Stripe não ficar tentando enviar o mesmo aviso de novo.
    return {
      statusCode: 200,
      body: JSON.stringify({ received: true }),
    };

  } catch (error) {
    // Passo 3.7: Lidando com Erros
    // Se qualquer parte do bloco "try" der errado, o código pula para cá.
    console.error('Ocorreu um erro:', error.message);
    // Avisamos o Stripe que deu problema (status 400), e ele pode tentar de novo mais tarde.
    return {
      statusCode: 400,
      body: `Webhook Error: ${error.message}`,
    };
  }
};