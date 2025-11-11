const express = require('express');
const router = express.Router();
const pool = require('../db');

// ✅ Obtener todos los usuarios
router.get('/', async (req, res) => {
  try {
    const result = await pool.query('SELECT id, nombre, email, role FROM usuarios ORDER BY id ASC');
    res.json(result.rows);
  } catch (err) {
    console.error('Error al obtener usuarios:', err.message);
    res.status(500).json({ message: 'Error en el servidor' });
  }
});

// ✅ Actualizar el rol de un usuario
router.put('/:id', async (req, res) => {
  const { id } = req.params;
  const { role } = req.body;

  if (!role) {
    return res.status(400).json({ message: 'El campo "role" es obligatorio' });
  }

  try {
    const result = await pool.query('UPDATE usuarios SET role = $1 WHERE id = $2 RETURNING id, nombre, email, role', [role, id]);

    if (result.rows.length === 0) {
      return res.status(404).json({ message: 'Usuario no encontrado' });
    }

    res.json({ message: 'Rol actualizado correctamente', user: result.rows[0] });
  } catch (err) {
    console.error('Error al actualizar rol:', err.message);
    res.status(500).json({ message: 'Error en el servidor' });
  }
});
// 🔄 Cambiar rol de usuario (solo admin)
router.put('/cambiar-rol/:id', async (req, res) => {
  const { id } = req.params;
  const { nuevoRol, adminId } = req.body;

  try {
    // Verifica si quien realiza el cambio es admin
    const admin = await pool.query('SELECT role FROM usuarios WHERE id = $1', [adminId]);
    if (admin.rows.length === 0 || admin.rows[0].role !== 'admin') {
      return res.status(403).json({ message: 'No autorizado' });
    }

    // Aplica el cambio
    const result = await pool.query(
      'UPDATE usuarios SET role = $1 WHERE id = $2 RETURNING id, nombre, email, role',
      [nuevoRol, id]
    );

    res.status(200).json({ message: 'Rol actualizado', user: result.rows[0] });
  } catch (err) {
    console.error('Error al cambiar rol:', err.message);
    res.status(500).json({ message: 'Error en el servidor' });
  }
});
// ✅ Eliminar usuario por ID
router.delete('/:id', async (req, res) => {
  const { id } = req.params;

  try {
    const result = await pool.query('DELETE FROM usuarios WHERE id = $1 RETURNING *', [id]);
    if (result.rowCount === 0) {
      return res.status(404).json({ message: 'Usuario no encontrado' });
    }
    res.json({ message: 'Usuario eliminado correctamente' });
  } catch (err) {
    console.error('Error al eliminar usuario:', err.message);
    res.status(500).json({ message: 'Error al eliminar usuario' });
  }
});

module.exports = router;
