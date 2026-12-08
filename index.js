const express = require('express');
const cors = require('cors');
require('dotenv').config();

const authRoutes = require('./routes/auth.routes');
const usuariosRoutes = require('./routes/usuarios.routes');
const alertasRoutes = require('./routes/alertas.routes');
const reportesRoutes = require('./routes/reportes.routes');
const monitoreoRoutes = require('./routes/monitoreo.routes');
const umbralesRoutes = require('./routes/umbrales.routes');

const app = express();
const PORT = process.env.PORT || 3000;

// ✅ CORS configurado correctamente
app.use(cors({
  origin: '*', // En producción: reemplaza con el dominio real de tu app
  methods: ['GET', 'POST', 'PUT', 'DELETE'],
}));

app.use(express.json());

// Rutas
app.use('/api/auth', authRoutes);
app.use('/api/usuarios', usuariosRoutes);
app.use('/api/alertas', alertasRoutes);
app.use('/api/reportes', reportesRoutes);
app.use('/api/monitoreo', monitoreoRoutes);
app.use('/api/umbrales', umbralesRoutes);
// 🕒 Ejecuta tareas automáticas
require('./tarea_alerta_cron');
// 🔮 Pronóstico de heladas (alerta temprana, cada 3 horas)
require('./pronostico_heladas');

// Inicia servidor
app.listen(PORT, '0.0.0.0', () => {
  console.log(`✅ Servidor corriendo en el puerto ${PORT}`);
});
