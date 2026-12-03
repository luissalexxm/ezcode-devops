// Datos iniciales de la coleccion "courses" (base de datos "ezcode").
// - Con SEED_DATA=false se omite (lo usa Kubernetes: ahi siembra un Job una vez formado el replica set).
// - Es idempotente: si la coleccion ya tiene datos, no inserta nada.
if (process.env.SEED_DATA === 'false') {
  print('[seed] omitido (SEED_DATA=false)');
} else {
  const ezcode = db.getSiblingDB('ezcode');
  if (ezcode.courses.countDocuments() > 0) {
    print('[seed] la coleccion courses ya tiene datos, no se inserta nada');
  } else {
    const now = new Date();
    const curso = (n, nombre, categoria, descripcion, precio, profesor, rating, temas) => ({
      _id: ObjectId('65f00000000000000000000' + n),
      nombre, categoria, descripcion, precio, profesor, activo: true, rating, temas,
      createdAt: now, updatedAt: now
    });
    ezcode.courses.insertMany([
      curso(1, 'JavaScript desde cero', 'JavaScript', 'Variables, funciones, DOM y asincronia.', 450, 'Ana Torres', 4.5,
        [{ titulo: 'Variables y tipos', tipo: 'video' }, { titulo: 'Funciones', tipo: 'video' }, { titulo: 'Guia de DOM', tipo: 'archivo' }]),
      curso(2, 'Python para principiantes', 'Python', 'Sintaxis, listas, diccionarios y archivos.', 0, 'Luis Mendoza', 4.8,
        [{ titulo: 'Instalacion', tipo: 'video' }, { titulo: 'Listas y diccionarios', tipo: 'video' }]),
      curso(3, 'HTML y CSS moderno', 'Html', 'Estructura semantica y diseno responsivo.', 300, 'Carla Ruiz', 4.2,
        [{ titulo: 'Etiquetas semanticas', tipo: 'video' }, { titulo: 'Flexbox y Grid', tipo: 'video' }]),
      curso(4, 'Java orientado a objetos', 'Java', 'Clases, herencia, interfaces y colecciones.', 600, 'Jorge Salas', 4.0,
        [{ titulo: 'Clases y objetos', tipo: 'video' }, { titulo: 'Herencia', tipo: 'video' }]),
      curso(5, 'SQL esencial', 'SQL', 'Consultas, joins y modelado de datos.', 350, 'Marta Vega', 4.6,
        [{ titulo: 'SELECT y filtros', tipo: 'video' }, { titulo: 'JOINs', tipo: 'archivo' }]),
      curso(6, 'C# y .NET basico', 'CSharp', 'Fundamentos de C# y aplicaciones de consola.', 500, 'Diego Paredes', 3.9,
        [{ titulo: 'Primer programa', tipo: 'video' }])
    ]);
    print('[seed] 6 cursos insertados en ezcode.courses');
  }
}
