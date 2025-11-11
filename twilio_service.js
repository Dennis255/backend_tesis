require('dotenv').config();
const twilio = require('twilio');

const client = twilio(process.env.TWILIO_ACCOUNT_SID, process.env.TWILIO_AUTH_TOKEN);

/**
 * Envía un SMS a los números indicados con el mensaje proporcionado
 * @param {string[]} numeros Lista de números destino
 * @param {string} mensaje Contenido del SMS
 */
async function enviarSMS(numeros, mensaje) {
  try {
    const resultados = await Promise.all(
      numeros.map(num => client.messages.create({
        body: mensaje,
        from: process.env.TWILIO_PHONE_NUMBER,
        to: num
      }))
    );
    console.log('📨 SMS enviados:', resultados.length);
  } catch (error) {
    console.error('❌ Error al enviar SMS:', error.message);
  }
}

module.exports = { enviarSMS };
