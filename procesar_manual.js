const pool = require('./db');

async function procesarDatosManuales() {
  try {
    const pendientes = await pool.query(`
      SELECT * FROM monitoreo_log
      WHERE fuente = 'manual' AND descripcion IS NULL
      ORDER BY fecha DESC
      LIMIT 10
    `);

    for (const registro of pendientes.rows) {
      const { id, ubicacion, temperatura, humedad, precipitacion, viento, fecha } = registro;

      let tipo = null;
      let nivel = 'bajo';

      if (temperatura < 3) {
        tipo = 'Helada';
        nivel = temperatura < 0 ? 'alto' : 'medio';
      } else if (humedad < 25 && precipitacion < 1) {
        tipo = 'Sequía';
        nivel = 'alto';
      } else if (precipitacion > 20) {
        tipo = 'Inundación';
        nivel = precipitacion > 40 ? 'alto' : 'medio';
      }

      if (tipo) {
        const descripcion = `⚠️ Alerta automática por ${tipo.toLowerCase()} (manual)`;

        await pool.query(`
          UPDATE monitoreo_log SET descripcion = $1 WHERE id = $2
        `, [descripcion, id]);

        await pool.query(`
          INSERT INTO alertas (tipo, nivel, ubicacion, descripcion, fecha, temperatura, humedad, precipitacion, viento)
          VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
        `, [tipo, nivel, ubicacion, descripcion, fecha, temperatura, humedad, precipitacion, viento]);

        console.log(`📢 Alerta generada desde dato manual por ${tipo}`);
      }
    }
  } catch (e) {
    console.error('❌ Error al procesar datos manuales inmediatamente:', e.message);
  }
}

module.exports = { procesarDatosManuales };
