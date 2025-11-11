const express = require('express');
const router = express.Router();
const pool = require('../db');

// 🔥 Importar el procesador de datos manuales
const { procesarDatosManuales } = require('../procesar_manual');

// Obtener todos los registros de monitoreo
router.get('/', async (req, res) => {
  try {
    const result = await pool.query('SELECT * FROM monitoreo_log ORDER BY fecha DESC');
    res.json(result.rows);
  } catch (err) {
    console.error('Error al obtener monitoreo_log:', err.message);
    res.status(500).json({ message: 'Error en el servidor' });
  }
});

// Publicar un registro manualmente como alerta
router.post('/publicar/:id', async (req, res) => {
  const { id } = req.params;
  const { tipo = 'Manual', nivel = 'medio', descripcion = '🔔 Publicado manualmente desde monitoreo' } = req.body;

  try {
    const { rows } = await pool.query('SELECT * FROM monitoreo_log WHERE id = $1', [id]);
    if (rows.length === 0) return res.status(404).json({ message: 'Registro no encontrado' });

    const registro = rows[0];

    await pool.query(`
      INSERT INTO alertas (tipo, nivel, ubicacion, descripcion, fecha, temperatura, humedad, precipitacion, viento)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
    `, [
      tipo,
      nivel,
      registro.ubicacion,
      descripcion,
      registro.fecha,
      registro.temperatura,
      registro.humedad,
      registro.precipitacion,
      registro.viento
    ]);

    res.status(201).json({ message: '✅ Registro publicado como alerta' });
  } catch (err) {
    console.error('Error al publicar alerta:', err.message);
    res.status(500).json({ message: 'Error en el servidor' });
  }
});

// 📊 Obtener conteo por fuente
router.get('/estadisticas/fuentes', async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT fuente, COUNT(*) AS cantidad
      FROM monitoreo_log
      GROUP BY fuente
    `);
    res.json(result.rows);
  } catch (err) {
    console.error('Error al obtener estadísticas de fuentes:', err.message);
    res.status(500).json({ message: 'Error al consultar estadísticas' });
  }
});

// 📈 Evolución diaria de uso por fuente
router.get('/estadisticas/fuentes/diario', async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT
        to_char(fecha::date, 'YYYY-MM-DD') AS dia,
        fuente,
        COUNT(*) AS cantidad
      FROM monitoreo_log
      GROUP BY dia, fuente
      ORDER BY dia ASC
    `);
    res.json(result.rows);
  } catch (err) {
    console.error('Error al obtener evolución diaria:', err.message);
    res.status(500).json({ message: 'Error en el servidor' });
  }
});

// 🆕 Registrar dato de monitoreo manual (simulación)
router.post('/', async (req, res) => {
  const { ubicacion, temperatura, humedad, precipitacion, viento, fuente } = req.body;

  try {
    const result = await pool.query(
      `INSERT INTO monitoreo_log (ubicacion, temperatura, humedad, precipitacion, viento, fuente, fecha)
       VALUES ($1, $2, $3, $4, $5, $6, NOW()) RETURNING *`,
      [ubicacion, temperatura, humedad, precipitacion, viento, fuente]
    );

    // 🔥 Ejecutar procesamiento inmediato de datos manuales
    await procesarDatosManuales();

    res.status(201).json({ message: 'Dato insertado correctamente', data: result.rows[0] });
  } catch (err) {
    console.error('Error al insertar dato:', err.message);
    res.status(500).json({ message: 'Error en el servidor al insertar monitoreo' });
  }
});

module.exports = router;
