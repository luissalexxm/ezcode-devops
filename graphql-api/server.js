const express = require('express');
const mongoose = require('mongoose');
const os = require('os');
const { buildSchema } = require('graphql');
const { createHandler } = require('graphql-http/lib/use/express');
const Course = require('./models/Course');

const PORT = process.env.PORT || 4000;
const MONGO_URI = process.env.MONGO_URI || 'mongodb://localhost:27017/ezcode';

const schema = buildSchema(`
  type Tema { titulo: String!, tipo: String! }

  type Course {
    id: ID!
    nombre: String!
    categoria: String!
    descripcion: String
    precio: Float!
    profesor: String!
    activo: Boolean!
    rating: Float!
    temas: [Tema!]!
  }

  type ServerInfo { api: String!, pod: String! }

  input TemaInput { titulo: String!, tipo: String }

  input CreateCourseInput {
    nombre: String!
    categoria: String!
    descripcion: String
    precio: Float
    profesor: String!
    activo: Boolean
    rating: Float
    temas: [TemaInput!]
  }

  input UpdateCourseInput {
    nombre: String
    categoria: String
    descripcion: String
    precio: Float
    profesor: String
    activo: Boolean
    rating: Float
    temas: [TemaInput!]
  }

  type Query {
    serverInfo: ServerInfo!
    courses(categoria: String): [Course!]!
    course(id: ID!): Course
  }

  type Mutation {
    createCourse(input: CreateCourseInput!): Course!
    updateCourse(id: ID!, input: UpdateCourseInput!): Course!
    deleteCourse(id: ID!): Boolean!
  }
`);

const verificarId = (id) => {
  if (!mongoose.isValidObjectId(id)) throw new Error('ID invalido');
};

const root = {
  serverInfo: () => ({ api: 'graphql', pod: os.hostname() }),

  // READ
  courses: ({ categoria }) => Course.find(categoria ? { categoria } : {}).sort({ nombre: 1 }),
  course: ({ id }) => { verificarId(id); return Course.findById(id); },

  // CREATE
  createCourse: ({ input }) => Course.create(input),

  // UPDATE
  updateCourse: async ({ id, input }) => {
    verificarId(id);
    const course = await Course.findByIdAndUpdate(id, { $set: input }, { new: true, runValidators: true });
    if (!course) throw new Error('Curso no encontrado');
    return course;
  },

  // DELETE
  deleteCourse: async ({ id }) => {
    verificarId(id);
    const course = await Course.findByIdAndDelete(id);
    if (!course) throw new Error('Curso no encontrado');
    return true;
  }
};

const app = express();
app.use((req, res, next) => { res.setHeader('X-Served-By', os.hostname()); next(); });

app.get('/health', (req, res) => {
  const ok = mongoose.connection.readyState === 1;
  res.status(ok ? 200 : 503).json({ status: ok ? 'ok' : 'db-disconnected', api: 'graphql', pod: os.hostname() });
});

// Un solo endpoint para todo: POST /graphql
app.all('/graphql', createHandler({ schema, rootValue: root }));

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

app.listen(PORT, () => console.log('GraphQL API escuchando en puerto ' + PORT + ' (' + os.hostname() + ')'));
conectarConReintentos();
