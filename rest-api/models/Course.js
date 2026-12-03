const mongoose = require('mongoose');

const temaSchema = new mongoose.Schema({
  titulo: { type: String, required: true, trim: true },
  tipo: { type: String, enum: ['video', 'archivo'], default: 'video' }
}, { _id: false });

const courseSchema = new mongoose.Schema({
  nombre: { type: String, required: true, trim: true },
  categoria: { type: String, required: true, enum: ['JavaScript', 'Python', 'Html', 'Java', 'SQL', 'CSharp'] },
  descripcion: { type: String, default: '' },
  precio: { type: Number, default: 0, min: 0 },
  profesor: { type: String, required: true, trim: true },
  activo: { type: Boolean, default: true },
  rating: { type: Number, default: 0, min: 0, max: 5 },
  temas: { type: [temaSchema], default: [] }
}, { timestamps: true, versionKey: false, collection: 'courses' });

module.exports = mongoose.model('Course', courseSchema);
