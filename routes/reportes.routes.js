const express = require('express');
const router = express.Router();
const pool = require('../db');
const { DateTime } = require('luxon'); // ✅ Para ajustar fechas a Ecuador

// 📊 Resumen por tipo y nivel
router.get('/alertas/resumen', async (req, res) => {
  try {
    const resumen = await pool.query(`
      SELECT tipo, nivel, COUNT(*) AS cantidad
      FROM alertas
      GROUP BY tipo, nivel
      ORDER BY tipo, nivel;
    `);
    res.status(200).json(resumen.rows);
  } catch (err) {
    console.error('Error en resumen de alertas:', err.message);
    res.status(500).json({ message: 'Error al generar el reporte' });
  }
});

// 📍 Resumen por ubicación
router.get('/alertas/ubicacion', async (req, res) => {
  try {
    const resumenUbicacion = await pool.query(`
      SELECT ubicacion, COUNT(*) AS cantidad
      FROM alertas
      GROUP BY ubicacion
      ORDER BY cantidad DESC;
    `);
    res.status(200).json(resumenUbicacion.rows);
  } catch (err) {
    console.error('Error en resumen por ubicación:', err.message);
    res.status(500).json({ message: 'Error al generar el reporte por ubicación' });
  }
});

// 📥 Descargar todas las alertas en formato plano con hora local
router.get('/alertas/completo', async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT id, tipo, nivel, ubicacion, descripcion, fecha, temperatura, humedad, precipitacion, viento
      FROM alertas
      ORDER BY fecha DESC;
    `);

    // 🔁 Convertir la fecha a hora local de Ecuador
    const datos = result.rows.map(alerta => ({
      ...alerta,
      fecha: DateTime.fromISO(alerta.fecha.toISOString(), { zone: 'utc' })
        .setZone('America/Guayaquil')
        .toFormat('yyyy-MM-dd HH:mm:ss')
    }));

    res.status(200).json(datos);
  } catch (err) {
    console.error('Error en descarga completa:', err.message);
    res.status(500).json({ message: 'Error en el servidor' });
  }
});

module.exports = router;
