const express = require('express');
const router = express.Router();
const pool = require('../db');
const cors = require('cors');

// Configurar CORS
router.use(cors());

// 👉 Obtener todos los umbrales
router.get('/', async (req, res) => {
  try {
    console.log('Solicitando lista de umbrales...');
    const result = await pool.query(`
      SELECT id, tipo_dato, tipo_alerta, minimo, maximo, nivel, prioridad 
      FROM umbrales_alerta 
      ORDER BY tipo_dato, prioridad
    `);
    console.log(`Se encontraron ${result.rows.length} umbrales`);
    res.json(result.rows);
  } catch (err) {
    console.error('Error al obtener umbrales:', err.message);
    res.status(500).json({ message: 'Error al obtener umbrales' });
  }
});

// 👉 Crear nuevo umbral
router.post('/', async (req, res) => {
  const { tipo_dato, tipo_alerta, minimo, maximo, nivel, prioridad } = req.body;

  try {
    // Verificar si ya existe un umbral con los mismos valores
    const exists = await pool.query(
      'SELECT * FROM umbrales_alerta WHERE tipo_dato = $1 AND tipo_alerta = $2 AND nivel = $3',
      [tipo_dato, tipo_alerta, nivel]
    );
    
    if (exists.rows.length > 0) {
      return res.status(409).json({ message: 'Ya existe un umbral con esos valores' });
    }

    // Insertar nuevo umbral
    const result = await pool.query(`
      INSERT INTO umbrales_alerta 
        (tipo_dato, tipo_alerta, minimo, maximo, nivel, prioridad)
      VALUES ($1, $2, $3, $4, $5, $6)
      RETURNING id, tipo_dato, tipo_alerta, minimo, maximo, nivel, prioridad
    `, [tipo_dato, tipo_alerta, minimo, maximo, nivel, prioridad]);

    console.log('Nuevo umbral creado:', result.rows[0]);
    res.status(201).json(result.rows[0]);
  } catch (err) {
    console.error('Error al crear umbral:', err.message);
    res.status(500).json({ message: 'Error al guardar umbral' });
  }
});

// 👉 Actualizar un umbral y guardar historial
router.put('/:id', async (req, res) => {
  const { id } = req.params;
  const { tipo_dato, tipo_alerta, minimo, maximo, nivel, prioridad } = req.body;

  try {
    // Obtener el umbral actual
    const { rows } = await pool.query('SELECT * FROM umbrales_alerta WHERE id = $1', [id]);
    if (rows.length === 0) {
      return res.status(404).json({ message: 'Umbral no encontrado' });
    }

    const actual = rows[0];
    console.log('Umbral actual:', actual);

    // Guardar en historial
    await pool.query(
      `INSERT INTO umbrales_alerta_historial 
        (umbral_id, tipo_dato, tipo_alerta, minimo, maximo, nivel, prioridad, fecha_creado, fecha_modificado)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
      [
        actual.id,
        actual.tipo_dato,
        actual.tipo_alerta,
        actual.minimo,
        actual.maximo,
        actual.nivel,
        actual.prioridad,
        actual.fecha_creado,
        actual.fecha_modificado,
      ]
    );

    // Actualizar el umbral con nuevos datos
    const actualizado = await pool.query(
      `UPDATE umbrales_alerta SET 
        tipo_dato = $1,
        tipo_alerta = $2,
        minimo = $3,
        maximo = $4,
        nivel = $5,
        prioridad = $6,
        fecha_modificado = NOW()
       WHERE id = $7
       RETURNING id, tipo_dato, tipo_alerta, minimo, maximo, nivel, prioridad
      `,
      [tipo_dato, tipo_alerta, minimo, maximo, nivel, prioridad, id]
    );

    console.log('Umbral actualizado:', actualizado.rows[0]);
    res.json(actualizado.rows[0]);
  } catch (err) {
    console.error('Error al actualizar umbral:', err.message);
    res.status(500).json({ message: 'Error al actualizar umbral' });
  }
});

// 👉 Eliminar umbral
router.delete('/:id', async (req, res) => {
  const { id } = req.params;
  try {
    const result = await pool.query('DELETE FROM umbrales_alerta WHERE id = $1 RETURNING *', [id]);
    
    if (result.rowCount === 0) {
      return res.status(404).json({ message: 'Umbral no encontrado' });
    }

    console.log('Umbral eliminado:', result.rows[0]);
    res.json({ message: 'Umbral eliminado', data: result.rows[0] });
  } catch (err) {
    console.error('Error al eliminar umbral:', err.message);
    res.status(500).json({ message: 'Error al eliminar umbral' });
  }
});

// 👉 Historial de cambios de un umbral
router.get('/historial/:id', async (req, res) => {
  const { id } = req.params;

  try {
    const result = await pool.query(
      `SELECT 
        id, 
        umbral_id,
        tipo_dato, 
        tipo_alerta, 
        minimo, 
        maximo, 
        nivel, 
        prioridad, 
        fecha_modificado
       FROM umbrales_alerta_historial
       WHERE umbral_id = $1
       ORDER BY fecha_modificado DESC
      `,
      [id]
    );

    console.log(`Historial encontrado para umbral ${id}:`, result.rows.length);
    
    if (result.rows.length === 0) {
      return res.status(404).json({ message: 'No hay historial para este umbral' });
    }

    res.json({ historial: result.rows });
  } catch (err) {
    console.error('Error al obtener historial del umbral:', err.message);
    res.status(500).json({ message: 'Error al obtener historial' });
  }
});

module.exports = router;