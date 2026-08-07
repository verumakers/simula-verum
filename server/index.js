// Servidor do Simula Verum: API REST + arquivos estáticos + WebSocket.

import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import multer from 'multer';

import { load, UPLOADS_DIR, flush } from './db.js';
import { AppError } from './lib/posts.js';
import { attachRealtime } from './lib/realtime.js';
import authRoutes from './routes/auth.js';
import postRoutes from './routes/posts.js';
import countryRoutes from './routes/countries.js';
import uploadRoutes from './routes/uploads.js';
import miscRoutes from './routes/misc.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = path.resolve(__dirname, '..', 'public');

export function createApp() {
  load();

  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '2mb' }));
  app.use(express.urlencoded({ extended: false }));

  app.use('/api/auth', authRoutes);
  app.use('/api/posts', postRoutes);
  app.use('/api/countries', countryRoutes);
  app.use('/api/uploads', uploadRoutes);
  app.use('/api', miscRoutes);

  app.use('/uploads', express.static(UPLOADS_DIR, { maxAge: '7d', fallthrough: false }));
  app.use(express.static(PUBLIC_DIR, { extensions: ['html'] }));

  // A interface é uma SPA: qualquer rota desconhecida devolve o index.html,
  // menos as rotas de API, que devem responder 404 em JSON.
  app.use((req, res, next) => {
    if (req.path.startsWith('/api/')) return next(new AppError('Rota não encontrada.', 404));
    if (req.method !== 'GET') return next(new AppError('Rota não encontrada.', 404));
    return res.sendFile(path.join(PUBLIC_DIR, 'index.html'));
  });

  // Tratamento único de erros: AppError vira resposta JSON com o status certo.
  // Só os campos previstos acompanham a mensagem — o cliente usa `code` para
  // distinguir "sala lotada" de "país indisponível", e `choices` para remontar a
  // lista de opções depois de uma corrida entre dois alunos.
  // eslint-disable-next-line no-unused-vars
  app.use((err, req, res, next) => {
    if (err instanceof AppError) {
      const corpo = { error: err.message };
      if (err.code) corpo.code = err.code;
      if (err.choices) corpo.choices = err.choices;
      return res.status(err.status || 400).json(corpo);
    }
    if (err instanceof multer.MulterError) {
      return res.status(400).json({ error: `Falha no upload: ${err.message}` });
    }
    // Arquivo estático inexistente (serve-static com fallthrough: false).
    const status = err.status || err.statusCode;
    if (status === 404) return res.status(404).json({ error: 'Arquivo não encontrado.' });

    console.error('[erro]', err);
    return res.status(500).json({ error: 'Erro interno do servidor.' });
  });

  return app;
}

export function startServer({ port = process.env.PORT || 3000, host = process.env.HOST || '0.0.0.0' } = {}) {
  const app = createApp();
  const server = http.createServer(app);
  attachRealtime(server);

  return new Promise((resolve) => {
    server.listen(port, host, () => {
      const address = server.address();
      console.log(`\n  Simula Verum rodando em http://localhost:${address.port}`);
      console.log('  (na mesma rede, use o IP da máquina — o QR code da tela inicial usa o endereço aberto no navegador)\n');
      resolve(server);
    });
  });
}

const isMain = process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1]);
if (isMain) {
  const server = await startServer();
  const shutdown = async () => {
    server.close();
    await flush();
    process.exit(0);
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}
