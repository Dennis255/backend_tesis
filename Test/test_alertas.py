# tests/test_alertas.py

import unittest
from sistema_alertas import generar_alerta  # Función del backend


class TestAlertas(unittest.TestCase):

    def test_alerta_sequia_alta(self):
        datos = {
            "humedad": 6,
            "lluvia": 0,
            "temperatura": 28
        }
        alerta = generar_alerta(datos)
        self.assertEqual(alerta['tipo'], 'Sequía')
        self.assertEqual(alerta['nivel'], 'alto')

    def test_alerta_helada_moderada(self):
        datos = {
            "temperatura": -1.5,
            "humedad": 85,
            "lluvia": 0
        }
        alerta = generar_alerta(datos)
        self.assertEqual(alerta['tipo'], 'Helada')
        self.assertEqual(alerta['nivel'], 'moderado')

    def test_sin_alerta(self):
        datos = {
            "temperatura": 20,
            "humedad": 60,
            "lluvia": 4
        }
        alerta = generar_alerta(datos)
        self.assertIsNone(alerta)

    def test_alerta_helada_alta(self):
        datos = {
            "temperatura": -3,
            "humedad": 80,
            "lluvia": 0
        }
        alerta = generar_alerta(datos)
        self.assertEqual(alerta['tipo'], 'Helada')
        self.assertEqual(alerta['nivel'], 'alto')

    def test_alerta_inundacion_moderada(self):
        datos = {
            "temperatura": 24,
            "humedad": 70,
            "lluvia": 40
        }
        alerta = generar_alerta(datos)
        self.assertEqual(alerta['tipo'], 'Inundación')
        self.assertEqual(alerta['nivel'], 'moderado')

    def test_alerta_inundacion_alta(self):
        datos = {
            "temperatura": 25,
            "humedad": 90,
            "lluvia": 55
        }
        alerta = generar_alerta(datos)
        self.assertEqual(alerta['tipo'], 'Inundación')
        self.assertEqual(alerta['nivel'], 'alto')

    def test_caso_ilogico_sequia_con_lluvia_alta(self):
        datos = {
            "humedad": 5,
            "lluvia": 60,
            "temperatura": 30
        }
        alerta = generar_alerta(datos)
        self.assertEqual(alerta['tipo'], 'Inundación')  # prevalece por prioridad

    def test_datos_vacios(self):
        datos = {}
        alerta = generar_alerta(datos)
        self.assertIsNone(alerta)

    def test_temperatura_extrema_sin_alerta(self):
        datos = {
            "temperatura": 50,
            "humedad": 40,
            "lluvia": 0
        }
        alerta = generar_alerta(datos)
        self.assertIsNone(alerta)  # el sistema no tiene alerta por calor extremo
