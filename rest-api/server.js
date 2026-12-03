const express = require('express');
const mongoose = require('mongoose');
const os = require('os');
const Course = require('./models/Course');

const PORT = process.env.PORT || 3000;
const MONGO_URI = process.env.MONGO_URI || 'mongodb://localhost:27017/ezcode';
const CAMPOS = ['nombre', 'categoria', 'descripcion', 'precio', 'profesor', 'activo', 'rating', 'temas'];

const app = express();
app.use(express.json());
// Cabecera para ver que pod respondio (util en Kubernetes)
app.use((req, res, next) => { res.setHeader('X-Served-By', os.hostname()); next(); });

const wrap = (fn) => (req, res, next) => fn(req, res, next).catch(next);
const soloCampos = (body) => Object.fromEntries(Object.entries(body || {}).filter(([k]) => CAMPOS.includes(k)));
const idValido = (req, res, next) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ error: 'ID invalido' });
  next();
};

// Health check (readiness en Kubernetes)
app.get('/health', (req, res) => {
  const ok = mongoose.connection.readyState === 1;
  res.status(ok ? 200 : 503).json({ status: ok ? 'ok' : 'db-disconnected', api: 'rest', pod: os.hostname() });
});

// READ (lista, con filtro opcional ?categoria=)
app.get('/api/courses', wrap(async (req, res) => {
  const filtro = req.query.categoria ? { categoria: req.query.categoria } : {};
  res.json(await Course.find(filtro).sort({ nombre: 1 }));
}));

// READ (uno)
app.get('/api/courses/:id', idValido, wrap(async (req, res) => {
  const course = await Course.findById(req.params.id);
  if (!course) return res.status(404).json({ error: 'Curso no encontrado' });
  res.json(course);
}));

// CREATE
app.post('/api/courses', wrap(async (req, res) => {
  const course = await Course.create(soloCampos(req.body));
  res.status(201).json(course);
}));

// UPDATE
app.put('/api/courses/:id', idValido, wrap(async (req, res) => {
  const course = await Course.findByIdAndUpdate(req.params.id, { $set: soloCampos(req.body) }, { new: true, runValidators: true });
  if (!course) return res.status(404).json({ error: 'Curso no encontrado' });
  res.json(course);
}));

// DELETE
app.delete('/api/courses/:id', idValido, wrap(async (req, res) => {
  const course = await Course.findByIdAndDelete(req.params.id);
  if (!course) return res.status(404).json({ error: 'Curso no encontrado' });
  res.json({ mensaje: 'Curso eliminado', id: req.params.id });
}));

app.use((err, req, res, next) => {
  if (err.name === 'ValidationError' || err.name === 'CastError') return res.status(400).json({ error: err.message });
  console.error(err);
  res.status(500).json({ error: 'Error interno del servidor' });
});

async function conectarConReintentos() {
  while (true) {
    try {
      await mongoose.connect(MONGO_URI, { serverSelectionTimeoutMS: 5000 });
      console.log('MongoDB conectado');
      return;
    } catch (e) {
      console.error('MongoDB no disponible, reintentando en 3s:', e.message);
      await new Promise((r) => setTimeout(r, 3000));
    }
  }
}

app.listen(PORT, () => console.log('REST API escuchando en puerto ' + PORT + ' (' + os.hostname() + ')'));
conectarConReintentos();
