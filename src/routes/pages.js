const express = require('express');
const path = require('path');

const router = express.Router();
const VIEWS_DIR = path.join(__dirname, '..', '..', 'views');

router.get('/', (req, res) => {
  res.sendFile(path.join(VIEWS_DIR, 'dashboard', 'index.html'));
});

router.get('/dashboard', (req, res) => {
  res.redirect('/');
});

router.get('/input', (req, res) => {
  res.sendFile(path.join(VIEWS_DIR, 'input', 'index.html'));
});

router.get('/records', (req, res) => {
  res.sendFile(path.join(VIEWS_DIR, 'records', 'index.html'));
});

router.get('/categories', (req, res) => {
  res.sendFile(path.join(VIEWS_DIR, 'categories', 'index.html'));
});

router.get('/reports', (req, res) => {
  res.sendFile(path.join(VIEWS_DIR, 'reports', 'index.html'));
});

router.get('/settings', (req, res) => {
  res.sendFile(path.join(VIEWS_DIR, 'settings', 'index.html'));
});

module.exports = router;
