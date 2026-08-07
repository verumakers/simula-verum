import { Router } from 'express';
import { getDb, save, newId } from '../db.js';
import { requireAdmin, isValidToken, tokenFromRequest } from '../lib/auth.js';
import { broadcast, dispatchNotifications } from '../lib/realtime.js';
import {
  listPosts,
  findPost,
  createPost,
  updatePost,
  deletePost,
  joinSimulation,
  leaveSimulation,
  addParticipant,
  removeParticipant,
  setParticipantCountry,
  closeSimulation,
  reopenSimulation,
  redraw,
  publicView,
  availableChoices,
  assignedIds,
  AppError,
} from '../lib/posts.js';

const router = Router();

const isAdmin = (req) => isValidToken(tokenFromRequest(req));
const view = (req, post) => (isAdmin(req) ? post : publicView(post));

/** Avisa todas as abas de que um post mudou. */
function publish(post) {
  broadcast({ type: 'post:updated', postId: post.id });
}

/** Guarda as notificações do administrador para quando ele estiver offline. */
function persistAdminNotifications(notifications) {
  const admin = notifications.filter((n) => n.audience === 'admin');
  if (!admin.length) return;
  const db = getDb();
  for (const notification of admin) {
    db.notifications.unshift({
      id: newId('notif'),
      createdAt: new Date().toISOString(),
      read: false,
      ...notification,
    });
  }
  db.notifications = db.notifications.slice(0, 100);
  save();
}

router.get('/', (req, res) => {
  res.json(listPosts().map((post) => view(req, post)));
});

router.get('/:id', (req, res) => {
  res.json(view(req, findPost(req.params.id)));
});

/** Opções de país disponíveis no modo "ordem de chegada". */
router.get('/:id/choices', (req, res) => {
  const post = findPost(req.params.id);
  if (post.type !== 'simulacao') throw new AppError('Este post não é uma simulação.');
  const sim = post.simulation;
  if (sim.assignmentMode !== 'ordem_chegada') return res.json({ mode: sim.assignmentMode, choices: [] });
  const choices = availableChoices({
    selectedIds: sim.selectedCountryIds,
    priorityIds: sim.priorityCountryIds,
    assignedIds: assignedIds(sim),
  });
  return res.json({ mode: sim.assignmentMode, choices });
});

router.post('/', requireAdmin, (req, res) => {
  const post = createPost(req.body || {});
  publish(post);
  broadcast({ type: 'posts:changed' });
  res.status(201).json(post);
});

router.patch('/:id', requireAdmin, (req, res) => {
  const post = updatePost(req.params.id, req.body || {});
  publish(post);
  res.json(post);
});

router.delete('/:id', requireAdmin, (req, res) => {
  deletePost(req.params.id);
  broadcast({ type: 'posts:changed' });
  res.json({ ok: true });
});

router.post('/:id/join', (req, res) => {
  const { post, participant, autoAdded, notifications } = joinSimulation(req.params.id, req.body || {});
  persistAdminNotifications(notifications);
  dispatchNotifications(notifications);
  publish(post);
  res.status(201).json({ participant, autoAdded, post: view(req, post) });
});

router.post('/:id/leave', (req, res) => {
  const { post } = leaveSimulation(req.params.id, req.body || {});
  publish(post);
  res.json({ ok: true, post: view(req, post) });
});

router.post('/:id/participants', requireAdmin, (req, res) => {
  const { post, participant, autoAdded } = addParticipant(req.params.id, req.body || {});
  publish(post);
  res.status(201).json({ participant, autoAdded, post });
});

router.patch('/:id/participants/:participantId', requireAdmin, (req, res) => {
  const post = setParticipantCountry(req.params.id, req.params.participantId, req.body?.countryId || null);
  publish(post);
  res.json(post);
});

router.delete('/:id/participants/:participantId', requireAdmin, (req, res) => {
  const { post } = removeParticipant(req.params.id, req.params.participantId);
  publish(post);
  res.json({ ok: true, post });
});

router.post('/:id/close', requireAdmin, (req, res) => {
  const { post, warnings } = closeSimulation(req.params.id);
  publish(post);
  res.json({ post, warnings });
});

router.post('/:id/reopen', requireAdmin, (req, res) => {
  const post = reopenSimulation(req.params.id);
  publish(post);
  res.json({ post });
});

router.post('/:id/redraw', requireAdmin, (req, res) => {
  const { post, warnings } = redraw(req.params.id);
  publish(post);
  res.json({ post, warnings });
});

export default router;
